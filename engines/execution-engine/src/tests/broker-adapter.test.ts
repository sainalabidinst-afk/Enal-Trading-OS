import { describe, it, expect, beforeEach } from "vitest";
import { PaperBrokerAdapter } from "../adapters/paper-broker";
import { SandboxBrokerAdapter } from "../adapters/sandbox-broker";
import { Order } from "@enaltrading/types";

describe("Sprint 4 — Broker Connectivity", () => {
  describe("PaperBrokerAdapter", () => {
    let adapter: PaperBrokerAdapter;

    beforeEach(() => {
      adapter = new PaperBrokerAdapter({ latencyMs: 0, fillProbability: 1, slippageBps: 0 });
    });

    it("should submit order and return filled status with deterministic fill", async () => {
      const result = await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.brokerOrderId).toBeDefined();
      expect(result.status).toBe("filled");
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it("should return order status after submission", async () => {
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "sell",
        orderType: "limit",
        quantity: 5,
        price: 50000,
        portfolioId: "p1",
      } as Order);

      const status = await adapter.getOrderStatus("order-2", result.brokerOrderId);
      expect(status.status).toBe("filled");
      expect(status.filledQuantity).toBe(5);
      expect(status.leavesQuantity).toBe(0);
    });

    it("should cancel open order and return success", async () => {
      const adapterNoFill = new PaperBrokerAdapter({ latencyMs: 0, fillProbability: 0 });
      const result = await adapterNoFill.submitOrder({
        id: "order-3",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.status).toBe("accepted");
      const cancelResult = await adapterNoFill.cancelOrder("order-3", result.brokerOrderId);
      expect(cancelResult.success).toBe(true);

      const status = await adapterNoFill.getOrderStatus("order-3", result.brokerOrderId);
      expect(status.status).toBe("cancelled");
    });

    it("should report health with connected=true", async () => {
      await adapter.submitOrder({
        id: "order-4",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 1,
        portfolioId: "p1",
      } as Order);

      const health = adapter.getHealth();
      expect(health.connected).toBe(true);
      expect(health.totalOrders).toBe(1);
      expect(health.totalFills).toBe(1);
    });
  });

  describe("SandboxBrokerAdapter", () => {
    let adapter: SandboxBrokerAdapter;

    beforeEach(() => {
      adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: true, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
    });

    it("should simulate realistic execution with latency and partial fills", async () => {
      const result = await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(["filled", "partially_filled", "rejected"]).toContain(result.status);
      expect(result.brokerOrderId).toBeDefined();
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it("should respect limit price for limit orders", async () => {
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "limit",
        price: 49900,
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const status = await adapter.getOrderStatus("order-2", result.brokerOrderId);
      expect(status.avgFillPrice).toBe(49900);
    });

    it("should fill at market price for market orders", async () => {
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-3",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const status = await adapter.getOrderStatus("order-3", result.brokerOrderId);
      expect(status.avgFillPrice).toBeGreaterThanOrEqual(49975);
      expect(status.avgFillPrice).toBeLessThanOrEqual(50025);
    });

    it("should reject orders with configured probability", async () => {
      const rejectingAdapter = new SandboxBrokerAdapter({
        latencyMs: 0,
        rejectProbability: 1,
      });
      rejectingAdapter.setCurrentPrice("BTC-USDT", 50000);

      const result = await rejectingAdapter.submitOrder({
        id: "order-4",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.status).toBe("rejected");
    });

    it("should report health metrics", async () => {
      await adapter.submitOrder({
        id: "order-5",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const health = adapter.getHealth();
      expect(health.connected).toBe(true);
      expect(health.latencyMs).toBe(0);
      expect(health.totalOrders).toBe(1);
    });
  });

  describe("Broker Interface Compliance", () => {
    it("should allow switching from MockBroker to PaperBroker without breaking ExecutionEngine", async () => {
      const { ExecutionEngine } = await import("../engine");
      const { MockBrokerAdapter } = await import("../adapters/mock-broker");
      const { PaperBrokerAdapter } = await import("../adapters/paper-broker");

      const mockEngine = new ExecutionEngine(new MockBrokerAdapter());
      const mockOrder = await mockEngine.placeOrder({
        symbolId: "BTC-USDT",
        quantity: 10,
        portfolioId: "p1",
      });
      expect(["pending_new", "new"]).toContain(mockOrder.status);

      const paperEngine = new ExecutionEngine(new PaperBrokerAdapter({ latencyMs: 0, fillProbability: 1 }));
      const paperOrder = await paperEngine.placeOrder({
        symbolId: "BTC-USDT",
        quantity: 10,
        portfolioId: "p1",
      });
      expect(["pending_new", "new"]).toContain(paperOrder.status);
    });
  });
});
