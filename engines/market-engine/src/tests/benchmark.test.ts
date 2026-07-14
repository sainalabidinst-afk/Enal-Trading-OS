import { describe, it, expect } from "vitest";
import { IndicatorEngine } from "../indicator-engine";
import { SMAIndicator } from "../indicators";
import { OHLCService } from "../ohlc-service";
import { TickService } from "../tick-service";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("Market Engine — Performance Benchmarks", () => {
  describe("IndicatorEngine — SMA on 1M candles", () => {
    it("SMA(20) must complete in < 500ms on 1,000,000 candles", async () => {
      const engine = new IndicatorEngine();
      engine.register(new SMAIndicator(20));

      const closes = Array.from({ length: 1_000_000 }, (_, i) => 100 + Math.sin(i * 0.001) * 10);
      const data = [[], [], [], closes, []];

      const start = performance.now();
      engine.calculateAll(data);
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(500);
    });
  });

  describe("OHLCService — Import 100K candles", () => {
    it("importOHLC must complete in < 2s for 100,000 candles", async () => {
      const service = new OHLCService(createMockEventBus());
      const candles = Array.from({ length: 100_000 }, (_, i) => ({
        time: new Date(Date.now() - (100_000 - i) * 60000),
        open: 100 + Math.random() * 10,
        high: 110 + Math.random() * 10,
        low: 90 + Math.random() * 10,
        close: 100 + Math.random() * 10,
        volume: Math.floor(Math.random() * 1_000_000),
      }));

      const start = performance.now();
      await service.importOHLC({ symbolId: "BENCH", timeframe: "1m", candles });
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(2000);
    });
  });

  describe("TickService — Import 100K ticks", () => {
    it("importTicks must complete in < 2s for 100,000 ticks", async () => {
      const service = new TickService(createMockEventBus());
      const ticks = Array.from({ length: 100_000 }, (_, i) => ({
        time: new Date(Date.now() - (100_000 - i) * 1000),
        price: 100 + Math.random() * 10,
        quantity: Math.floor(Math.random() * 1000),
        side: (["buy", "sell", "unknown"] as const)[Math.floor(Math.random() * 3)],
        exchange: "NASDAQ",
      }));

      const start = performance.now();
      await service.importTicks({ symbolId: "BENCH", ticks });
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(2000);
    });
  });

  describe("OHLCService — Query 100K candles", () => {
    it("getOHLC must return 100 candles in < 50ms from 100,000 stored", async () => {
      const service = new OHLCService(createMockEventBus());
      const candles = Array.from({ length: 100_000 }, (_, i) => ({
        time: new Date(Date.now() - (100_000 - i) * 60000),
        open: 100 + Math.random() * 10,
        high: 110 + Math.random() * 10,
        low: 90 + Math.random() * 10,
        close: 100 + Math.random() * 10,
        volume: Math.floor(Math.random() * 1_000_000),
      }));

      await service.importOHLC({ symbolId: "BENCH", timeframe: "1m", candles });

      const start = performance.now();
      await service.getOHLC({ symbolId: "BENCH", timeframe: "1m", limit: 100 });
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(50);
    });
  });
});
