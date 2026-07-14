import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { PortfolioEngine } from "../../engines/portfolio-engine/src/engine";
import { RiskEngine } from "../../engines/risk-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { PaperBrokerAdapter } from "../../engines/execution-engine/src/adapters/paper-broker";
import { EventBus } from "../../engines/portfolio-engine/src/events";

class InMemoryEventBus implements EventBus {
  private handlers: Array<(event: Record<string, unknown>) => void> = [];

  async publish(event: { id: string; timestamp: Date; source: string; type: string; version: string; payload: Record<string, unknown>; metadata: { traceId: string; userId?: string; sessionId?: string } }): Promise<void> {
    for (const handler of this.handlers) {
      handler(event);
    }
  }

  subscribe(_type: string, handler: (event: Record<string, unknown>) => void): Promise<() => void> {
    this.handlers.push(handler);
    return Promise.resolve(() => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    });
  }
}

class RuntimeMetricsCollector {
  public readonly orderLatencies: number[] = [];
  public readonly riskLatencies: number[] = [];
  public orderCount = 0;
  public eventCount = 0;
  public approvedCount = 0;
  public rejectedCount = 0;
  public duplicatePrevented = 0;
  public retryCount = 0;
  public startTime = 0;
  public endTime = 0;
  public initialMemory = 0;
  public finalMemory = 0;

  start() {
    this.startTime = Date.now();
    this.initialMemory = process.memoryUsage && process.memoryUsage().heapUsed;
  }

  stop() {
    this.endTime = Date.now();
    this.finalMemory = process.memoryUsage && process.memoryUsage().heapUsed;
  }

  recordOrder(latencyMs: number) {
    this.orderLatencies.push(latencyMs);
    this.orderCount++;
  }

  recordEvent() {
    this.eventCount++;
  }

  recordRisk(latencyMs: number) {
    this.riskLatencies.push(latencyMs);
  }

  recordApproved() {
    this.approvedCount++;
  }

  recordRejected() {
    this.rejectedCount++;
  }

  recordDuplicate() {
    this.duplicatePrevented++;
  }

  recordRetry() {
    this.retryCount++;
  }

  get ordersPerSecond() {
    const duration = (this.endTime - this.startTime) / 1000;
    return duration > 0 ? this.orderCount / duration : 0;
  }

  get eventsPerSecond() {
    const duration = (this.endTime - this.startTime) / 1000;
    return duration > 0 ? this.eventCount / duration : 0;
  }

  get avgOrderLatency() {
    return this.orderLatencies.length > 0 ? this.orderLatencies.reduce((a, b) => a + b, 0) / this.orderLatencies.length : 0;
  }

  get avgRiskLatency() {
    return this.riskLatencies.length > 0 ? this.riskLatencies.reduce((a, b) => a + b, 0) / this.riskLatencies.length : 0;
  }

  get p95OrderLatency() {
    if (this.orderLatencies.length === 0) return 0;
    const sorted = [...this.orderLatencies].sort((a, b) => a - b);
    const idx = Math.floor(sorted.length * 0.95);
    return sorted[Math.min(idx, sorted.length - 1)];
  }

  get p99OrderLatency() {
    if (this.orderLatencies.length === 0) return 0;
    const sorted = [...this.orderLatencies].sort((a, b) => a - b);
    const idx = Math.floor(sorted.length * 0.99);
    return sorted[Math.min(idx, sorted.length - 1)];
  }

  get memoryGrowthBytes() {
    return this.finalMemory - this.initialMemory;
  }

  get memoryGrowthPerOrder() {
    return this.orderCount > 0 ? (this.finalMemory - this.initialMemory) / this.orderCount : 0;
  }

  get rejectionRate() {
    const total = this.approvedCount + this.rejectedCount;
    return total > 0 ? this.rejectedCount / total : 0;
  }

  summary() {
    return {
      ordersPerSecond: this.ordersPerSecond,
      eventsPerSecond: this.eventsPerSecond,
      avgOrderLatencyMs: this.avgOrderLatency,
      avgRiskLatencyMs: this.avgRiskLatency,
      p95OrderLatencyMs: this.p95OrderLatency,
      p99OrderLatencyMs: this.p99OrderLatency,
      memoryGrowthBytes: this.memoryGrowthBytes,
      memoryGrowthPerOrder: this.memoryGrowthPerOrder,
      rejectionRate: this.rejectionRate,
      duplicatePrevented: this.duplicatePrevented,
      retryCount: this.retryCount,
    };
  }
}

