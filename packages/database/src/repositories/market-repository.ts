import { Database } from "../index";
import { symbols, candles, ticks, NewSymbol, NewCandle, NewTick } from "../schemas/market";
import { eq, desc, and } from "drizzle-orm";

export class MarketRepository {
  constructor(private db: Database) {}

  async createSymbol(symbol: NewSymbol): Promise<any> {
    const [result] = await (this.db as any).insert(symbols).values(symbol).returning();
    return result;
  }

  async getSymbol(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(symbols).where(eq(symbols.id, id)).limit(1);
    return result;
  }

  async listSymbols(exchange?: string, assetClass?: string): Promise<any[]> {
    let query = (this.db as any).select().from(symbols);
    if (exchange) query = query.where(eq(symbols.exchange, exchange));
    if (assetClass) query = query.where(eq(symbols.assetClass, assetClass as any));
    return query.orderBy(symbols.name);
  }

  async createCandle(candle: NewCandle): Promise<any> {
    const [result] = await (this.db as any).insert(candles).values(candle).returning();
    return result;
  }

  async getCandles(symbolId: string, timeframe: string, limit = 1000): Promise<any[]> {
    return (this.db as any).select().from(candles).where(and(eq(candles.symbolId, symbolId), eq(candles.timeframe, timeframe as any))).orderBy(desc(candles.time)).limit(limit);
  }

  async createTick(tick: NewTick): Promise<any> {
    const [result] = await (this.db as any).insert(ticks).values(tick).returning();
    return result;
  }

  async getTicks(symbolId: string, limit = 1000): Promise<any[]> {
    return (this.db as any).select().from(ticks).where(eq(ticks.symbolId, symbolId)).orderBy(desc(ticks.time)).limit(limit);
  }
}
