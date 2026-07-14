import { OHLC, Candle, OHLCImportInput, OHLCQuery } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:ohlc-service" });

export class OHLCService {
  private ohlcData: Map<string, OHLC[]> = new Map();
  private idIndex: Map<string, OHLC> = new Map();

  constructor(private eventBus: EventBus) {}

  private getKey(symbolId: string, timeframe: string): string {
    return `${symbolId}:${timeframe}`;
  }

  private rebuildIdIndex(): void {
    this.idIndex.clear();
    for (const candles of this.ohlcData.values()) {
      for (const candle of candles) {
        this.idIndex.set(candle.id, candle);
      }
    }
  }

  async importOHLC(input: OHLCImportInput): Promise<OHLC[]> {
    const key = this.getKey(input.symbolId, input.timeframe);
    const existing = this.ohlcData.get(key) || [];

    const newCandles: OHLC[] = input.candles.map((candle: any) => ({
      id: crypto.randomUUID(),
      symbolId: input.symbolId,
      timeframe: input.timeframe,
      time: new Date(candle.time),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      metadata: {},
      createdAt: new Date(),
    }));

    const merged = [...existing, ...newCandles].sort(
      (a, b) => a.time.getTime() - b.time.getTime()
    );

    this.ohlcData.set(key, merged);

    for (const candle of newCandles) {
      this.idIndex.set(candle.id, candle);
    }

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.ohlc.updated",
      version: "1",
      payload: { symbolId: input.symbolId, timeframe: input.timeframe, count: newCandles.length },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("OHLC imported", { symbolId: input.symbolId, timeframe: input.timeframe, count: newCandles.length });
    return newCandles;
  }

  async getOHLC(query: OHLCQuery): Promise<Candle[]> {
    const key = this.getKey(query.symbolId, query.timeframe);
    let candles = this.ohlcData.get(key) || [];

    if (query.from) candles = candles.filter((c) => c.time >= new Date(query.from!));
    if (query.to) candles = candles.filter((c) => c.time <= new Date(query.to!));

    const limit = query.limit ?? 100;
    const sorted = candles.sort((a, b) => b.time.getTime() - a.time.getTime());
    const limited = sorted.slice(0, limit);

    return limited.map((c) => ({
      time: c.time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));
  }

  async getLatestOHLC(symbolId: string, timeframe: string): Promise<Candle | null> {
    const key = this.getKey(symbolId, timeframe);
    const candles = this.ohlcData.get(key) || [];
    if (candles.length === 0) return null;

    const latest = candles.reduce((a, b) => (a.time > b.time ? a : b));
    return {
      time: latest.time,
      open: latest.open,
      high: latest.high,
      low: latest.low,
      close: latest.close,
      volume: latest.volume,
    };
  }

  async getOHLCById(id: string): Promise<OHLC | null> {
    return this.idIndex.get(id) || null;
  }
}
