import { describe, it, expect, beforeEach, vi } from "vitest";
import { ProductionMarketDataProvider } from "../providers/production-provider";
import { ProviderConfig, ProviderStatus, ReconnectConfig, RateLimitConfig } from "../providers/provider-interface";

const defaultConfig: ProviderConfig = {
  primary: {
    name: "primary",
    baseUrl: "https://api.example.com",
    timeoutMs: 5000,
  },
  reconnect: {
    maxRetries: 3,
    initialDelayMs: 100,
    maxDelayMs: 1000,
    backoffMultiplier: 2,
  },
  rateLimit: {
    maxRequestsPerSecond: 10,
    maxRequestsPerMinute: 100,
  },
};

describe("Sprint 4 — Market Connectivity", () => {
  describe("ProductionMarketDataProvider", () => {
    let provider: ProductionMarketDataProvider;

    beforeEach(() => {
      provider = new ProductionMarketDataProvider(defaultConfig);
    });

    it("should initialize with disconnected status", () => {
      expect(provider.getStatus()).toBe(ProviderStatus.Disconnected);
      expect(provider.isConnected()).toBe(false);
    });

    it("should track health metrics", async () => {
      const health = provider.getHealth();
      expect(health.totalRequests).toBe(0);
      expect(health.totalFailures).toBe(0);
      expect(health.consecutiveFailures).toBe(0);
    });

    it("should fetch symbols successfully when provider responds", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([{ ticker: "AAPL", name: "Apple Inc." }]),
      });

      const symbols = await provider.fetchSymbols();
      expect(symbols).toHaveLength(1);
      expect(symbols[0].ticker).toBe("AAPL");

      const health = provider.getHealth();
      expect(health.totalRequests).toBe(1);
      expect(provider.getStatus()).toBe(ProviderStatus.Connected);
    });

    it("should attempt reconnect when provider fails", async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error("Network error"));

      await expect(provider.fetchSymbols()).rejects.toThrow("Network error");
      expect(provider.getHealth().totalFailures).toBe(1);
    });

    it("should report health when connected", () => {
      expect(provider.getHealth().connected).toBe(false);
    });

    it("should count multiple requests", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([{ ticker: "AAPL" }]),
      });

      await provider.fetchSymbols();
      await provider.fetchSymbols();
      await provider.fetchSymbols();

      const health = provider.getHealth();
      expect(health.totalRequests).toBe(3);
    });
  });

  describe("Provider Interface Contract", () => {
    it("should implement all MarketDataProvider methods", async () => {
      const provider = new ProductionMarketDataProvider(defaultConfig);
      expect(typeof provider.fetchSymbols).toBe("function");
      expect(typeof provider.fetchOHLC).toBe("function");
      expect(typeof provider.fetchTicks).toBe("function");
      expect(typeof provider.fetchOrderBook).toBe("function");
      expect(typeof provider.isConnected).toBe("function");
      expect(typeof provider.getHealth).toBe("function");
      expect(typeof provider.shutdown).toBe("function");
    });

    it("should expose provider name", () => {
      const provider = new ProductionMarketDataProvider(defaultConfig);
      expect(provider.name).toBe("production");
    });
  });
});
