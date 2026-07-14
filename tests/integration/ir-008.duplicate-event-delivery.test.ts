import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-008 — Duplicate Event Delivery", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should not create duplicate orders when same event is delivered twice", async () => {
    const idempotencyKey = `idem-${Date.now()}`;

    const order1 = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey,
      correlationId: "corr-1",
      metadata: {
        strategyId: "strategy-1",
        workflowId: "workflow-1",
        taskId: "task-1",
        userId: "user-1",
        sessionId: "session-1",
        initiatedBy: "system",
      },
    });

    const order2 = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "sell",
      quantity: 200,
      price: 151.0,
      idempotencyKey,
      correlationId: "corr-2",
      metadata: {
        strategyId: "strategy-2",
        workflowId: "workflow-2",
        taskId: "task-2",
        userId: "user-2",
        sessionId: "session-2",
        initiatedBy: "system",
      },
    });

    expect(order1.id).toBe(order2.id);
    expect(order2.quantity).toBe(100);
    expect(order2.side).toBe("buy");

    const allOrders = await ctx.execution.listOrders();
    expect(allOrders.length).toBe(1);
  });

  it("should not create duplicate orders when duplicate events are emitted", async () => {
    const engine = new ExecutionEngine();
    const receivedEvents: string[] = [];

    engine.onEvent((event) => {
      receivedEvents.push(event.type);
    });

    await engine.initialize();

    const idempotencyKey = `idem-dup-${Date.now()}`;
    const order1 = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey,
    });

    const order2 = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "sell",
      quantity: 200,
      price: 151.0,
      idempotencyKey,
    });

    expect(order1.id).toBe(order2.id);
    expect(order1.quantity).toBe(100);

    const allOrders = await engine.listOrders();
    expect(allOrders.length).toBe(1);
  });

  it("should maintain consistent state under duplicate event delivery", async () => {
    const engine = new ExecutionEngine();
    let createdEventCount = 0;
    let acceptedEventCount = 0;

    engine.onEvent((event) => {
      if (event.type === "execution.order.created") createdEventCount++;
      if (event.type === "execution.order.accepted") acceptedEventCount++;
    });

    await engine.initialize();

    const idempotencyKey = `idem-state-${Date.now()}`;
    await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey,
    });

    await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "sell",
      quantity: 200,
      price: 151.0,
      idempotencyKey,
    });

    expect(createdEventCount).toBe(1);
    expect(acceptedEventCount).toBe(1);

    const allOrders = await engine.listOrders();
    expect(allOrders.length).toBe(1);
    expect(allOrders[0].status).toBe("new");
  });

  it("should handle duplicate fill events without creating duplicate fills", async () => {
    const engine = new ExecutionEngine();

    await engine.initialize();

    const order = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    await engine.applyFill(order.id, { quantity: 30, price: 150.0 });

    const fillsAfterFirst = await engine.getFills(order.id);
    expect(fillsAfterFirst.length).toBe(1);

    await engine.applyFill(order.id, { quantity: 30, price: 150.0 });

    const fillsAfterSecond = await engine.getFills(order.id);
    expect(fillsAfterSecond.length).toBe(1);

    const allOrders = await engine.listOrders();
    expect(allOrders.length).toBe(1);
    expect(allOrders[0].status).toBe("partially_filled");
  });

  it("should preserve order state when duplicate cancellation events are received", async () => {
    const engine = new ExecutionEngine();

    await engine.initialize();

    const order = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    await engine.cancelOrder(order.id);

    const allOrdersAfterFirstCancel = await engine.listOrders();
    expect(allOrdersAfterFirstCancel.length).toBe(1);
    expect(allOrdersAfterFirstCancel[0].status).toBe("cancelled");

    await engine.cancelOrder(order.id);

    const allOrdersAfterSecondCancel = await engine.listOrders();
    expect(allOrdersAfterSecondCancel.length).toBe(1);
    expect(allOrdersAfterSecondCancel[0].status).toBe("cancelled");
  });
});
