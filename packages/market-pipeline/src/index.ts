/**
 * Enal Trading OS — Market Pipeline
 *
 * Pipeline:
 * Raw Market Data → Tick Ingestion → Normalizer → Canonical Market Model →
 * Aggregation → Market Cache → Feature Store → Feature Computation → Validation
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus, EventEnvelope } from "@enaltrading/event-infrastructure";
import {
  Symbol,
  Tick,
  OHLC,
  OrderBook,
  Candle,
} from "@enaltrading/types";

const logger = createLogger({ name: "market-pipeline" });

// ============================================================================
// Canonical Market Model
// ============================================================================

export interface CanonicalTick {
  symbolId: string;
  time: Date;
  price: number;
  quantity: number;
  side: "buy" | "sell" | "unknown";
  exchange?: string;
  conditions?: string[];
}

export interface CanonicalOHLC {
  symbolId: string;
  timeframe: string;
  time: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CanonicalOrderBook {
  symbolId: string;
  time: Date;
  bids: Array<{ price: number; quantity: number; count: number }>;
  asks: Array<{ price: number; quantity: number; count: number }>;
  spread: number;
  midPrice: number;
}

// ============================================================================
// Tick Ingestion
// ============================================================================

export interface TickIngestionResult {
  accepted: boolean;
  reason?: string;
  canonical?: CanonicalTick;
}

export class TickIngestion {
  private readonly seen = new Set<string>();
  private readonly logger = createLogger({ name: "market-pipeline:tick-ingestion" });

  ingest(raw: unknown, source: string): TickIngestionResult {
    const tick = this.normalize(raw, source);
    if (!tick) {
      return { accepted: false, reason: "normalization_failed" };
    }

    const dedupKey = `${tick.symbolId}:${tick.time.toISOString()}:${tick.price}:${tick.quantity}`;
    if (this.seen.has(dedupKey)) {
      return { accepted: false, reason: "duplicate" };
    }

    this.seen.add(dedupKey);
    if (this.seen.size > 1_000_000) {
      const entries = Array.from(this.seen);
      this.seen.clear();
      entries.slice(-500_000).forEach((e) => this.seen.add(e));
    }

    return { accepted: true, canonical: tick };
  }

  private normalize(raw: unknown, source: string): CanonicalTick | null {
    if (!raw || typeof raw !== "object") {
      this.logger.warn("Invalid tick payload", { source, raw });
      return null;
    }

    const data = raw as Record<string, unknown>;
    const symbolId = data.symbolId || data.symbol_id;
    const time = data.time ? new Date(data.time as string) : new Date();
    const price = Number(data.price);
    const quantity = Number(data.quantity);
    const side = (data.side as CanonicalTick["side"]) || "unknown";

    if (!symbolId || !Number.isFinite(price) || !Number.isFinite(quantity)) {
      this.logger.warn("Tick missing required fields", { source, data });
      return null;
    }

    return {
      symbolId: String(symbolId),
      time,
      price,
      quantity,
      side,
      exchange: data.exchange as string | undefined,
      conditions: (data.conditions as string[]) || undefined,
    };
  }
}

// ============================================================================
// Normalizer
// ============================================================================

export interface NormalizedMarketData {
  ticks: CanonicalTick[];
  ohlc: CanonicalOHLC[];
  orderBooks: CanonicalOrderBook[];
}

export class Normalizer {
  normalize(raw: {
    ticks?: unknown[];
    ohlc?: unknown[];
    orderBooks?: unknown[];
  }): NormalizedMarketData {
    const ticks = (raw.ticks || [])
      .map((tick) => this.normalizeTick(tick))
      .filter((tick): tick is CanonicalTick => tick !== null);

    const ohlc = (raw.ohlc || [])
      .map((candle) => this.normalizeOHLC(candle))
      .filter((candle): candle is CanonicalOHLC => candle !== null);

    const orderBooks = (raw.orderBooks || [])
      .map((book) => this.normalizeOrderBook(book))
      .filter((book): book is CanonicalOrderBook => book !== null);

    return { ticks, ohlc, orderBooks };
  }

  private normalizeTick(raw: unknown): CanonicalTick | null {
    if (!raw || typeof raw !== "object") return null;

    const data = raw as Record<string, unknown>;
    const symbolId = data.symbolId || data.symbol_id;
    const time = data.time ? new Date(data.time as string) : new Date();
    const price = Number(data.price);
    const quantity = Number(data.quantity);

    if (!symbolId || !Number.isFinite(price) || !Number.isFinite(quantity)) {
      return null;
    }

    return {
      symbolId: String(symbolId),
      time,
      price,
      quantity,
      side: (data.side as CanonicalTick["side"]) || "unknown",
      exchange: data.exchange as string | undefined,
      conditions: (data.conditions as string[]) || undefined,
    };
  }

  private normalizeOHLC(raw: unknown): CanonicalOHLC | null {
    if (!raw || typeof raw !== "object") return null;

    const data = raw as Record<string, unknown>;
    const symbolId = data.symbolId || data.symbol_id;
    const time = data.time ? new Date(data.time as string) : new Date();
    const open = Number(data.open);
    const high = Number(data.high);
    const low = Number(data.low);
    const close = Number(data.close);
    const volume = Number(data.volume);

    if (!symbolId || [open, high, low, close, volume].some((v) => !Number.isFinite(v))) {
      return null;
    }

    return {
      symbolId: String(symbolId),
      timeframe: String(data.timeframe || "1m"),
      time,
      open,
      high,
      low,
      close,
      volume,
    };
  }

  private normalizeOrderBook(raw: unknown): CanonicalOrderBook | null {
    if (!raw || typeof raw !== "object") return null;

    const data = raw as Record<string, unknown>;
    const symbolId = data.symbolId || data.symbol_id;
    const bids = (data.bids as Array<{ price: number; quantity: number; count: number }>) || [];
    const asks = (data.asks as Array<{ price: number; quantity: number; count: number }>) || [];

    if (!symbolId || bids.length === 0 || asks.length === 0) {
      return null;
    }

    const bestBid = bids[0]?.price ?? 0;
    const bestAsk = asks[0]?.price ?? 0;
    const spread = bestAsk - bestBid;
    const midPrice = (bestBid + bestAsk) / 2;

    return {
      symbolId: String(symbolId),
      time: data.time ? new Date(data.time as string) : new Date(),
      bids,
      asks,
      spread,
      midPrice,
    };
  }
}

// ============================================================================
// Aggregator
// ============================================================================

export interface AggregatedBar {
  symbolId: string;
  timeframe: string;
  time: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  trades: number;
}

export class Aggregator {
  private readonly bars = new Map<string, AggregatedBar>();

  aggregate(ticks: CanonicalTick[], timeframe: string): AggregatedBar[] {
    const grouped = new Map<string, CanonicalTick[]>();

    for (const tick of ticks) {
      const bucket = this.getBucket(tick.time, timeframe);
      const key = `${tick.symbolId}:${bucket.toISOString()}`;
      const group = grouped.get(key) || [];
      group.push(tick);
      grouped.set(key, group);
    }

    const result: AggregatedBar[] = [];
    for (const [key, group] of grouped) {
      const [symbolId, bucketStr] = key.split(":");
      const bucket = new Date(bucketStr);
      const sorted = group.sort((a, b) => a.time.getTime() - b.time.getTime());

      const bar: AggregatedBar = {
        symbolId,
        timeframe,
        time: bucket,
        open: sorted[0].price,
        high: Math.max(...sorted.map((t) => t.price)),
        low: Math.min(...sorted.map((t) => t.price)),
        close: sorted[sorted.length - 1].price,
        volume: sorted.reduce((sum, t) => sum + t.quantity, 0),
        trades: sorted.length,
      };

      result.push(bar);
    }

    return result.sort((a, b) => a.time.getTime() - b.time.getTime());
  }

  private getBucket(time: Date, timeframe: string): Date {
    const date = new Date(time);

    switch (timeframe) {
      case "1m":
        date.setSeconds(0, 0);
        break;
      case "5m":
        date.setMinutes(Math.floor(date.getMinutes() / 5) * 5, 0, 0);
        break;
      case "15m":
        date.setMinutes(Math.floor(date.getMinutes() / 15) * 15, 0, 0);
        break;
      case "1h":
        date.setMinutes(0, 0, 0);
        break;
      case "1d":
        date.setHours(0, 0, 0, 0);
        break;
    }

    return date;
  }
}

// ============================================================================
// Market Cache
// ============================================================================

export interface CacheEntry<T> {
  data: T;
  cachedAt: Date;
  ttlMs: number;
}

export class MarketCache {
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly logger = createLogger({ name: "market-pipeline:cache" });

  get<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;

    const age = Date.now() - entry.cachedAt.getTime();
    if (age > entry.ttlMs) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  set<T>(key: string, data: T, ttlMs: number): void {
    this.cache.set(key, {
      data,
      cachedAt: new Date(),
      ttlMs,
    });
  }

  invalidate(pattern: string): void {
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

// ============================================================================
// Validation
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class MarketDataValidator {
  validateOHLC(ohlc: CanonicalOHLC): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (ohlc.high < ohlc.low) {
      errors.push(`High (${ohlc.high}) cannot be less than low (${ohlc.low})`);
    }
    if (ohlc.open < ohlc.low || ohlc.open > ohlc.high) {
      warnings.push(`Open price ${ohlc.open} is outside high/low range`);
    }
    if (ohlc.close < ohlc.low || ohlc.close > ohlc.high) {
      warnings.push(`Close price ${ohlc.close} is outside high/low range`);
    }
    if (ohlc.volume < 0) {
      errors.push(`Volume cannot be negative: ${ohlc.volume}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  validateTick(tick: CanonicalTick): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (tick.price <= 0) {
      errors.push(`Price must be positive: ${tick.price}`);
    }
    if (tick.quantity <= 0) {
      errors.push(`Quantity must be positive: ${tick.quantity}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

// ============================================================================
// Market Pipeline
// ============================================================================

export interface MarketPipelineContext {
  eventBus: EventBus;
  cache: MarketCache;
}

export class MarketPipeline {
  private readonly logger = createLogger({ name: "market-pipeline:pipeline" });
  private readonly ingestion = new TickIngestion();
  private readonly normalizer = new Normalizer();
  private readonly aggregator = new Aggregator();
  private readonly cache: MarketCache;
  private readonly validator = new MarketDataValidator();
  private readonly eventBus: EventBus;

  constructor(context: MarketPipelineContext) {
    this.cache = context.cache;
    this.eventBus = context.eventBus;
  }

  async process(raw: {
    ticks?: unknown[];
    ohlc?: unknown[];
    orderBooks?: unknown[];
    symbolId: string;
  }): Promise<{
    ticks: CanonicalTick[];
    bars: AggregatedBar[];
    ohlc: CanonicalOHLC[];
    orderBooks: CanonicalOrderBook[];
  }> {
    this.logger.info("Processing market data", { symbolId: raw.symbolId });

    const normalized = this.normalizer.normalize(raw);

    const validTicks: CanonicalTick[] = [];
    for (const tick of normalized.ticks) {
      const result = this.ingestion.ingest(tick, "internal");
      if (result.accepted && result.canonical) {
        validTicks.push(result.canonical);
      }
    }

    const bars = this.aggregator.aggregate(validTicks, "1m");

    for (const bar of bars) {
      this.cache.set(`bar:${bar.symbolId}:${bar.timeframe}:${bar.time.toISOString()}`, bar, 60_000);
    }

    const validOHLC: CanonicalOHLC[] = [];
    for (const candle of normalized.ohlc) {
      const validation = this.validator.validateOHLC(candle);
      if (validation.valid) {
        validOHLC.push(candle);
      } else {
        this.logger.warn("Invalid OHLC data", { errors: validation.errors, candle });
      }
    }

    await this.eventBus.publish(
      "market.data.processed",
      "market-pipeline",
      {
        symbolId: raw.symbolId,
        tickCount: validTicks.length,
        barCount: bars.length,
        ohlcCount: validOHLC.length,
        orderBookCount: normalized.orderBooks.length,
      },
      { priority: "normal" }
    );

    return {
      ticks: validTicks,
      bars,
      ohlc: validOHLC,
      orderBooks: normalized.orderBooks,
    };
  }

  getCache(): MarketCache {
    return this.cache;
  }
}
