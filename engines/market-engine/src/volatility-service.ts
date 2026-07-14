import { VolatilityMetrics } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:volatility-service" });

export class VolatilityService {
  constructor(private eventBus: EventBus) {}

  calculateATR(candles: { high: number; low: number; close: number }[], period: number = 14): number {
    if (candles.length < period + 1) return 0;

    let sum = 0;
    for (let i = candles.length - period; i < candles.length; i++) {
      const high = candles[i].high;
      const low = candles[i].low;
      const prevClose = candles[i - 1].close;
      const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
      sum += tr;
    }
    return sum / period;
  }

  calculateStdDev(candles: { close: number }[], period: number = 20): number {
    if (candles.length < period) return 0;
    const closes = candles.slice(-period).map((c) => c.close);
    const mean = closes.reduce((a, b) => a + b, 0) / period;
    const variance = closes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    return Math.sqrt(variance);
  }

  calculateRealizedVolatility(candles: { close: number }[], period: number = 20): number {
    if (candles.length < period + 1) return 0;
    const returns: number[] = [];
    for (let i = candles.length - period; i < candles.length; i++) {
      const ret = Math.log(candles[i].close / candles[i - 1].close);
      returns.push(ret);
    }
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
    return Math.sqrt(variance) * Math.sqrt(252);
  }

  async calculateVolatilityMetrics(
    symbolId: string,
    candles: { open: number; high: number; low: number; close: number }[],
    timeframe: string
  ): Promise<VolatilityMetrics> {
    const atr14 = this.calculateATR(candles, 14);
    const stdDev20 = this.calculateStdDev(candles, 20);
    const realizedVolatility = this.calculateRealizedVolatility(candles, 20);

    const sma20 = candles.slice(-20).reduce((a, c) => a + c.close, 0) / 20;
    const bollingerUpper = sma20 + 2 * stdDev20;
    const bollingerLower = sma20 - 2 * stdDev20;

    const metrics: VolatilityMetrics = {
      id: crypto.randomUUID(),
      symbolId,
      timeframe,
      time: new Date(),
      atr14,
      stdDev20,
      realizedVolatility,
      bollingerUpper,
      bollingerMiddle: sma20,
      bollingerLower,
      metadata: {},
    };

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.volatility.updated",
      version: "1",
      payload: { symbolId, timeframe, metrics },
      metadata: { traceId: crypto.randomUUID() },
    });

    return metrics;
  }
}
