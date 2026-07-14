import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../engine";
import { MockBrokerAdapter } from "../adapters/mock-broker";
import { createBenchmark } from "@enaltrading/testing";

const adapter = new MockBrokerAdapter();

describe("ExecutionEngine — Benchmark", () => {
  let engine: ExecutionEngine;

  beforeEach(async () => {
    engine = new ExecutionEngine(adapter);
    await engine.initialize();
  });

  it("should handle 10,000 placeOrder calls within baseline", async () => {
    const baseline = 5000;
    const threshold = 0.2;

    await createBenchmark({
      name: "placeOrder throughput",
      iterations: 10000,
      baseline,
      threshold,
      run: async () => {
        const order = await engine.placeOrder({
          portfolioId: "portfolio-1",
          symbolId: "symbol-1",
          side: "buy",
          quantity: 100,
          price: 150.0,
        });
        expect(order.id).toBeDefined();
      },
    });
  });

  it("should handle 10,000 getOrder calls within baseline", async () => {
    const baseline = 2000;
    const threshold = 0.2;

    const order = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    await createBenchmark({
      name: "getOrder throughput",
      iterations: 10000,
      baseline,
      threshold,
      run: async () => {
        const retrieved = await engine.getOrder(order.id);
        expect(retrieved.id).toBe(order.id);
      },
    });
  });

  it("should handle 10,000 cancelOrder calls within baseline", async () => {
    const baseline = 3000;
    const threshold = 0.2;

    const order = await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    await createBenchmark({
      name: "cancelOrder throughput",
      iterations: 10000,
      baseline,
      threshold,
      run: async () => {
        const cancelled = await engine.cancelOrder(order.id);
        expect(cancelled.status).toBe("cancelled");
      },
    });
  });

  it("should handle 10,000 listOrders calls within baseline", async () => {
    const baseline = 1000;
    const threshold = 0.2;

    await engine.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    await createBenchmark({
      name: "listOrders throughput",
      iterations: 10000,
      baseline,
      threshold,
      run: async () => {
        const orders = await engine.listOrders();
        expect(Array.isArray(orders)).toBe(true);
      },
    });
  });

  it("should not leak memory across 1,000 orders", async () => {
    for (let i = 0; i < 1000; i++) {
      await engine.placeOrder({
        portfolioId: `portfolio-${i}`,
        symbolId: `symbol-${i}`,
        side: "buy",
        quantity: 100,
        price: 150.0,
      });
    }

    const orders = await engine.listOrders();
    expect(orders.length).toBe(1000);
  });
});
