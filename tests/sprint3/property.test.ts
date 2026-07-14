import { describe, it, expect } from "vitest";
import { PropertyTester } from "@enaltrading/testing";
import { ExecutionEngine } from "@enaltrading/engines/execution-engine";

describe("Sprint 3 Reliability - Property Tests", () => {
  it("order placement preserves idempotency", async () => {
    const tester = new PropertyTester();
    tester.register({
      name: "order.idempotencyKey.deduplication",
      property: async (input: { key: string; quantity: number }) => {
        const engine = new ExecutionEngine();
        const order1 = await engine.placeOrder({ idempotencyKey: input.key, quantity: input.quantity, symbolId: "BTC-USDT", portfolioId: "p1" });
        const order2 = await engine.placeOrder({ idempotencyKey: input.key, quantity: input.quantity, symbolId: "BTC-USDT", portfolioId: "p1" });
        return order1.id === order2.id;
      },
      generateInput: () => ({ key: `idem-${Math.random().toString(36).slice(2)}`, quantity: Math.floor(Math.random() * 100) + 1 }),
      iterations: 50,
    });
    const result = await tester.runAll();
    expect(result.failed).toBe(0);
  });

  it("fill application is idempotent", async () => {
    const tester = new PropertyTester();
    tester.register({
      name: "order.fill.idempotency",
      property: async (input: { quantity: number; price: number }) => {
        const engine = new ExecutionEngine();
        const order = await engine.placeOrder({ quantity: 10, symbolId: "BTC-USDT", portfolioId: "p1" });
        await engine.applyFill(order.id, { quantity: input.quantity, price: input.price });
        const status1 = (await engine.getOrder(order.id)).status;
        await engine.applyFill(order.id, { quantity: input.quantity, price: input.price });
        const status2 = (await engine.getOrder(order.id)).status;
        return status1 === status2;
      },
      generateInput: () => ({ quantity: Math.floor(Math.random() * 10) + 1, price: Math.random() * 1000 }),
      iterations: 50,
    });
    const result = await tester.runAll();
    expect(result.failed).toBe(0);
  });
});
