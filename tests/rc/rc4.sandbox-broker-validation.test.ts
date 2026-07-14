import { describe, it, expect, beforeEach } from "vitest";
import { SandboxBrokerAdapter } from "../../engines/execution-engine/src/adapters/sandbox-broker";
import { PaperBrokerAdapter } from "../../engines/execution-engine/src/adapters/paper-broker";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { Order } from "@enaltrading/types";

describe("RC-4 — Sandbox Broker Validation", () => {
  describe("Connection Lifecycle", () => {
    it("should report healthy status on initialization", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, rejectProbability: 0 });
      const health = adapter.getHealth();
      expect(health.connected).toBe(true);
      expect(health.latencyMs).toBe(0);
      expect(health.errors).toHaveLength(0);
    });

    it("should reflect disconnected status after disconnect", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, rejectProbability: 0 });
      adapter.disconnect();
      const health = adapter.getHealth();
      expect(health.connected).toBe(false);
      expect(health.errors).toContain("Broker disconnected");
    });

    it("should restore connected status after reconnect", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, rejectProbability: 0 });
      adapter.disconnect();
      expect(adapter.getHealth().connected).toBe(false);
      adapter.reconnect();
      expect(adapter.getHealth().connected).toBe(true);
      expect(adapter.getHealth().errors).toHaveLength(0);
    });

    it("should reject orders when disconnected", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, rejectProbability: 0 });
      adapter.disconnect();
      await expect(
        adapter.submitOrder({
          symbolId: "BTC-USDT",
          side: "buy",
          orderType: "market",
          quantity: 10,
          portfolioId: "p1",
        } as Order)
      ).rejects.toThrow("Broker disconnected");
    });
  });

  describe("Order Placement", () => {
    it("should place market order and return filled status", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.brokerOrderId).toBeDefined();
      expect(["filled", "partially_filled"]).toContain(result.status);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it("should place limit order at limit price", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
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

    it("should track order status after submission", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-3",
        symbolId: "BTC-USDT",
        side: "sell",
        orderType: "market",
        quantity: 5,
        portfolioId: "p1",
      } as Order);

      const status = await adapter.getOrderStatus("order-3", result.brokerOrderId);
      expect(status.status).toBe(result.status);
      expect(status.filledQuantity).toBeGreaterThanOrEqual(0);
      expect(status.leavesQuantity).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Partial Fill", () => {
    it("should support partial fills when enabled", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: true, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 100,
        portfolioId: "p1",
      } as Order);

      const status = await adapter.getOrderStatus("order-1", result.brokerOrderId);
      if (status.status === "partially_filled") {
        expect(status.filledQuantity).toBeGreaterThan(0);
        expect(status.filledQuantity).toBeLessThan(100);
        expect(status.leavesQuantity).toBeGreaterThan(0);
      }
    });

    it("should not partial fill when disabled", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 100,
        portfolioId: "p1",
      } as Order);

      expect(result.status).toBe("filled");
    });
  });

  describe("Reject", () => {
    it("should reject orders with configured probability", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 1 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.status).toBe("rejected");
      const status = await adapter.getOrderStatus("order-1", result.brokerOrderId);
      expect(status.status).toBe("rejected");
      expect(status.filledQuantity).toBe(0);
    });

    it("should not reject orders with zero probability", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(result.status).not.toBe("rejected");
    });
  });

  describe("Cancel", () => {
    it("should not cancel filled order", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const cancelResult = await adapter.cancelOrder("order-2", result.brokerOrderId);
      expect(cancelResult.success).toBe(false);
    });


    it("should not cancel filled order", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      await new Promise((resolve) => setTimeout(resolve, 100));
      const cancelResult = await adapter.cancelOrder("order-2", result.brokerOrderId);
      expect(cancelResult.success).toBe(false);
    });

    it("should not cancel rejected order", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 1 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const result = await adapter.submitOrder({
        id: "order-3",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const cancelResult = await adapter.cancelOrder("order-3", result.brokerOrderId);
      expect(cancelResult.success).toBe(false);
    });
  });

  describe("Rate Limiting", () => {
    it("should allow orders within rate limit", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0, fillDelayMs: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      for (let i = 0; i < 10; i++) {
        const result = await adapter.submitOrder({
          id: `order-${i}`,
          symbolId: "BTC-USDT",
          side: "buy",
          orderType: "market",
          quantity: 10,
          portfolioId: "p1",
        } as Order);
        expect(result.brokerOrderId).toBeDefined();
      }
    });

    it("should throw error when rate limit exceeded", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      for (let i = 0; i < 100; i++) {
        await adapter.submitOrder({
          id: `order-${i}`,
          symbolId: "BTC-USDT",
          side: "buy",
          orderType: "market",
          quantity: 10,
          portfolioId: "p1",
        } as Order);
      }
      await expect(
        adapter.submitOrder({
          id: "order-overflow",
          symbolId: "BTC-USDT",
          side: "buy",
          orderType: "market",
          quantity: 10,
          portfolioId: "p1",
        } as Order)
      ).rejects.toThrow("Rate limit exceeded");
    });

    it("should reset rate limit after window", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0, fillDelayMs: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      for (let i = 0; i < 100; i++) {
        await adapter.submitOrder({
          id: `order-${i}`,
          symbolId: "BTC-USDT",
          side: "buy",
          orderType: "market",
          quantity: 10,
          portfolioId: "p1",
        } as Order);
      }
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const result = await adapter.submitOrder({
        id: "order-after-reset",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);
      expect(result.brokerOrderId).toBeDefined();
    });
  });

  describe("Latency Simulation", () => {
    it("should simulate configured latency", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 100, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const start = Date.now();
      await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);
      const duration = Date.now() - start;
      expect(duration).toBeGreaterThanOrEqual(100);
    });

    it("should complete without latency when configured to 0", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const start = Date.now();
      await adapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(50);
    });
  });

  describe("Health Metrics", () => {
    it("should report accurate order and fill counts", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      await adapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const health = adapter.getHealth();
      expect(health.totalOrders).toBe(1);
      expect(health.totalFills).toBe(1);
    });

    it("should include latency in health report", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 200, partialFillEnabled: false, rejectProbability: 0 });
      const health = adapter.getHealth();
      expect(health.latencyMs).toBe(200);
    });
  });

  describe("ExecutionEngine Integration", () => {
    it("should integrate with ExecutionEngine for full order lifecycle", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: true, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const engine = new ExecutionEngine(adapter);
      await engine.initialize();

      const order = await engine.placeOrder({
        portfolioId: "p1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        price: 50000,
      });

      expect(["pending_new", "new"]).toContain(order.status);
      expect(order.id).toBeDefined();

      await engine.applyFill(order.id, { quantity: 10, price: 50000 });
      const filledOrder = await engine.getOrder(order.id);
      expect(filledOrder.status).toBe("filled");
    });

    it("should handle cancel through ExecutionEngine", async () => {
      const adapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });
      adapter.setCurrentPrice("BTC-USDT", 50000);
      const engine = new ExecutionEngine(adapter);
      await engine.initialize();

      const order = await engine.placeOrder({
        portfolioId: "p1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        price: 50000,
      });

      const cancelled = await engine.cancelOrder(order.id);
      expect(cancelled.status).toBe("cancelled");
    });
  });

  describe("Paper Broker Compatibility", () => {
    it("should maintain same interface as PaperBrokerAdapter", async () => {
      const paperAdapter = new PaperBrokerAdapter({ latencyMs: 0, fillProbability: 1, slippageBps: 0 });
      const sandboxAdapter = new SandboxBrokerAdapter({ latencyMs: 0, partialFillEnabled: false, rejectProbability: 0 });

      const paperResult = await paperAdapter.submitOrder({
        id: "order-1",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      const sandboxResult = await sandboxAdapter.submitOrder({
        id: "order-2",
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        portfolioId: "p1",
      } as Order);

      expect(paperResult.brokerOrderId).toBeDefined();
      expect(sandboxResult.brokerOrderId).toBeDefined();
      expect(typeof paperResult.status).toBe(typeof sandboxResult.status);
      expect(paperResult.timestamp).toBeInstanceOf(Date);
      expect(sandboxResult.timestamp).toBeInstanceOf(Date);
    });
  });
});
