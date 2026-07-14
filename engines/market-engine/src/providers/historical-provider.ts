import { MarketDataProvider } from "./provider-interface";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "market-engine:historical-provider" });

export interface HistoricalDataRange {
  from: Date;
  to: Date;
  symbolIds: string[];
  timeframe: string;
}

export interface BackfillResult {
  symbolId: string;
  timeframe: string;
  candlesImported: number;
  ticksImported: number;
  durationMs: number;
}

export class HistoricalMarketDataProvider implements MarketDataProvider {
  name = "historical";
  private dataStore: Map<string, any[]> = new Map();
  private initialized = false;

  async initialize(range: HistoricalDataRange): Promise<void> {
    logger.info("Initializing historical data provider", {
      symbolCount: range.symbolIds.length,
      timeframe: range.timeframe,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    });
    this.initialized = true;
  }

  async fetchSymbols(): Promise<any[]> {
    const symbols: any[] = [];
    for (const [key] of this.dataStore) {
      const [symbolId] = key.split(":");
      symbols.push({ ticker: symbolId, name: symbolId, exchange: "HISTORICAL", assetClass: "equity", currency: "USD" });
    }
    return symbols;
  }

  async fetchOHLC(symbolId: string, timeframe: string, from?: Date, to?: Date): Promise<any[]> {
    const key = this.getKey(symbolId, timeframe);
    let candles = this.dataStore.get(key) || [];

    if (from) candles = candles.filter((c) => new Date(c.time) >= from);
    if (to) candles = candles.filter((c) => new Date(c.time) <= to);

    return candles.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }

  async fetchTicks(symbolId: string, from?: Date, to?: Date): Promise<any[]> {
    const key = `ticks:${symbolId}`;
    let ticks = this.dataStore.get(key) || [];

    if (from) ticks = ticks.filter((t) => new Date(t.time) >= from);
    if (to) ticks = ticks.filter((t) => new Date(t.time) <= to);

    return ticks.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }

  async fetchOrderBook(symbolId: string): Promise<any> {
    return {
      bids: [],
      asks: [],
      source: "historical",
      note: "Order book not available in historical provider",
    };
  }

  isConnected(): boolean {
    return this.initialized;
  }

  getStore(): Map<string, any[]> {
    return this.dataStore;
  }

  backfill(range: HistoricalDataRange, dataGenerator: (symbolId: string, timeframe: string) => any[]): BackfillResult[] {
    this.initialized = true;
    const results: BackfillResult[] = [];

    for (const symbolId of range.symbolIds) {
      const key = this.getKey(symbolId, range.timeframe);
      const startTime = Date.now();
      const candles = dataGenerator(symbolId, range.timeframe);
      const existing = this.dataStore.get(key) || [];
      const merged = [
        ...existing,
        ...candles.map((c) => ({
          ...c,
          time: new Date(c.time).toISOString(),
        })),
      ];
      const uniqueMap = new Map(merged.map((c) => [c.time, c]));
      this.dataStore.set(key, Array.from(uniqueMap.values()).sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()));
      results.push({
        symbolId,
        timeframe: range.timeframe,
        candlesImported: candles.length,
        ticksImported: 0,
        durationMs: Date.now() - startTime,
      });
    }

    logger.info("Backfill complete", {
      symbols: results.map((r) => r.symbolId),
      totalCandles: results.reduce((sum, r) => sum + r.candlesImported, 0),
    });
    return results;
  }

  clear(): void {
    this.dataStore.clear();
  }

  private getKey(symbolId: string, timeframe: string): string {
    return `${symbolId}:${timeframe}`;
  }
}
