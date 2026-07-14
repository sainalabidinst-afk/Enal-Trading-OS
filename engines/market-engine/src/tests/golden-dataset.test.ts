import { describe, it, expect, beforeEach, vi } from "vitest";
import { IndicatorEngine } from "../indicator-engine";
import { SMAIndicator } from "../indicators";
import { EMAIndicator } from "../indicators";
import { RSIIndicator } from "../indicators";

describe("IndicatorEngine — Golden Dataset", () => {
  let engine: IndicatorEngine;

  beforeEach(() => {
    engine = new IndicatorEngine();
    engine.register(new SMAIndicator(3));
    engine.register(new EMAIndicator(3));
    engine.register(new RSIIndicator(2));
  });

  const goldenOHLC = {
    open: [10, 20, 30, 40, 50],
    high: [15, 25, 35, 45, 55],
    low: [5, 15, 25, 35, 45],
    close: [12, 22, 32, 42, 52],
    volume: [100, 200, 300, 400, 500],
  };

  const data = [
    goldenOHLC.open,
    goldenOHLC.high,
    goldenOHLC.low,
    goldenOHLC.close,
    goldenOHLC.volume,
  ];

  it("SMA(3) on closes must equal hand-calculated value", () => {
    const result = engine.calculate("SMA", data);
    expect(result["SMA_3"]).toBeCloseTo(42, 10);
  });

  it("EMA(3) on closes must equal hand-calculated value", () => {
    const result = engine.calculate("EMA", data);
    expect(result["EMA_3"]).toBeCloseTo(42.625, 10);
  });

  it("RSI(2) on closes must equal hand-calculated value", () => {
    const result = engine.calculate("RSI", data);
    expect(result.RSI).toBeCloseTo(100, 1);
  });

  it("RSI must return 100 when all changes are gains", () => {
    const allGains = {
      open: [10, 20, 30, 40, 50],
      high: [15, 25, 35, 45, 55],
      low: [5, 15, 25, 35, 45],
      close: [12, 22, 32, 42, 52],
      volume: [100, 200, 300, 400, 500],
    };
    const allGainsData = [
      allGains.open,
      allGains.high,
      allGains.low,
      allGains.close,
      allGains.volume,
    ];
    const result = engine.calculate("RSI", allGainsData);
    expect(result.RSI).toBe(100);
  });

  it("RSI on mixed gains/losses must return correct value", () => {
    const mixed = {
      open: [10, 20, 30, 40, 50],
      high: [15, 25, 35, 45, 55],
      low: [5, 15, 25, 35, 45],
      close: [10, 20, 15, 25, 20],
      volume: [100, 200, 300, 400, 500],
    };
    const mixedData = [
      mixed.open,
      mixed.high,
      mixed.low,
      mixed.close,
      mixed.volume,
    ];
    const result = engine.calculate("RSI", mixedData);
    expect(result.RSI).toBeCloseTo(66.67, 1);
  });

  it("SMA must never use volumes", () => {
    const volumeOnlyData = [goldenOHLC.volume];
    expect(() => engine.calculate("SMA", volumeOnlyData as any)).toThrow();
  });

  it("engine must produce identical results on identical input", () => {
    const first = engine.calculateAll(data);
    const second = engine.calculateAll(data);
    expect(first).toEqual(second);
  });
});

describe("IndicatorEngine — Determinism", () => {
  it("same input produces same output across 100 runs", () => {
    const engine = new IndicatorEngine();
    engine.register(new SMAIndicator(5));
    engine.register(new RSIIndicator(14));

    const closes = Array.from({ length: 50 }, (_, i) => 100 + Math.sin(i) * 10);
    const data = [[], [], [], closes, []];

    const results: Record<string, Record<string, number>>[] = [];
    for (let i = 0; i < 100; i++) {
      results.push(engine.calculateAll(data));
    }

    expect(results.every((r) => JSON.stringify(r) === JSON.stringify(results[0]))).toBe(true);
  });
});
