import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../engine";
import { MockBrokerAdapter } from "../adapters/mock-broker";
import { createEngineContract } from "@enaltrading/testing";
import { transition } from "../domain/order";

const adapter = new MockBrokerAdapter();

function createEngine(): ExecutionEngine {
  return new ExecutionEngine(adapter);
}

describe("ExecutionEngine — Contract", () => {
  createEngineContract({
    name: "ExecutionEngine",
    create: createEngine,
    tests: [
      {
        name: "initialize",
        input: undefined,
        expected: undefined,
      },
      {
        name: "health",
        input: undefined,
        expected: { status: "healthy" },
      },
    ],
  });

  describe("placeOrder", () => {
    it("should return an order with generated id", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      expect(order.id).toBeDefined();
      expect(order.id).toMatch(/^order-\d+$/);
    });

    it("should set default values for optional fields", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      expect(order.status).toBe("new");
      expect(order.orderType).toBe("limit");
      expect(order.timeInForce).toBe("day");
      expect(order.filledQuantity).toBe(0);
      expect(order.avgFillPrice).toBe(0);
    });

    it("should reject order with invalid parameters", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "",
        symbolId: "",
        side: "buy",
        quantity: -1,
        price: 150.0,
      });

      expect(order.status).toBe("rejected");
      expect(order.auditTrail?.length).toBeGreaterThan(0);
      expect(order.auditTrail?.[0].reason).toBe("Invalid order parameters");
    });

    it("should support idempotency key", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order1 = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
        idempotencyKey: "idem-1",
      });

      const order2 = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "sell",
        quantity: 200,
        price: 151.0,
        idempotencyKey: "idem-1",
      });

      expect(order1.id).toBe(order2.id);
      expect(order2.quantity).toBe(100);
    });
  });

  describe("getOrder", () => {
    it("should retrieve placed order", async () => {
      const engine = createEngine();
      await engine.initialize();
      const placed = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      const retrieved = await engine.getOrder(placed.id);
      expect(retrieved.id).toBe(placed.id);
    });

    it("should throw for unknown order", async () => {
      const engine = createEngine();
      await engine.initialize();
      await expect(engine.getOrder("unknown")).rejects.toThrow("Order not found");
    });
  });

  describe("listOrders", () => {
    it("should return all orders", async () => {
      const engine = createEngine();
      await engine.initialize();
      await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });
      await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-2",
        side: "sell",
        quantity: 50,
        price: 200.0,
      });

      const orders = await engine.listOrders();
      expect(orders.length).toBe(2);
    });

    it("should return empty array when no orders", async () => {
      const engine = createEngine();
      await engine.initialize();
      const orders = await engine.listOrders();
      expect(orders).toEqual([]);
    });
  });

  describe("cancelOrder", () => {
    it("should cancel a new order", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      const cancelled = await engine.cancelOrder(order.id);
      expect(cancelled.status).toBe("cancelled");
    });

    it("should throw when cancelling unknown order", async () => {
      const engine = createEngine();
      await engine.initialize();
      await expect(engine.cancelOrder("unknown")).rejects.toThrow("Order not found");
    });

    it("should throw when cancelling filled order", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      const filled = await transition(order, "filled");
      engine["orders"].set(filled.id, filled);

      await expect(engine.cancelOrder(filled.id)).rejects.toThrow("Cannot cancel order in status filled");
    });
  });

  describe("getFills", () => {
    it("should return empty array when no fills", async () => {
      const engine = createEngine();
      await engine.initialize();
      const order = await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      const fills = await engine.getFills(order.id);
      expect(fills).toEqual([]);
    });
  });

  describe("event emission", () => {
    it("should emit events via onEvent", async () => {
      const engine = createEngine();
      await engine.initialize();
      const events: string[] = [];

      engine.onEvent((e) => {
        events.push(e.type);
      });

      await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      expect(events).toContain("execution.order.created");
      expect(events).toContain("execution.order.validated");
      expect(events).toContain("execution.order.submitted");
      expect(events).toContain("execution.order.accepted");
    });

    it("should allow unsubscribing from events", async () => {
      const engine = createEngine();
      await engine.initialize();
      const events: string[] = [];

      const unsub = engine.onEvent((e) => {
        events.push(e.type);
      });

      await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
      });

      unsub();

      await engine.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-2",
        side: "sell",
        quantity: 50,
        price: 200.0,
      });

      expect(events.length).toBe(4);
    });
  });
});
