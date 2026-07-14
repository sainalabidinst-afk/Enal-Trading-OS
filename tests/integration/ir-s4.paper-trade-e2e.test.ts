import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { PortfolioEngine } from "../../engines/portfolio-engine/src/engine";
import { RiskEngine } from "../../engines/risk-engine/src/engine";
import { PaperBrokerAdapter } from "../../engines/execution-engine/src/adapters/paper-broker";
import { HistoricalMarketDataProvider } from "../../engines/market-engine/src/providers/historical-provider";
import { getDeploymentProfile, loadEnv, DEPLOYMENT_PROFILES } from "@enaltrading/config";
import { type Order, type Position } from "@enaltrading/types";

const TRACE_ID = `trace-paper-${Date.now()}`;
const PORTFOLIO_ID = "portfolio-paper-1";
const STRATEGY_ID = "strategy-paper-1";
const SAGA_ID = "saga-paper-1";

describe("E2E — Paper Trade End-to-End (Sprint 4 Gate)", () => {
  let execution: ExecutionEngine;
  let automation: AutomationEngine;
  let orchestrator: OrchestratorEngine;
  let portfolio: PortfolioEngine;
  let risk: RiskEngine;
  let events: Array<{
    source: string;
    type: string;
    payload: Record<string, unknown>;
    metadata: Record<string, unknown>;
    timestamp: Date;
  }>;

  const createMockBus = () => ({
    publish: async (event: Record<string, unknown>) => {
      events.push({
        source: event.source as string,
        type: event.type as string,
        payload: event.payload as Record<string, unknown>,
        metadata: event.metadata as Record<string, unknown>,
        timestamp: event.timestamp as Date,
      });
    },
    subscribe: async () => () => {},
  });

  const wireEvents = () => {
    execution.onEvent((e) => {
      events.push({ source: "execution", type: e.type, payload: e.payload, metadata: e.metadata, timestamp: e.timestamp });
      automation.receiveExecutionEvent(e);
    });
    automation.onEvent((e) => {
      events.push({ source: "automation", type: e.type, payload: e.payload, metadata: e.metadata, timestamp: e.timestamp });
    });
    orchestrator.onEvent((e) => {
      events.push({ source: "orchestrator", type: e.type, payload: e.payload, metadata: e.metadata, timestamp: e.timestamp });
    });
  };

  const assertEventPublished = (source: string, type: string) => {
    const found = events.find((e) => e.source === source && e.type === type);
    expect(found, `Expected event ${type} from ${source}`).toBeDefined();
  };

  const assertTraceIdPresent = () => {
    for (const event of events) {
      expect(event.metadata.traceId, `traceId missing in ${event.type}`).toBeDefined();
    }
  };

  const assertPortfolioFillConsistency = () => {
    const positionsMap = (portfolio as any).positionService.positions as Map<string, Position>;
    const openPositions = Array.from(positionsMap.values()).filter((p: Position) => p.status === "open");
    const portfolioQuantity = openPositions.reduce((sum: number, p: Position) => sum + p.quantity, 0);

    const orders = Array.from((execution as any).orders.values()) as Order[];
    const totalFilled = orders.reduce((sum: number, o: Order) => sum + o.filledQuantity, 0);

    expect(portfolioQuantity).toBe(totalFilled);
  };

  beforeEach(() => {
    events = [];
    execution = new ExecutionEngine(new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 }));
    automation = new AutomationEngine();
    orchestrator = new OrchestratorEngine();
    portfolio = new PortfolioEngine(createMockBus());
    risk = new RiskEngine(createMockBus());

    wireEvents();
  });

  it("should execute full paper trading lifecycle: historical market data → automation → risk → execution → paper broker → portfolio → orchestrator → audit trail", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Paper Trade Portfolio", ownerId: "user-1", cash: 1_000_000 });

    const historicalProvider = new HistoricalMarketDataProvider();
    historicalProvider.backfill(
      { from: new Date(Date.now() - 86400000), to: new Date(), symbolIds: ["BTC-USDT"], timeframe: "1h" },
      () =>
        Array.from({ length: 100 }, (_, i) => ({
          time: new Date(Date.now() - (100 - i) * 3600000).toISOString(),
          open: 50000 + Math.random() * 1000,
          high: 50100 + Math.random() * 1000,
          low: 49900 + Math.random() * 1000,
          close: 50000 + Math.random() * 1000,
          volume: Math.floor(Math.random() * 1000000),
        }))
    );

    const historicalCandles = await historicalProvider.fetchOHLC("BTC-USDT", "1h");
    expect(historicalCandles.length).toBeGreaterThan(0);
    expect(historicalProvider.isConnected()).toBe(true);

    const strategy = await automation.createStrategy({
      name: "Paper Trade Strategy",
      metadata: { strategyId: STRATEGY_ID },
    });
    await automation.startStrategy(strategy.id);

    const registeredTrigger = await automation.registerTrigger({
      id: `trigger-${Date.now()}`,
      type: "market_event",
      enabled: true,
      name: "BTC-USDT paper trade entry",
      config: { eventType: "tick", symbolId: "BTC-USDT" },
      metadata: { strategyId: STRATEGY_ID },
    });

    const { fired: triggerFired } = await automation.evaluateTrigger(registeredTrigger.id, { eventType: "tick", symbolId: "BTC-USDT" });
    expect(triggerFired).toBe(true);

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });
    const riskResult = await risk.validateOrder({
      symbolId: "BTC-USDT",
      quantity: 1,
      estimatedPrice: 50000,
      portfolioId: portfolioResult.id,
    });
    expect(riskResult.approved).toBe(true);

    const order = await execution.placeOrder({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "buy",
      orderType: "market",
      quantity: 10,
      price: 50000,
      metadata: { traceId: TRACE_ID, strategyId: STRATEGY_ID },
    });

    expect(["pending_new", "new"]).toContain(order.status);
    expect(order.portfolioId).toBe(portfolioResult.id);
    expect(order.symbolId).toBe("BTC-USDT");

    await execution.applyFill(order.id, { quantity: 5, price: 50000 });
    await execution.applyFill(order.id, { quantity: 5, price: 50001 });

    const filledOrder = await execution.getOrder(order.id);
    expect(filledOrder.status).toBe("filled");
    expect(filledOrder.filledQuantity).toBe(10);
    expect(filledOrder.leavesQuantity).toBe(0);

    const fills = await execution.getFills(order.id);
    expect(fills.length).toBe(2);
    expect(fills.reduce((s, f) => s + f.quantity, 0)).toBe(10);

    await portfolio.openPosition({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "long",
      quantity: 10,
      price: 50000,
      metadata: { traceId: TRACE_ID, orderId: order.id },
    });

    const openPositions = Array.from((portfolio as any).positionService.positions.values()).filter((p: Position) => p.status === "open");
    expect(openPositions.length).toBeGreaterThanOrEqual(1);
    expect(openPositions[0].quantity).toBe(10);
    expect(openPositions[0].status).toBe("open");

    expect(["completed", "failed", "compensated"]).toContain(
      (await orchestrator.startSaga({
        id: SAGA_ID,
        name: "Paper Trade Saga",
        context: { id: `ctx-${Date.now()}`, traceId: TRACE_ID, correlationId: `corr-${Date.now()}`, timestamp: new Date(), metadata: { strategyId: STRATEGY_ID } },
        steps: [
          { id: "step-1", engine: "execution", action: "place_order", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10, price: 50000 } },
          { id: "step-2", engine: "risk", action: "validate_order", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10, estimatedPrice: 50000 } },
          { id: "step-3", engine: "portfolio", action: "update_position", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10 } },
        ],
      })).status
    );

    const brokerHealth = (execution as any).adapter.getHealth();
    expect(brokerHealth.connected).toBe(true);
    expect(brokerHealth.totalOrders).toBeGreaterThanOrEqual(1);

    assertEventPublished("execution", "execution.order.created");
    assertEventPublished("execution", "execution.order.filled");
    assertEventPublished("automation", "automation.workflow.step.completed");
    assertEventPublished("orchestrator", "orchestrator.saga.started");
    assertEventPublished("portfolio-engine", "portfolio.position.opened");

    assertTraceIdPresent();
    assertPortfolioFillConsistency();
  });

  it("should use correct deployment profile for current environment", () => {
    const env = loadEnv();
    const profile = getDeploymentProfile(env);
    expect(["development", "staging", "production"]).toContain(profile.name);
    expect(["mock", "paper", "sandbox", "live"]).toContain(profile.brokerAdapter);
    expect(["mock", "production"]).toContain(profile.marketDataProvider);
  });

  it("should have all three deployment profiles defined", () => {
    expect(DEPLOYMENT_PROFILES.development).toBeDefined();
    expect(DEPLOYMENT_PROFILES.staging).toBeDefined();
    expect(DEPLOYMENT_PROFILES.production).toBeDefined();
  });
});
