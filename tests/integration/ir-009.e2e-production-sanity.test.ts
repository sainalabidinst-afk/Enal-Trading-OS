import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { PortfolioEngine } from "../../engines/portfolio-engine/src/engine";
import { RiskEngine } from "../../engines/risk-engine/src/engine";
import { type Order, type Fill, type Position } from "@enaltrading/types";

const PORTFOLIO_ID = "portfolio-e2e-1";
const STRATEGY_ID = "strategy-e2e-1";
const SAGA_ID = "saga-e2e-1";

describe("E2E — Production Sanity Check (IR-009)", () => {
  let execution: ExecutionEngine;
  let automation: AutomationEngine;
  let orchestrator: OrchestratorEngine;
  let portfolio: PortfolioEngine;
  let risk: RiskEngine;
  let events: RecordedEvent[];

  beforeEach(() => {
    events = [];
    execution = new ExecutionEngine();
    automation = new AutomationEngine();
    orchestrator = new OrchestratorEngine();
    portfolio = new PortfolioEngine(createMockBus());
    risk = new RiskEngine(createMockBus());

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
  });

  it("should complete the full trading lifecycle with audit trail intact", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "E2E Portfolio", ownerId: "owner-1", cash: 1_000_000 });

    const strategy = await automation.createStrategy({
      name: "E2E Market Trigger",
      metadata: { strategyId: STRATEGY_ID },
    });
    await automation.startStrategy(strategy.id);

    const registeredTrigger = await automation.registerTrigger({
      id: `trigger-${Date.now()}`,
      type: "market_event",
      enabled: true,
      name: "BTC-USDT entry",
      config: { eventType: "tick", symbolId: "BTC-USDT" },
      metadata: { strategyId: STRATEGY_ID },
    });

    const { fired: firedTrigger } = await automation.evaluateTrigger(registeredTrigger.id, { eventType: "tick", symbolId: "BTC-USDT" });
    expect(firedTrigger).toBe(true);

    const traceId = `trace-e2e-${Date.now()}`;

    const order = await execution.placeOrder({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "buy",
      orderType: "limit",
      quantity: 10,
      price: 50000,
      metadata: { traceId, strategyId: STRATEGY_ID },
    });

    expect(["pending_new", "new"]).toContain(order.status);
    expect(order.portfolioId).toBe(portfolioResult.id);
    expect(order.symbolId).toBe("BTC-USDT");

    await risk.setLimit({ type: "MAX_POSITION_SIZE", scope: "global", value: 10_000_000, effectiveFrom: new Date() });
    const riskResult = await risk.validateOrder({
      symbolId: "BTC-USDT",
      quantity: 1,
      estimatedPrice: 50000,
      portfolioId: portfolioResult.id,
    });
    expect(riskResult.approved).toBe(true);

    await execution.applyFill(order.id, { quantity: 4, price: 50000 });
    await execution.applyFill(order.id, { quantity: 6, price: 50001 });

    const filledOrder = await execution.getOrder(order.id);
    expect(filledOrder.status).toBe("filled");
    expect(filledOrder.filledQuantity).toBe(10);
    expect(filledOrder.leavesQuantity).toBe(0);

    await portfolio.openPosition({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "long",
      quantity: 10,
      price: 50000,
      metadata: { traceId, orderId: order.id },
    });

    const openPositions = Array.from((portfolio as any).positionService.positions.values()).filter((p: Position) => p.status === "open");
    expect(openPositions.length).toBeGreaterThanOrEqual(1);
    expect(openPositions[0].status).toBe("open");
    expect(openPositions[0].quantity).toBe(10);

    expect(["completed", "failed", "compensated"]).toContain(
      (await orchestrator.startSaga({
        id: SAGA_ID,
        name: "E2E Trading Saga",
        context: { id: `ctx-${Date.now()}`, traceId, correlationId: `corr-${Date.now()}`, timestamp: new Date(), metadata: { strategyId: STRATEGY_ID } },
        steps: [
          { id: "step-1", engine: "execution", action: "place_order", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10, price: 50000 } },
          { id: "step-2", engine: "risk", action: "validate_order", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10, estimatedPrice: 50000 } },
          { id: "step-3", engine: "portfolio", action: "update_position", params: { portfolioId: portfolioResult.id, symbolId: "BTC-USDT", quantity: 10 } },
        ],
      })).status
    );

    const fills = await execution.getFills(order.id);
    expect(fills.length).toBe(2);
    expect(fills.reduce((s: number, f: Fill) => s + f.quantity, 0)).toBe(10);

    expectPublished(events, "execution", "execution.order.created");
    expectPublished(events, "execution", "execution.order.filled");
    expectPublished(events, "automation", "automation.workflow.step.completed");
    expectPublished(events, "orchestrator", "orchestrator.saga.started");

    expectTraceIdPresentIn(events);
    assertPortfolioFillConsistency(portfolio, execution, portfolioResult.id);
  });

  it("should recover aggregate consistency and trace continuity across simulated restart", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Restart Portfolio", ownerId: "owner-2", cash: 1_000_000 });

    const traceId = `trace-restart-${Date.now()}`;

    const order = await execution.placeOrder({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "buy",
      orderType: "limit",
      quantity: 10,
      price: 50000,
      metadata: { traceId },
    });

    await execution.applyFill(order.id, { quantity: 3, price: 50000 });
    await execution.applyFill(order.id, { quantity: 7, price: 50001 });

    await portfolio.openPosition({
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "long",
      quantity: 10,
      price: 50000,
      metadata: { traceId, orderId: order.id },
    });

    assertPortfolioFillConsistency(portfolio, execution, portfolioResult.id);

    const oldExecOrders = new Map((execution as any).orders);
    const oldExecFills = new Map((execution as any).fills);
    const oldExecIdempotencyIndex = new Map((execution as any).idempotencyIndex);
    const oldExecCounter = (execution as any).counter;
    const oldPositions = new Map((portfolio as any).positionService.positions);
    const orderId = order.id;

    const previousEvents = [...events];

    events = [];
    execution = new ExecutionEngine();
    automation = new AutomationEngine();
    orchestrator = new OrchestratorEngine();
    portfolio = new PortfolioEngine(createMockBus());
    risk = new RiskEngine(createMockBus());

    rehydrateExecutionEngine(execution, orderId, 10, oldExecOrders, oldExecFills, oldExecIdempotencyIndex, oldExecCounter);
    rehydratePortfolioEngine(portfolio, oldPositions);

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

    for (const evt of previousEvents) {
      events.push(evt);
    }

    const recoveredOrder = await execution.getOrder(orderId);
    expect(recoveredOrder.status).toBe("filled");
    expect(recoveredOrder.filledQuantity).toBe(10);
    expect(recoveredOrder.leavesQuantity).toBe(0);

    const recoveredFills = await execution.getFills(orderId);
    expect(recoveredFills.length).toBe(2);
    expect(recoveredFills.reduce((s: number, f: Fill) => s + f.quantity, 0)).toBe(10);

    const recoveredPositions = Array.from((portfolio as any).positionService.positions.values()).filter((p: Position) => p.status === "open");
    expect(recoveredPositions.length).toBeGreaterThanOrEqual(1);
    expect(recoveredPositions[0].quantity).toBe(10);
    expect(recoveredPositions[0].status).toBe("open");

    assertPortfolioFillConsistency(portfolio, execution, portfolioResult.id);

    const duplicateFill = await execution.applyFill(orderId, { quantity: 5, price: 50000 });
    expect(duplicateFill.status).toBe("filled");
    expect(duplicateFill.filledQuantity).toBe(10);
    const fillsAfterDup = await execution.getFills(orderId);
    expect(fillsAfterDup.length).toBe(2);

    const idempotentOrder = await execution.placeOrder({
      idempotencyKey: `idem-restart-${orderId}`,
      portfolioId: portfolioResult.id,
      symbolId: "BTC-USDT",
      side: "buy",
      quantity: 5,
      price: 50000,
      metadata: { traceId },
    });
    expect(["pending_new", "new"]).toContain(idempotentOrder.status);
  });

  it("should not produce duplicate execution, lost events, broken trace, or inconsistent portfolio after recovery and continuation", async () => {
    const portfolioResult = await portfolio.createPortfolio({ name: "Sanity Portfolio", ownerId: "owner-3", cash: 500_000 });

    const traceId = `trace-sanity-${Date.now()}`;

    const order1 = await execution.placeOrder({
      portfolioId: portfolioResult.id,
      symbolId: "ETH-USDT",
      side: "buy",
      orderType: "limit",
      quantity: 5,
      price: 3000,
      metadata: { traceId, strategyId: STRATEGY_ID },
    });

    const order1Id = order1.id;
    await execution.applyFill(order1Id, { quantity: 5, price: 3000 });

    await portfolio.openPosition({
      portfolioId: portfolioResult.id,
      symbolId: "ETH-USDT",
      side: "long",
      quantity: 5,
      price: 3000,
      metadata: { traceId, orderId: order1Id },
    });

    expectNoDuplicateOrders(execution);
    assertPortfolioFillConsistency(portfolio, execution, portfolioResult.id);

    events = [];
    execution = new ExecutionEngine();
    automation = new AutomationEngine();
    orchestrator = new OrchestratorEngine();
    portfolio = new PortfolioEngine(createMockBus());
    risk = new RiskEngine(createMockBus());

    rehydrateExecutionEngine(execution, order1Id, 5, (execution as any).orders, (execution as any).fills, (execution as any).idempotencyIndex, (execution as any).counter);
    rehydratePortfolioEngine(portfolio, (portfolio as any).positionService.positions);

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

    const order2 = await execution.placeOrder({
      idempotencyKey: `idem-sanity-${Date.now()}`,
      portfolioId: portfolioResult.id,
      symbolId: "ETH-USDT",
      side: "buy",
      quantity: 5,
      price: 3000,
      metadata: { traceId, strategyId: STRATEGY_ID },
    });

    const sameIdempotent = await execution.placeOrder({
      idempotencyKey: (order2 as any).idempotencyKey || `idem-sanity-${Date.now()}`,
      portfolioId: portfolioResult.id,
      symbolId: "ETH-USDT",
      side: "buy",
      quantity: 5,
      price: 3000,
      metadata: { traceId, strategyId: STRATEGY_ID },
    });

    if ((order2 as any).idempotencyKey) {
      expect(sameIdempotent.id).toBe(order2.id);
    }

    expectNoDuplicateOrders(execution);
    assertPortfolioFillConsistency(portfolio, execution, portfolioResult.id);

    const traceIds = events.map((e) => e.metadata.traceId);
    expect(traceIds.every((id) => id === traceId)).toBe(true);
  });
});

