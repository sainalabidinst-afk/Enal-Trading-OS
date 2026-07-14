import { createLogger } from "@enaltrading/logger";
import { SymbolService } from "./symbol-service";
import { OHLCService } from "./ohlc-service";
import { TickService } from "./tick-service";
import { OrderBookService } from "./orderbook-service";
import { IndicatorEngine } from "./indicator-engine";
import { PatternEngine } from "./pattern-engine";
import { VolatilityService } from "./volatility-service";
import { MarketStateService } from "./market-state-service";
import { MarketDataProvider, MockMarketDataProvider, ProductionMarketDataProvider, HistoricalMarketDataProvider, ProviderConfig, ProviderStatus } from "./providers";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine" });

export class MarketEngine {
  private name = "market";
  private version = "1.0.0";
  private symbolService: SymbolService;
  private ohlcService: OHLCService;
  private tickService: TickService;
  private orderBookService: OrderBookService;
  private indicatorEngine: IndicatorEngine;
  private patternEngine: PatternEngine;
  private volatilityService: VolatilityService;
  private marketStateService: MarketStateService;
  private dataProvider: MarketDataProvider;

  constructor(private eventBus: EventBus, dataProvider?: MarketDataProvider) {
    this.symbolService = new SymbolService(eventBus);
    this.ohlcService = new OHLCService(eventBus);
    this.tickService = new TickService(eventBus);
    this.orderBookService = new OrderBookService(eventBus);
    this.indicatorEngine = new IndicatorEngine();
    this.patternEngine = new PatternEngine();
    this.volatilityService = new VolatilityService(eventBus);
    this.marketStateService = new MarketStateService(eventBus);
    this.dataProvider = dataProvider || new MockMarketDataProvider();

    this.indicatorEngine.register(new (require("./indicators").SMAIndicator)(20));
    this.indicatorEngine.register(new (require("./indicators").SMAIndicator)(50));
    this.indicatorEngine.register(new (require("./indicators").EMAIndicator)(20));
    this.indicatorEngine.register(new (require("./indicators").RSIIndicator)(14));
  }

  async initialize(): Promise<void> {
    logger.info("Initializing Market Engine", { version: this.version, provider: this.dataProvider.name, providerStatus: (this.dataProvider as any).getStatus?.() || "unknown" });
  }

  async health(): Promise<{ status: string }> {
    const providerStatus = (this.dataProvider as any).getStatus?.();
    const healthy = providerStatus === ProviderStatus.Connected || providerStatus === ProviderStatus.Reconnecting;
    return { status: healthy ? "healthy" : "degraded" };
  }

  useProductionProvider(config: ProviderConfig): void {
    this.dataProvider = new ProductionMarketDataProvider(config);
    logger.info("Switched to production provider", { primary: config.primary.name, fallback: config.fallback?.name });
  }

  useHistoricalProvider(): HistoricalMarketDataProvider {
    this.dataProvider = new HistoricalMarketDataProvider();
    logger.info("Switched to historical provider");
    return this.dataProvider as HistoricalMarketDataProvider;
  }

  // Symbol Registry
  async createSymbol(input: any): Promise<any> {
    return this.symbolService.createSymbol(input);
  }

  async getSymbol(symbolId: string): Promise<any> {
    return this.symbolService.getSymbol(symbolId);
  }

  async listSymbols(filter: any = {}): Promise<any> {
    return this.symbolService.listSymbols(filter);
  }

  async updateSymbol(symbolId: string, input: any): Promise<any> {
    return this.symbolService.updateSymbol(symbolId, input);
  }

  async deleteSymbol(symbolId: string): Promise<void> {
    return this.symbolService.deleteSymbol(symbolId);
  }

  // OHLC
  async getOHLC(params: any): Promise<any> {
    return this.ohlcService.getOHLC(params);
  }

  async importOHLC(input: any): Promise<any> {
    return this.ohlcService.importOHLC(input);
  }

  async getLatestOHLC(symbolId: string, timeframe: string): Promise<any> {
    return this.ohlcService.getLatestOHLC(symbolId, timeframe);
  }

  // Tick
  async importTicks(input: any): Promise<any> {
    return this.tickService.importTicks(input);
  }

  async getTicks(params: any): Promise<any> {
    return this.tickService.getTicks(params);
  }

  async getLatestTick(symbolId: string): Promise<any> {
    return this.tickService.getLatestTick(symbolId);
  }

  // OrderBook
  async updateOrderBook(symbolId: string, bids: any[], asks: any[]): Promise<any> {
    return this.orderBookService.updateOrderBook(symbolId, bids, asks);
  }

  async getOrderBook(symbolId: string, depth?: number): Promise<any> {
    return this.orderBookService.getOrderBook(symbolId, depth);
  }

  // Indicators
  async getIndicators(symbolId: string, indicators: string[], timeframe: string): Promise<any> {
    const ohlc = await this.ohlcService.getOHLC({ symbolId, timeframe, limit: 100 });
    if (ohlc.length === 0) return {};

    const data = [
      ohlc.map((c) => c.open),
      ohlc.map((c) => c.high),
      ohlc.map((c) => c.low),
      ohlc.map((c) => c.close),
      ohlc.map((c) => c.volume),
    ];

    const results: Record<string, Record<string, number>> = {};
    for (const indicatorName of indicators) {
      try {
        results[indicatorName] = this.indicatorEngine.calculate(indicatorName, data);
      } catch (error) {
        logger.warn(`Indicator ${indicatorName} not found`);
      }
    }
    return results;
  }

  // Pattern Detection
  async detectPatterns(symbolId: string, timeframe: string): Promise<any> {
    const ohlc = await this.ohlcService.getOHLC({ symbolId, timeframe, limit: 100 });
    if (ohlc.length === 0) return [];

    const candles = ohlc.map((c) => ({
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    return this.patternEngine.detectAll(candles);
  }

  // Volatility
  async getVolatility(symbolId: string, timeframe: string): Promise<any> {
    const ohlc = await this.ohlcService.getOHLC({ symbolId, timeframe, limit: 100 });
    if (ohlc.length === 0) return null;

    const candles = ohlc.map((c) => ({
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    return this.volatilityService.calculateVolatilityMetrics(symbolId, candles, timeframe);
  }

  // Market State
  async setMarketState(symbolId: string, state: any): Promise<any> {
    return this.marketStateService.setMarketState(symbolId, state);
  }

  async getMarketState(symbolId: string): Promise<any> {
    return this.marketStateService.getMarketState(symbolId);
  }

  async isMarketOpen(symbolId: string): Promise<boolean> {
    return this.marketStateService.isMarketOpen(symbolId);
  }

  // Data Provider
  async syncSymbols(): Promise<any[]> {
    const symbols = await this.dataProvider.fetchSymbols();
    for (const symbol of symbols) {
      try {
        await this.createSymbol(symbol);
      } catch (error) {
        logger.warn(`Failed to sync symbol ${symbol.ticker}: ${(error as Error).message}`);
      }
    }
    return symbols;
  }

  async syncOHLC(symbolId: string, timeframe: string): Promise<any> {
    const candles = await this.dataProvider.fetchOHLC(symbolId, timeframe);
    return this.ohlcService.importOHLC({ symbolId, timeframe, candles });
  }

  // Events
  async publishEvent(event: any): Promise<void> {
    await this.eventBus.publish(event);
  }

  async subscribe(params: any): Promise<any> {
    throw new Error("Not implemented");
  }
}
