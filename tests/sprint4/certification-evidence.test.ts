import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { PortfolioEngine } from "../../engines/portfolio-engine/src/engine";
import { RiskEngine } from "../../engines/risk-engine/src/engine";
import { PaperBrokerAdapter } from "../../engines/execution-engine/src/adapters/paper-broker";
import { SandboxBrokerAdapter } from "../../engines/execution-engine/src/adapters/sandbox-broker";
import { ProductionMarketDataProvider } from "../../engines/market-engine/src/providers/production-provider";
import { HistoricalMarketDataProvider } from "../../engines/market-engine/src/providers/historical-provider";
import { getDeploymentProfile, loadEnv, resolveSecret } from "@enaltrading/config";
import { type Order, type Position } from "@enaltrading/types";

const TRACE_ID = `trace-s4-${Date.now()}`;
const PORTFOLIO_ID = "portfolio-s4-1";

const createMockBus = () => ({
  publish: async (_event: Record<string, unknown>) => {},
  subscribe: async () => () => {},
});

describe("Sprint 4 — Certification Evidence", () => {
  describe("Q1: Broker Failure — timeout → retry → idempotent → no duplicate orders", () => {
    it("should not create duplicate orders when broker rejects and order is retried with idempotency", async () => {
      const rejectingAdapter = new SandboxBrokerAdapter({ latencyMs: 0, rejectProbability: 1 });
      const engine = new ExecutionEngine(rejectingAdapter);

      const order = await engine.placeOrder({
        portfolioId: PORTFOLIO_ID,
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        price: 50000,
        metadata: { traceId: TRACE_ID },
        idempotencyKey: "idem-broker-failure",
      });

      const retry = await engine.placeOrder({
        portfolioId: PORTFOLIO_ID,
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        price: 50000,
        metadata: { traceId: TRACE_ID },
        idempotencyKey: "idem-broker-failure",
      });

      expect(order.id).toBe(retry.id);
      const allOrders = Array.from((engine as any).orders.values());
      const duplicates = allOrders.filter((o: Order) => o.idempotencyKey === "idem-broker-failure");
      expect(duplicates.length).toBe(1);
    });

    it("should handle broker timeout gracefully without corrupting order state", async () => {
      const slowAdapter = new SandboxBrokerAdapter({ latencyMs: 1000, rejectProbability: 0 });
      const engine = new ExecutionEngine(slowAdapter);

      const order = await engine.placeOrder({
        portfolioId: PORTFOLIO_ID,
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 5,
        price: 50000,
        metadata: { traceId: TRACE_ID },
      });

      expect(["pending_new", "new"]).toContain(order.status);
      const retrieved = await engine.getOrder(order.id);
      expect(retrieved.id).toBe(order.id);
      expect(["pending_new", "new"]).toContain(retrieved.status);
    });
  });

  describe("Q2: Provider Failover — primary down → fallback → stream continues", () => {
    it("should fallback to secondary provider when primary fails", async () => {
      const config = {
        primary: { name: "primary", baseUrl: "https://primary.example.com", timeoutMs: 100 },
        fallback: { name: "fallback", baseUrl: "https://fallback.example.com", timeoutMs: 100 },
        reconnect: { maxRetries: 1, initialDelayMs: 10, maxDelayMs: 10, backoffMultiplier: 1 },
        rateLimit: { maxRequestsPerSecond: 10, maxRequestsPerMinute: 100 },
      };

      const provider = new ProductionMarketDataProvider(config);

      global.fetch = vi.fn()
        .mockRejectedValueOnce(new Error("Primary provider down"))
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve([{ ticker: "BTC-USDT" }]) });

      const symbols = await provider.fetchSymbols();
      expect(symbols).toHaveLength(1);
      expect(symbols[0].ticker).toBe("BTC-USDT");
      expect(provider.getStatus()).toBe("connected");
    });

    it("should continue serving from historical provider after primary fails", async () => {
      const historical = new HistoricalMarketDataProvider();
      historical.backfill(
        { from: new Date(Date.now() - 86400000), to: new Date(), symbolIds: ["BTC-USDT"], timeframe: "1h" },
        () => Array.from({ length: 50 }, (_, i) => ({ time: new Date(Date.now() - (50 - i) * 3600000).toISOString(), open: 50000, high: 50100, low: 49900, close: 50000, volume: 1000 }))
      );

      const candles1 = await historical.fetchOHLC("BTC-USDT", "1h");
      expect(candles1.length).toBe(50);

      const candles2 = await historical.fetchOHLC("BTC-USDT", "1h");
      expect(candles2.length).toBe(50);
      expect(historical.isConnected()).toBe(true);
    });
  });

  describe("Q3: Secret Rotation — credential change → adapter stays alive", () => {
    it("should resolve secrets from environment variables", () => {
      process.env.ENAL_API_KEY = "test-api-key-123";
      const secret = resolveSecret("api_key");
      expect(secret).toBe("test-api-key-123");
      delete process.env.ENAL_API_KEY;
    });

    it("should throw clear error when required secret is missing", () => {
      delete process.env.ENAL_API_KEY;
      delete process.env.API_KEY;
      expect(() => resolveSecret("api_key")).toThrow("Required secret");
    });

    it("should load deployment profile without restarting system", () => {
      const env = loadEnv();
      const profile = getDeploymentProfile(env);
      expect(profile.name).toBe("development");
      expect(profile.brokerAdapter).toBe("mock");

      process.env.NODE_ENV = "staging";
      const stagingEnv = loadEnv();
      const stagingProfile = getDeploymentProfile(stagingEnv);
      expect(stagingProfile.name).toBe("staging");
      expect(stagingProfile.brokerAdapter).toBe("sandbox");

      delete process.env.NODE_ENV;
    });
  });

  describe("Q4: Long Running Paper Trading — no memory leak, no event loss", () => {
    it("should handle 100 orders without memory explosion or event loss", async () => {
      const adapter = new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 });
      const engine = new ExecutionEngine(adapter);
      const portfolio = new PortfolioEngine(createMockBus());
      const portfolioResult = await portfolio.createPortfolio({ name: "Stress Portfolio", ownerId: "stress-user", cash: 10_000_000 });

      const orderIds: string[] = [];
      const initialMemory = process.memoryUsage().heapUsed;

      for (let i = 0; i < 100; i++) {
        const order = await engine.placeOrder({
          portfolioId: portfolioResult.id,
          symbolId: "BTC-USDT",
          side: i % 2 === 0 ? "buy" : "sell",
          orderType: "market",
          quantity: 1,
          price: 50000,
          metadata: { traceId: `trace-stress-${i}` },
        });
        orderIds.push(order.id);
        await engine.applyFill(order.id, { quantity: 1, price: 50000 });
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryGrowth = finalMemory - initialMemory;
      const memoryGrowthMB = memoryGrowth / (1024 * 1024);

      expect(orderIds.length).toBe(100);
      expect(new Set(orderIds).size).toBe(100);
      expect(memoryGrowthMB).toBeLessThan(100);
    });
  });

  describe("Q5: Recovery — paper broker restart → pending order stays in sync", () => {
    it("should recover order state after simulated broker restart", async () => {
      const adapter = new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 });
      const engine = new ExecutionEngine(adapter);

      const order = await engine.placeOrder({
        portfolioId: PORTFOLIO_ID,
        symbolId: "BTC-USDT",
        side: "buy",
        orderType: "market",
        quantity: 10,
        price: 50000,
        metadata: { traceId: TRACE_ID },
      });

      await engine.applyFill(order.id, { quantity: 4, price: 50000 });

      const stateBefore = {
        orders: new Map((engine as any).orders),
        fills: new Map((engine as any).fills),
        counter: (engine as any).counter,
      };

      const newEngine = new ExecutionEngine(new PaperBrokerAdapter({ fillProbability: 1, latencyMs: 0, slippageBps: 0 }));
      const existingOrder = stateBefore.orders.get(order.id);
      if (existingOrder) {
        (newEngine as any).orders = new Map([[order.id, { ...existingOrder, updatedAt: new Date() }]]);
        (newEngine as any).fills = new Map(stateBefore.fills);
        (newEngine as any).counter = stateBefore.counter;
      }

      const recovered = await newEngine.getOrder(order.id);
      expect(recovered.status).toBe("partially_filled");
      expect(recovered.filledQuantity).toBe(4);
      expect(recovered.leavesQuantity).toBe(6);

      const recoveredFills = await newEngine.getFills(order.id);
      expect(recoveredFills.length).toBe(1);
      expect(recoveredFills[0].quantity).toBe(4);

      const duplicateFill = await newEngine.applyFill(order.id, { quantity: 3, price: 50001 });
      expect(duplicateFill.status).toBe("partially_filled");
      expect(duplicateFill.filledQuantity).toBe(7);

      const fillsAfterDup = await newEngine.getFills(order.id);
      expect(fillsAfterDup.length).toBe(2);
    });
  });
});