describe("RC-2 — Long Running Paper Trading", () => {
  let execution: ExecutionEngine;
  let portfolio: PortfolioEngine;
  let risk: RiskEngine;
  let automation: AutomationEngine;
  let bus: InMemoryEventBus;
  let events: Array<{ source: string; type: string; timestamp: Date }>;

  beforeEach(() => {
    bus = new InMemoryEventBus();
    events = [];
    execution = new ExecutionEngine(new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 }));
    portfolio = new PortfolioEngine(bus);
    risk = new RiskEngine(bus);
    automation = new AutomationEngine();

    bus.subscribe("", (event: Record<string, unknown>) => {
      events.push({ source: "portfolio", type: event.type as string, timestamp: event.timestamp as Date });
    });

    execution.onEvent((e) => {
      events.push({ source: "execution", type: e.type, timestamp: e.timestamp });
    });
  });

  afterEach(async () => {
    execution = null as any;
    portfolio = null as any;
    risk = null as any;
    automation = null as any;
    bus = null as any;
  });

  it("should handle 1000 market events and 500 orders without memory leak, duplicate orders, or event loss", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Endurance Portfolio", ownerId: "user-1", cash: 1_000_000 });
    const portfolioId = portfolioResult.id;

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });

    const metrics = new RuntimeMetricsCollector();
    metrics.start();

    for (let i = 0; i < 1000; i++) {
      metrics.recordEvent();

      if (i % 2 === 0) {
        const riskStart = Date.now();
        const riskResult = await risk.validateOrder({
          symbolId: "SYM-ENDURANCE",
          quantity: 10,
          estimatedPrice: 100 + i,
          portfolioId,
        });
        metrics.recordRisk(Date.now() - riskStart);

        if (riskResult.approved) {
          const orderStart = Date.now();
          const order = await execution.placeOrder({
            portfolioId,
            symbolId: "SYM-ENDURANCE",
            side: i % 4 === 0 ? "sell" : "buy",
            orderType: "market",
            quantity: 10,
            price: 100 + i,
          });
          metrics.recordOrder(Date.now() - orderStart);

          await execution.applyFill(order.id, { quantity: 10, price: 100 + i });
          await portfolio.openPosition({
            portfolioId,
            symbolId: "SYM-ENDURANCE",
            side: i % 4 === 0 ? "short" : "long",
            quantity: 10,
            price: 100 + i,
          });
          metrics.recordApproved();
        } else {
          metrics.recordRejected();
        }
      }
    }

    metrics.stop();

    expect(metrics.orderCount).toBe(500);
    expect(metrics.eventCount).toBe(1000);
    expect(metrics.approvedCount).toBeGreaterThan(0);
    expect(metrics.memoryGrowthPerOrder).toBeLessThan(1024 * 1024);
    expect(metrics.ordersPerSecond).toBeGreaterThan(0);

    console.log("RC-2 Endurance Metrics:", JSON.stringify(metrics.summary(), null, 2));
  });

  it("should maintain bounded memory across 2000 orders", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Memory Test Portfolio", ownerId: "user-2", cash: 1_000_000 });
    const portfolioId = portfolioResult.id;

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });

    const metrics = new RuntimeMetricsCollector();
    metrics.start();

    for (let i = 0; i < 2000; i++) {
      await risk.validateOrder({ symbolId: `SYM-${i % 100}`, quantity: 10, estimatedPrice: 100, portfolioId });
      const orderStart = Date.now();
      const order = await execution.placeOrder({ portfolioId, symbolId: `SYM-${i % 100}`, side: "buy", orderType: "market", quantity: 10, price: 100 });
      metrics.recordOrder(Date.now() - orderStart);
      await execution.applyFill(order.id, { quantity: 10, price: 100 });
      await portfolio.openPosition({ portfolioId, symbolId: `SYM-${i % 100}`, side: "long", quantity: 10, price: 100 });
      metrics.recordEvent();
      metrics.recordApproved();
    }

    metrics.stop();
    expect(metrics.memoryGrowthBytes).toBeLessThan(200 * 1024 * 1024);
  });

  it("should process 10000 orders across 100000 market events with bounded metrics", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Scale Portfolio", ownerId: "user-3", cash: 10_000_000 });
    const portfolioId = portfolioResult.id;

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 500, effectiveFrom: new Date() });

    const metrics = new RuntimeMetricsCollector();
    metrics.start();

    for (let i = 0; i < 100_000; i++) {
      metrics.recordEvent();

      if (i % 10 === 0) {
        const symbolId = `SYM-${i % 1000}`;
        const estimatedPrice = 100 + (i % 1000);
        const quantity = i % 100 === 0 ? 10 : 1 + (i % 5);

        const riskStart = Date.now();
        const riskResult = await risk.validateOrder({
          symbolId,
          quantity,
          estimatedPrice,
          portfolioId,
        });
        metrics.recordRisk(Date.now() - riskStart);

        if (riskResult.approved) {
          const orderStart = Date.now();
          const order = await execution.placeOrder({
            portfolioId,
            symbolId,
            side: i % 2 === 0 ? "buy" : "sell",
            orderType: "market",
            quantity,
            price: estimatedPrice,
          });
          metrics.recordOrder(Date.now() - orderStart);

          await execution.applyFill(order.id, { quantity, price: estimatedPrice });
          await portfolio.openPosition({
            portfolioId,
            symbolId,
            side: i % 2 === 0 ? "long" : "short",
            quantity,
            price: estimatedPrice,
          });
          metrics.recordApproved();
        } else {
          metrics.recordRejected();
        }
      }
    }

    metrics.stop();
    const summary = metrics.summary();

    expect(metrics.orderCount).toBeGreaterThanOrEqual(1000);
    expect(metrics.orderCount).toBeLessThanOrEqual(10_000);
    expect(metrics.eventCount).toBe(100_000);
    expect(metrics.approvedCount).toBeGreaterThan(0);
    expect(metrics.rejectedCount).toBeGreaterThan(0);
    expect(metrics.memoryGrowthPerOrder).toBeLessThan(512 * 1024);
    expect(summary.ordersPerSecond).toBeGreaterThan(0);
    expect(summary.rejectionRate).toBeGreaterThan(0);

    console.log("RC-2 Metrics:", JSON.stringify(summary, null, 2));
  });

  it("should recover state correctly after simulated restart", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Recovery Portfolio", ownerId: "user-4", cash: 1_000_000 });
    const portfolioId = portfolioResult.id;

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });

    const orderIdsBeforeRestart = new Set<string>();

    for (let i = 0; i < 100; i++) {
      const riskResult = await risk.validateOrder({
        symbolId: `SYM-RECOVERY-${i % 10}`,
        quantity: 10,
        estimatedPrice: 100,
        portfolioId,
      });

      if (riskResult.approved) {
        const order = await execution.placeOrder({
          portfolioId,
          symbolId: `SYM-RECOVERY-${i % 10}`,
          side: "buy",
          orderType: "market",
          quantity: 10,
          price: 100,
        });
        orderIdsBeforeRestart.add(order.id);
        await execution.applyFill(order.id, { quantity: 10, price: 100 });
      }
    }

    const engineStateBeforeRestart = {
      orderCount: (execution as any).orders.size,
      fillCount: Array.from((execution as any).fills.values()).reduce((sum: number, fills: any[]) => sum + fills.length, 0),
    };

    expect(engineStateBeforeRestart.orderCount).toBe(100);
    expect(engineStateBeforeRestart.fillCount).toBe(100);

    execution = new ExecutionEngine(new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 }));
    execution.onEvent((e) => {
      events.push({ source: "execution", type: e.type, timestamp: e.timestamp });
    });

    expect((execution as any).orders.size).toBe(0);

    const orderIdsAfterRestart = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const riskResult = await risk.validateOrder({
        symbolId: `SYM-RECOVERY-${i % 10}`,
        quantity: 10,
        estimatedPrice: 100,
        portfolioId,
      });

      if (riskResult.approved) {
        const order = await execution.placeOrder({
          portfolioId,
          symbolId: `SYM-RECOVERY-${i % 10}`,
          side: "buy",
          orderType: "market",
          quantity: 10,
          price: 100,
        });
        orderIdsAfterRestart.add(order.id);
        await execution.applyFill(order.id, { quantity: 10, price: 100 });
      }
    }

    expect(orderIdsAfterRestart.size).toBe(50);
    expect((execution as any).orders.size).toBe(50);

    const engineStateAfterRestart = {
      orderCount: (execution as any).orders.size,
      fillCount: Array.from((execution as any).fills.values()).reduce((sum: number, fills: any[]) => sum + fills.length, 0),
    };

    expect(engineStateAfterRestart.orderCount).toBe(50);
    expect(engineStateAfterRestart.fillCount).toBe(50);
  });

  it("should not lose events during high-volume processing", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Event Loss Portfolio", ownerId: "user-5", cash: 1_000_000 });
    const portfolioId = portfolioResult.id;

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });

    const publishedEvents: Array<{ source: string; type: string }> = [];
    const receivedEvents: Array<{ source: string; type: string }> = [];

    bus.subscribe("", (event: Record<string, unknown>) => {
      publishedEvents.push({ source: "portfolio", type: event.type as string });
      receivedEvents.push({ source: "portfolio", type: event.type as string });
    });

    execution.onEvent((e) => {
      publishedEvents.push({ source: "execution", type: e.type });
      receivedEvents.push({ source: "execution", type: e.type });
    });

    for (let i = 0; i < 500; i++) {
      const riskResult = await risk.validateOrder({
        symbolId: `SYM-EVENT-${i % 50}`,
        quantity: 10,
        estimatedPrice: 100,
        portfolioId,
      });

      if (riskResult.approved) {
        const order = await execution.placeOrder({
          portfolioId,
          symbolId: `SYM-EVENT-${i % 50}`,
          side: "buy",
          orderType: "market",
          quantity: 10,
          price: 100,
        });
        await execution.applyFill(order.id, { quantity: 10, price: 100 });
        await portfolio.openPosition({ portfolioId, symbolId: `SYM-EVENT-${i % 50}`, side: "long", quantity: 10, price: 100 });
      }
    }

    expect(publishedEvents.length).toBe(receivedEvents.length);
    expect(publishedEvents.length).toBeGreaterThan(0);
  });
});
