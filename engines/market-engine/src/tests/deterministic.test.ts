import { describe, it, expect, beforeEach } from "vitest";
import { OHLCService } from "../ohlc-service";
import { TickService } from "../tick-service";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("OHLCService — Determinism", () => {
  let service: OHLCService;

  beforeEach(() => {
    service = new OHLCService(createMockEventBus());
  });

  const baseCandles = [
    { time: new Date("2024-01-01T00:00:00Z"), open: 100, high: 105, low: 99, close: 103, volume: 1000 },
    { time: new Date("2024-01-02T00:00:00Z"), open: 103, high: 108, low: 102, close: 107, volume: 1200 },
    { time: new Date("2024-01-03T00:00:00Z"), open: 107, high: 110, low: 106, close: 109, volume: 800 },
  ];

  it("importOHLC must produce same results for identical input", async () => {
    const first = await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });
    const second = await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });

    expect(first).toHaveLength(3);
    expect(second).toHaveLength(3);
    expect(first[0].symbolId).toBe("AAPL");
    expect(first[0].timeframe).toBe("1d");
    expect(first[0].open).toBe(100);
    expect(first[0].high).toBe(105);
    expect(first[0].low).toBe(99);
    expect(first[0].close).toBe(103);
    expect(first[0].volume).toBe(1000);
    expect(first[1].close).toBe(107);
  });

  it("getOHLC must return candles in descending time order", async () => {
    await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });
    const result = await service.getOHLC({ symbolId: "AAPL", timeframe: "1d" });

    expect(result).toHaveLength(3);
    expect(result[0].time.getTime()).toBeGreaterThan(result[1].time.getTime());
    expect(result[1].time.getTime()).toBeGreaterThan(result[2].time.getTime());
  });

  it("getLatestOHLC must always return the newest candle", async () => {
    await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });
    const latest = await service.getLatestOHLC("AAPL", "1d");

    expect(latest?.close).toBe(109);
    expect(latest?.time.getTime()).toBe(new Date("2024-01-03T00:00:00Z").getTime());
  });

  it("re-importing same candles appends deterministically", async () => {
    await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });
    await service.importOHLC({ symbolId: "AAPL", timeframe: "1d", candles: baseCandles });
    const result = await service.getOHLC({ symbolId: "AAPL", timeframe: "1d" });

    expect(result).toHaveLength(6);
  });
});

describe("TickService — Determinism", () => {
  let service: TickService;

  beforeEach(() => {
    service = new TickService(createMockEventBus());
  });

  const baseTicks = [
    { time: new Date("2024-01-01T00:00:00Z"), price: 100, quantity: 10, side: "buy" as const, exchange: "NASDAQ" },
    { time: new Date("2024-01-01T00:00:01Z"), price: 100.5, quantity: 20, side: "sell" as const, exchange: "NASDAQ" },
    { time: new Date("2024-01-01T00:00:02Z"), price: 101, quantity: 15, side: "buy" as const, exchange: "NASDAQ" },
  ];

  it("importTicks must produce same results for identical input", async () => {
    const first = await service.importTicks({ symbolId: "AAPL", ticks: baseTicks });
    const second = await service.importTicks({ symbolId: "AAPL", ticks: baseTicks });

    expect(first).toHaveLength(3);
    expect(second).toHaveLength(3);
    expect(first[0].symbolId).toBe("AAPL");
    expect(first[0].price).toBe(100);
    expect(first[0].quantity).toBe(10);
    expect(first[0].side).toBe("buy");
  });

  it("getTicks must return ticks in descending time order", async () => {
    await service.importTicks({ symbolId: "AAPL", ticks: baseTicks });
    const result = await service.getTicks({ symbolId: "AAPL" });

    expect(result).toHaveLength(3);
    expect(result[0].time.getTime()).toBeGreaterThan(result[1].time.getTime());
    expect(result[1].time.getTime()).toBeGreaterThan(result[2].time.getTime());
  });

  it("getLatestTick must always return the newest tick", async () => {
    await service.importTicks({ symbolId: "AAPL", ticks: baseTicks });
    const latest = await service.getLatestTick("AAPL");

    expect(latest?.price).toBe(101);
    expect(latest?.time.getTime()).toBe(new Date("2024-01-01T00:00:02Z").getTime());
  });
});
