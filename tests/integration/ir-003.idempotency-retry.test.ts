import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-003 — Idempotency + retry with backoff", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should return same order for duplicate idempotency key", async () => {
    const order1 = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey: "idem-123",
    });

    const order2 = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "sell",
      quantity: 200,
      price: 151.0,
      idempotencyKey: "idem-123",
    });

    expect(order1.id).toBe(order2.id);
    expect(order2.quantity).toBe(100);
  });

  it("should not create duplicate orders with same idempotency key", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey: "idem-456",
    });

    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "sell",
      quantity: 200,
      price: 151.0,
      idempotencyKey: "idem-456",
    });

    const orders = await ctx.execution.listOrders();
    const matching = orders.filter((o) => o.idempotencyKey === "idem-456");
    expect(matching.length).toBe(1);
  });

  it("should propagate idempotencyKey in event metadata", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      idempotencyKey: "idem-789",
    });

    const events = ctx.capture.getEvents({ source: "execution" });
    const hasIdempotencyKey = events.some((e) => e.metadata.idempotencyKey === "idem-789");
    expect(hasIdempotencyKey).toBe(true);
  });
});