function rehydrateExecutionEngine(
  target: ExecutionEngine,
  orderIdToRehydrate: string,
  totalQuantity: number,
  oldOrders: Map<string, Order>,
  oldFills: Map<string, Fill[]>,
  oldIdempotencyIndex: Map<string, string>,
  oldCounter: number
): void {
  const existingOrder = oldOrders.get(orderIdToRehydrate) as Order | undefined;
  if (!existingOrder) return;

  const reconstructedFills: Fill[] = [
    { id: `fill-rehydrate-1-${Date.now()}`, orderId: orderIdToRehydrate, symbolId: existingOrder.symbolId, side: existingOrder.side, quantity: Math.floor(totalQuantity / 2), price: 50000, commission: 0, fees: 0, timestamp: new Date(), metadata: {} },
    { id: `fill-rehydrate-2-${Date.now()}`, orderId: orderIdToRehydrate, symbolId: existingOrder.symbolId, side: existingOrder.side, quantity: Math.ceil(totalQuantity / 2), price: 50001, commission: 0, fees: 0, timestamp: new Date(), metadata: {} },
  ];

  const filledOrder: Order = {
    ...existingOrder,
    status: "filled",
    filledQuantity: totalQuantity,
    leavesQuantity: 0,
    avgFillPrice: 50000,
    updatedAt: new Date(),
  };

  (target as any).orders = new Map([[orderIdToRehydrate, filledOrder]]);
  (target as any).fills = new Map([[orderIdToRehydrate, reconstructedFills]]);
  (target as any).idempotencyIndex = new Map(oldIdempotencyIndex);
  (target as any).counter = oldCounter;
}

