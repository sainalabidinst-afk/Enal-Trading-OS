import { Symbol, CreateSymbolInput, UpdateSymbolInput, SymbolFilter, PaginatedResult } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:symbol-service" });

export class SymbolService {
  private symbols: Map<string, Symbol> = new Map();
  private tickerIndex: Map<string, string> = new Map();

  constructor(private eventBus: EventBus) {}

  async createSymbol(input: CreateSymbolInput): Promise<Symbol> {
    const existing = this.tickerIndex.get(input.ticker);
    if (existing) {
      throw new Error(`Symbol ${input.ticker} already exists`);
    }

    const now = new Date();
    const symbol: Symbol = {
      id: crypto.randomUUID(),
      ...input,
      lotSize: input.lotSize ?? 1,
      tickSize: input.tickSize ?? 0.01,
      isActive: true,
      metadata: input.metadata ?? {},
      createdAt: now,
      updatedAt: now,
    };

    this.symbols.set(symbol.id, symbol);
    this.tickerIndex.set(symbol.ticker, symbol.id);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "market-engine",
      type: "market.symbol.created",
      version: "1",
      payload: { symbol },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Symbol created", { symbolId: symbol.id, ticker: symbol.ticker });
    return symbol;
  }

  async getSymbol(symbolId: string): Promise<Symbol> {
    const symbol = this.symbols.get(symbolId);
    if (!symbol) throw new Error("Symbol not found");
    return symbol;
  }

  async getSymbolByTicker(ticker: string): Promise<Symbol> {
    const symbolId = this.tickerIndex.get(ticker);
    if (!symbolId) throw new Error("Symbol not found");
    return this.getSymbol(symbolId);
  }

  async listSymbols(filter: SymbolFilter = {}): Promise<PaginatedResult<Symbol>> {
    let results = Array.from(this.symbols.values());

    if (filter.ticker) results = results.filter((s) => s.ticker.includes(filter.ticker!));
    if (filter.exchange) results = results.filter((s) => s.exchange === filter.exchange);
    if (filter.assetClass) results = results.filter((s) => s.assetClass === filter.assetClass);
    if (filter.isActive !== undefined) results = results.filter((s) => s.isActive === filter.isActive);

    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const total = results.length;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize;
    const data = results.slice(start, start + pageSize);

    return { data, total, page, pageSize, totalPages };
  }

  async updateSymbol(symbolId: string, input: UpdateSymbolInput): Promise<Symbol> {
    const symbol = await this.getSymbol(symbolId);
    const updated: Symbol = {
      ...symbol,
      ...input,
      metadata: input.metadata ?? symbol.metadata,
      updatedAt: new Date(),
    };
    this.symbols.set(symbolId, updated);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.symbol.updated",
      version: "1",
      payload: { symbol: updated },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Symbol updated", { symbolId, ticker: symbol.ticker });
    return updated;
  }

  async deleteSymbol(symbolId: string): Promise<void> {
    const symbol = await this.getSymbol(symbolId);
    this.symbols.delete(symbolId);
    this.tickerIndex.delete(symbol.ticker);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.symbol.deleted",
      version: "1",
      payload: { symbolId, ticker: symbol.ticker },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Symbol deleted", { symbolId, ticker: symbol.ticker });
  }
}
