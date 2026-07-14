import { Pattern, PatternResult } from "./pattern-interface";

export class BullishEngulfingPattern implements Pattern {
  name = "BULLISH_ENGULFING";

  detect(candles: { open: number; high: number; low: number; close: number }[]): PatternResult | null {
    if (candles.length < 2) return null;
    const prev = candles[candles.length - 2];
    const curr = candles[candles.length - 1];

    const isBullishEngulfing =
      prev.close < prev.open &&
      curr.close > curr.open &&
      curr.open < prev.close &&
      curr.close > prev.open;

    if (!isBullishEngulfing) return null;

    return {
      pattern: {
        id: crypto.randomUUID(),
        name: this.name,
        confidence: 0.75,
        strength: 0.8,
        timestamp: new Date(),
        metadata: {},
      },
      action: "consider_buy",
    };
  }
}

export class BearishEngulfingPattern implements Pattern {
  name = "BEARISH_ENGULFING";

  detect(candles: { open: number; high: number; low: number; close: number }[]): PatternResult | null {
    if (candles.length < 2) return null;
    const prev = candles[candles.length - 2];
    const curr = candles[candles.length - 1];

    const isBearishEngulfing =
      prev.close > prev.open &&
      curr.close < curr.open &&
      curr.open > prev.close &&
      curr.close < prev.open;

    if (!isBearishEngulfing) return null;

    return {
      pattern: {
        id: crypto.randomUUID(),
        name: this.name,
        confidence: 0.75,
        strength: 0.8,
        timestamp: new Date(),
        metadata: {},
      },
      action: "consider_sell",
    };
  }
}