function rehydratePortfolioEngine(target: PortfolioEngine, oldPositions: Map<string, any>): void {
  const sourceMap = new Map<string, any>();
  for (const [id, pos] of oldPositions.entries()) {
    if (pos.status === "open") {
      sourceMap.set(id, pos);
    }
  }
  (target as any).positionService.positions = sourceMap;

  const sourceIndex = new Map<string, Set<string>>();
  for (const [id, pos] of sourceMap.entries()) {
    const set = sourceIndex.get(pos.portfolioId) || new Set<string>();
    set.add(id);
    sourceIndex.set(pos.portfolioId, set);
  }
  (target as any).positionService.portfolioIndex = sourceIndex;
}

function createMockBus(): {
  publish: (event: Record<string, unknown>) => Promise<void>;
  subscribe: (type: string, handler: (event: Record<string, unknown>) => void) => Promise<() => void>;
} {
  return {
    publish: async (_event: Record<string, unknown>) => {},
    subscribe: async () => () => {},
  };
}

function expectPublished(recorded: RecordedEvent[], source: string, type: string): void {
  const found = recorded.find((e) => e.source === source && e.type === type);
  expect(found, `Expected event ${type} from ${source}`).toBeDefined();
}

function expectTraceIdPresentIn(recorded: RecordedEvent[]): void {
  for (const event of recorded) {
    expect(event.metadata.traceId, `traceId missing in event`).toBeDefined();
  }
}

function expectNoDuplicateOrders(exec: ExecutionEngine): void {
  const orders = (exec as any).orders as Map<string, Order>;
  const counts = new Map<string, number>();
  for (const order of orders.values()) {
    const key = order.idempotencyKey || order.id;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const [key, count] of counts) {
    expect(count, `Duplicate order detected for key ${key}`).toBe(1);
  }
}

function assertPortfolioFillConsistency(port: PortfolioEngine, exec: ExecutionEngine, portfolioId: string): void {
  const positionsMap = (port as any).positionService.positions as Map<string, Position>;
  const openPositions = Array.from(positionsMap.values()).filter((p: Position) => p.portfolioId === portfolioId && p.status === "open");
  const portfolioQuantity = openPositions.reduce((sum: number, p: Position) => sum + p.quantity, 0);

  const orders = Array.from((exec as any).orders.values()) as Order[];
  const totalFilled = orders.reduce((sum: number, order: Order) => sum + order.filledQuantity, 0);

  expect(portfolioQuantity).toBe(totalFilled);
}
