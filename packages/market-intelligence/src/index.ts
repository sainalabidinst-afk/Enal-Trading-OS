/**
 * Enal Trading OS — Market Intelligence
 *
 * Transforms raw market data into actionable intelligence:
 * - Market State
 * - Market Regime
 * - Market Narrative
 * - Liquidity Zones
 * - Trend Analysis
 * - Volatility Regime
 * - Session Analysis
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";
import { CanonicalTick, CanonicalOHLC, AggregatedBar } from "@enaltrading/market-pipeline";
import { FeatureStore, FeatureValue } from "@enaltrading/feature-store";

const logger = createLogger({ name: "market-intelligence" });

// ============================================================================
// Market State
// ============================================================================

export type MarketStateValue =
  | "PRE_MARKET"
  | "OPEN"
  | "HALT"
  | "AUCTION"
  | "CLOSED"
  | "HOLIDAY"
  | "AFTER_HOURS";

export interface MarketState {
  symbolId: string;
  state: MarketStateValue;
  timestamp: Date;
  session?: string;
  nextSession?: string;
  timeToClose?: number; // minutes
  timeToOpen?: number; // minutes
}

// ============================================================================
// Market Regime
// ============================================================================

export type MarketRegime =
  | "trending_bull"
  | "trending_bear"
  | "ranging"
  | "volatile"
  | "consolidating"
  | "breakout"
  | "reversal"
  | "uncertain";

export interface MarketRegimeAnalysis {
  symbolId: string;
  timeframe: string;
  regime: MarketRegime;
  confidence: number;
  adx?: number;
  atr?: number;
  volatilityPercentile?: number;
  trendStrength?: number;
  timestamp: Date;
}

// ============================================================================
// Market Narrative
// ============================================================================

export interface MarketNarrative {
  symbolId: string;
  timeframe: string;
  narrative: string;
  keyPoints: string[];
  sentiment: "bullish" | "bearish" | "neutral" | "mixed";
  confidence: number;
  supportingEvidence: string[];
  timestamp: Date;
}

// ============================================================================
// Liquidity Zones
// ============================================================================

export interface LiquidityZone {
  symbolId: string;
  timeframe: string;
  type: "support" | "resistance" | "liquidity_pool" | "fair_value_gap";
  price: number;
  strength: number;
  touched: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// Trend Analysis
// ============================================================================

export type TrendDirection = "bullish" | "bearish" | "sideways" | "transitioning";

export interface TrendAnalysis {
  symbolId: string;
  timeframe: string;
  direction: TrendDirection;
  strength: number;
  startTime: Date;
  duration: number; // bars
  higherHighs: boolean;
  higherLows: boolean;
  lowerHighs: boolean;
  lowerLows: boolean;
  timestamp: Date;
}

// ============================================================================
// Session Analysis
// ============================================================================

export interface SessionInfo {
  name: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: string;
  liquidity: "low" | "medium" | "high";
}

export interface SessionAnalysis {
  symbolId: string;
  currentSession: SessionInfo;
  nextSession?: SessionInfo;
  sessionProgress: number; // 0-100%
  typicalRange: { low: number; high: number };
  timestamp: Date;
}

// ============================================================================
// Intelligence Context
// ============================================================================

export interface MarketIntelligenceContext {
  symbolId: string;
  timeframe: string;
  marketState: MarketState;
  regime: MarketRegimeAnalysis;
  narrative: MarketNarrative;
  liquidityZones: LiquidityZone[];
  trend: TrendAnalysis;
  session: SessionAnalysis;
  confidence: number;
  timestamp: Date;
}

// ============================================================================
// Market Intelligence Engine
// ============================================================================

export class MarketIntelligenceEngine {
  private readonly logger = createLogger({ name: "market-intelligence:engine" });
  private readonly eventBus: EventBus;
  private readonly featureStore: FeatureStore;
  private readonly stateCache = new Map<string, MarketState>();
  private readonly regimeCache = new Map<string, MarketRegimeAnalysis>();
  private readonly liquidityCache = new Map<string, LiquidityZone[]>();

  constructor(eventBus: EventBus, featureStore: FeatureStore) {
    this.eventBus = eventBus;
    this.featureStore = featureStore;
  }

  async analyze(
    symbolId: string,
    timeframe: string,
    bars: AggregatedBar[],
    ticks: CanonicalTick[]
  ): Promise<MarketIntelligenceContext> {
    this.logger.info("Analyzing market intelligence", { symbolId, timeframe, barCount: bars.length });

    const ohlc: CanonicalOHLC[] = bars.map((b) => ({
      symbolId: b.symbolId,
      timeframe: b.timeframe,
      time: b.time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));

    const vwapFeature = this.featureStore.get("F-025", symbolId);
    const vwapValue = vwapFeature?.value as number | undefined || 0;

    const sma20Feature = this.featureStore.compute("F-SMA-20", symbolId, { ohlc });
    const sma20 = sma20Feature ? (sma20Feature.value as number) : 0;

    const marketState = await this.determineMarketState(symbolId, bars);
    const regime = await this.analyzeRegime(symbolId, timeframe, bars, sma20, vwapValue);
    const narrative = await this.generateNarrative(symbolId, timeframe, bars, regime);
    const liquidityZones = await this.identifyLiquidityZones(symbolId, timeframe, bars);
    const trend = await this.analyzeTrend(symbolId, timeframe, bars);
    const session = await this.analyzeSession(symbolId, bars);

    const context: MarketIntelligenceContext = {
      symbolId,
      timeframe,
      marketState,
      regime,
      narrative,
      liquidityZones,
      trend,
      session,
      confidence: regime.confidence,
      timestamp: new Date(),
    };

    await this.eventBus.publish(
      "market.intelligence.analyzed",
      "market-intelligence",
      context,
      { priority: "high" }
    );

    return context;
  }

  private async determineMarketState(symbolId: string, bars: AggregatedBar[]): Promise<MarketState> {
    const now = new Date();
    const hour = now.getUTCHours();

    let state: MarketStateValue = "CLOSED";
    if (hour >= 14 && hour < 21) state = "OPEN"; // Simplified market hours
    else if (hour >= 13 && hour < 14) state = "PRE_MARKET";
    else if (hour >= 21 && hour < 22) state = "AFTER_HOURS";

    return {
      symbolId,
      state,
      timestamp: now,
      session: `session-${hour}`,
    };
  }

  private async analyzeRegime(symbolId: string, timeframe: string, bars: AggregatedBar[], sma20 = 0, vwap = 0): Promise<MarketRegimeAnalysis> {
    if (bars.length < 20) {
      return {
        symbolId,
        timeframe,
        regime: "uncertain",
        confidence: 0.3,
        timestamp: new Date(),
      };
    }

    const closes = bars.map((b) => b.close);
    const returns = [];
    for (let i = 1; i < closes.length; i++) {
      returns.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }

    const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const volatility = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length);

    let regime: MarketRegime = "ranging";
    let confidence = 0.5;

    if (volatility > 0.02) {
      regime = "volatile";
      confidence = 0.7;
    } else if (avgReturn > 0.001) {
      regime = "trending_bull";
      confidence = 0.75;
    } else if (avgReturn < -0.001) {
      regime = "trending_bear";
      confidence = 0.75;
    }

    return {
      symbolId,
      timeframe,
      regime,
      confidence,
      volatilityPercentile: volatility * 100,
      timestamp: new Date(),
    };
  }

  private async generateNarrative(
    symbolId: string,
    timeframe: string,
    bars: AggregatedBar[],
    regime: MarketRegimeAnalysis
  ): Promise<MarketNarrative> {
    const keyPoints: string[] = [];
    const supportingEvidence: string[] = [];

    if (bars.length > 0) {
      const latest = bars[bars.length - 1];
      const previous = bars[bars.length - 2] || latest;
      const change = ((latest.close - previous.close) / previous.close) * 100;

      keyPoints.push(`Price ${change >= 0 ? "increased" : "decreased"} by ${Math.abs(change).toFixed(2)}%`);
      supportingEvidence.push(`Latest close: ${latest.close}`);
      supportingEvidence.push(`Volume: ${latest.volume}`);
    }

    keyPoints.push(`Market regime: ${regime.regime.replace(/_/g, " ")}`);
    supportingEvidence.push(`Confidence: ${(regime.confidence * 100).toFixed(1)}%`);

    const sentiment = regime.regime.includes("bull") ? "bullish" : regime.regime.includes("bear") ? "bearish" : "neutral";

    return {
      symbolId,
      timeframe,
      narrative: `Market is currently in ${regime.regime.replace(/_/g, " ")} regime with ${(regime.confidence * 100).toFixed(0)}% confidence.`,
      keyPoints,
      sentiment,
      confidence: regime.confidence,
      supportingEvidence,
      timestamp: new Date(),
    };
  }

  private async identifyLiquidityZones(symbolId: string, timeframe: string, bars: AggregatedBar[]): Promise<LiquidityZone[]> {
    if (bars.length < 10) return [];

    const zones: LiquidityZone[] = [];
    const highs = bars.map((b) => b.high);
    const lows = bars.map((b) => b.low);

    const recentHigh = Math.max(...highs.slice(-20));
    const recentLow = Math.min(...lows.slice(-20));

    zones.push({
      symbolId,
      timeframe,
      type: "resistance",
      price: recentHigh,
      strength: 0.7,
      touched: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    zones.push({
      symbolId,
      timeframe,
      type: "support",
      price: recentLow,
      strength: 0.7,
      touched: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return zones;
  }

  private async analyzeTrend(symbolId: string, timeframe: string, bars: AggregatedBar[]): Promise<TrendAnalysis> {
    if (bars.length < 10) {
      return {
        symbolId,
        timeframe,
        direction: "sideways",
        strength: 0.3,
        startTime: new Date(),
        duration: 0,
        higherHighs: false,
        higherLows: false,
        lowerHighs: false,
        lowerLows: false,
        timestamp: new Date(),
      };
    }

    const recent = bars.slice(-10);
    const highs = recent.map((b) => b.high);
    const lows = recent.map((b) => b.low);

    const higherHighs = highs.every((h, i) => i === 0 || h >= highs[i - 1]);
    const higherLows = lows.every((l, i) => i === 0 || l >= lows[i - 1]);
    const lowerHighs = highs.every((h, i) => i === 0 || h <= highs[i - 1]);
    const lowerLows = lows.every((l, i) => i === 0 || l <= lows[i - 1]);

    let direction: TrendDirection = "sideways";
    if (higherHighs && higherLows) direction = "bullish";
    else if (lowerHighs && lowerLows) direction = "bearish";

    const strength = higherHighs && higherLows ? 0.8 : lowerHighs && lowerLows ? 0.8 : 0.3;

    return {
      symbolId,
      timeframe,
      direction,
      strength,
      startTime: recent[0].time,
      duration: recent.length,
      higherHighs,
      higherLows,
      lowerHighs,
      lowerLows,
      timestamp: new Date(),
    };
  }

  private async analyzeSession(symbolId: string, bars: AggregatedBar[]): Promise<SessionAnalysis> {
    const now = new Date();
    const hour = now.getUTCHours();

    const sessions: SessionInfo[] = [
      { name: "Asian", startTime: "00:00", endTime: "09:00", timezone: "UTC", liquidity: "medium" },
      { name: "European", startTime: "08:00", endTime: "17:00", timezone: "UTC", liquidity: "high" },
      { name: "American", startTime: "13:00", endTime: "22:00", timezone: "UTC", liquidity: "high" },
    ];

    const currentSession = sessions.find((s) => {
      const start = parseInt(s.startTime.split(":")[0]);
      const end = parseInt(s.endTime.split(":")[0]);
      return hour >= start && hour < end;
    }) || sessions[0];

    return {
      symbolId,
      currentSession,
      sessionProgress: ((hour % 24) / 24) * 100,
      typicalRange: { low: 0, high: 0 },
      timestamp: new Date(),
    };
  }
}
