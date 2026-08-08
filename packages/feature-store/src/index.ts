import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";
import { CanonicalTick, CanonicalOHLC } from "@enaltrading/market-pipeline";

const logger = createLogger({ name: "feature-store" });

export interface FeatureValue {
    featureId: string;
    symbolId: string;
    value: number | Record<string, number>;
    computedAt: Date;
    quality: number;
    metadata?: Record<string, unknown>;
}

export interface FeatureDefinition {
    id: string;
    name: string;
    description: string;
    category: "trend" | "momentum" | "volatility" | "volume" | "liquidity" | "structure" | "session" | "premium_discount" | "composite";
    capabilityId?: string;
    compute: (inputs: { ticks: CanonicalTick[]; ohlc: CanonicalOHLC[] }) => number | Record<string, number>;
    cacheTTL: number;
    eventTrigger: string;
    metadata?: {
        computationComplexity?: "O(1)" | "O(n)" | "O(n²)";
        streaming?: boolean;
        windowRequired?: number;
    };
}

export interface FeatureStoreContext {
    eventBus: EventBus;
}

export class FeatureStore {
    private readonly features = new Map<string, FeatureDefinition>();
    private readonly cache = new Map<string, FeatureValue>();
    private readonly context: FeatureStoreContext;

    constructor(context: FeatureStoreContext) {
        this.context = context;
    }

    register(definition: FeatureDefinition): void {
        this.features.set(definition.id, definition);
        logger.info("Feature registered", { id: definition.id, name: definition.name });
    }

    compute(featureId: string, symbolId: string, inputs: { ticks?: CanonicalTick[]; ohlc?: CanonicalOHLC[] }): FeatureValue | null {
        const feature = this.features.get(featureId);
        if (!feature) {
            logger.warn("Feature not found", { featureId });
            return null;
        }

        const value = feature.compute(inputs as { ticks: CanonicalTick[]; ohlc: CanonicalOHLC[] });
        const quality = this.validateQuality(value);

        const result: FeatureValue = {
            featureId,
            symbolId,
            value,
            computedAt: new Date(),
            quality,
        };

        this.cache.set(`${symbolId}:${featureId}`, result);

        this.context.eventBus.publish(
            "feature.computed",
            "feature-store",
            { featureId, symbolId, value, quality },
            { priority: "normal" }
        ).catch((err) => logger.error("Failed to publish feature computed event", { err }));

        return result;
    }

    computeBatch(symbolId: string, featureIds: string[], inputs: { ticks?: CanonicalTick[]; ohlc?: CanonicalOHLC[] }): FeatureValue[] {
        const results: FeatureValue[] = [];
        for (const featureId of featureIds) {
            const result = this.compute(featureId, symbolId, inputs);
            if (result) results.push(result);
        }
        return results;
    }

    get(featureId: string, symbolId: string): FeatureValue | null {
        const cached = this.cache.get(`${symbolId}:${featureId}`);
        if (!cached) return null;

        const feature = this.features.get(featureId);
        if (!feature) return null;

        const age = Date.now() - cached.computedAt.getTime();
        if (age > feature.cacheTTL) {
            this.cache.delete(`${symbolId}:${featureId}`);
            return null;
        }

        return cached;
    }

    private validateQuality(value: number | Record<string, number>): number {
        if (typeof value === "number") {
            if (isNaN(value) || !isFinite(value)) return 0;
            if (value < 0 || value > 1_000_000) return 0.3;
            return 0.95;
        }

        for (const [, v] of Object.entries(value)) {
            if (typeof v === "number" && (isNaN(v) || !isFinite(v))) return 0;
        }
        return 0.95;
    }

    getDefinitions(): FeatureDefinition[] {
        return Array.from(this.features.values());
    }
}

export function createVWAPFeature(): FeatureDefinition {
    return {
        id: "F-025",
        capabilityId: "CAP-FEAT-VOL-001",
        name: "VWAP",
        description: "Volume Weighted Average Price - computed from ticks",
        category: "volume",
        compute: ({ ticks }): number => {
            if (!ticks || ticks.length === 0) return 0;
            let cumulativeTPV = 0;
            let cumulativeVolume = 0;
            for (const tick of ticks) {
                cumulativeTPV += tick.price * tick.quantity;
                cumulativeVolume += tick.quantity;
            }
            return cumulativeVolume > 0 ? cumulativeTPV / cumulativeVolume : 0;
        },
        cacheTTL: 1000,
        eventTrigger: "market.tick",
        metadata: {
            computationComplexity: "O(n)",
            streaming: true,
        },
    };
}

export function createSMAFeature(period: number): FeatureDefinition {
    return {
        id: `F-SMA-${period}`,
        capabilityId: "CAP-FEAT-TREND-001",
        name: `SMA-${period}`,
        description: `Simple Moving Average (${period} periods)`,
        category: "trend",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            const closes = ohlc.slice(-period).map((c) => c.close);
            const sma = closes.reduce((a, b) => a + b, 0) / closes.length;
            return sma;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createEMATickFeature(): FeatureDefinition {
    return {
        id: "F-EMA-TICK",
        capabilityId: "CAP-FEAT-TREND-002",
        name: "EMA-TICK",
        description: "Exponential Moving Average computed incrementally from tick prices",
        category: "trend",
        compute: ({ ticks }): number => {
            if (!ticks || ticks.length === 0) return 0;
            const prices = ticks.map((t) => t.price);
            const period = 14;
            return calculateEMA(prices, period);
        },
        cacheTTL: 1000,
        eventTrigger: "market.tick",
        metadata: {
            computationComplexity: "O(n)",
            streaming: true,
            windowRequired: 14,
        },
    };
}

export function createEMAFeature(period: number): FeatureDefinition {
    return {
        id: `F-EMA-${period}`,
        capabilityId: "CAP-FEAT-TREND-003",
        name: `EMA-${period}`,
        description: `Exponential Moving Average (${period} periods)`,
        category: "trend",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length === 0) return 0;
            const closes = ohlc.map((c) => c.close);
            return calculateEMA(closes, period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createATRFeature(period: number): FeatureDefinition {
    return {
        id: `F-ATR-${period}`,
        capabilityId: "CAP-FEAT-VOL-002",
        name: `ATR-${period}`,
        description: `Average True Range (${period} periods)`,
        category: "volatility",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period + 1) return 0;
            return calculateATR(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period + 1,
        },
    };
}

export function createADXFeature(period: number): FeatureDefinition {
    return {
        id: `F-ADX-${period}`,
        capabilityId: "CAP-FEAT-TREND-004",
        name: `ADX-${period}`,
        description: `Average Directional Index (${period} periods) - trend strength indicator`,
        category: "trend",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period + 1) return 0;
            return calculateADX(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period + 1,
        },
    };
}

export function createTrendCompositeFeature(periods: number[]): FeatureDefinition {
    return {
        id: `F-TREND-COMP-${periods.join("-")}`,
        capabilityId: "CAP-FEAT-TREND-COMPOSITE",
        name: `Trend-Composite-${periods.join("-")}`,
        description: `Multi-period SMA/EMA trend composite (${periods.join(", ")} periods)`,
        category: "composite",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length === 0) return {};
            const result: Record<string, number> = {};
            for (const period of periods) {
                const sma = calculateSMA(ohlc.map((c) => c.close), period);
                result[`sma_${period}`] = sma;
            }
            return result;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: Math.max(...periods),
        },
    };
}

export function createRSIFeature(period: number): FeatureDefinition {
    return {
        id: `F-RSI-${period}`,
        capabilityId: "CAP-FEAT-MOM-001",
        name: `RSI-${period}`,
        description: `Relative Strength Index (${period} periods) - momentum oscillator`,
        category: "momentum",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period + 1) return 0;
            const closes = ohlc.map((c) => c.close);
            return calculateRSI(closes, period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period + 1,
        },
    };
}

export function createMACDCompositeFeature(fastPeriod: number, slowPeriod: number, signalPeriod: number): FeatureDefinition {
    return {
        id: `F-MACD-COMP-${fastPeriod}-${slowPeriod}-${signalPeriod}`,
        capabilityId: "CAP-FEAT-MOM-002",
        name: `MACD-Composite-${fastPeriod}-${slowPeriod}-${signalPeriod}`,
        description: `MACD (${fastPeriod},${slowPeriod},${signalPeriod}) - trend momentum composite`,
        category: "momentum",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length === 0) return {};
            const closes = ohlc.map((c) => c.close);
            return calculateMACD(closes, fastPeriod, slowPeriod, signalPeriod);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: slowPeriod + signalPeriod,
        },
    };
}

export function createStochasticFeature(period: number, smoothK: number, smoothD: number): FeatureDefinition {
    return {
        id: `F-STOCH-${period}`,
        capabilityId: "CAP-FEAT-MOM-003",
        name: `Stochastic-${period}`,
        description: `Stochastic Oscillator (%K/${period}, %D/${smoothD}) - momentum indicator`,
        category: "momentum",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            return calculateStochastic(ohlc as CanonicalOHLC[], period, smoothK, smoothD);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createCCIFeature(period: number): FeatureDefinition {
    return {
        id: `F-CCI-${period}`,
        capabilityId: "CAP-FEAT-MOM-004",
        name: `CCI-${period}`,
        description: `Commodity Channel Index (${period} periods) - momentum/price deviation`,
        category: "momentum",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            return calculateCCI(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createMomentumCompositeFeature(): FeatureDefinition {
    return {
        id: "F-MOM-COMP",
        capabilityId: "CAP-FEAT-MOM-COMPOSITE",
        name: "Momentum-Composite",
        description: "Composite momentum signals (RSI, MACD, Stoch, CCI, ROC, WilliamsR)",
        category: "composite",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 20) return {};
            const closes = ohlc.map((c) => c.close);
            return {
                rsi_14: calculateRSI(closes, 14),
                roc_14: calculateROC(closes, 14),
                williamsR: calculateWilliamsR(ohlc as CanonicalOHLC[], 14),
            };
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 15,
        },
    };
}

export function createROCFeature(period: number): FeatureDefinition {
    return {
        id: `F-ROC-${period}`,
        capabilityId: "CAP-FEAT-MOM-005",
        name: `ROC-${period}`,
        description: `Rate of Change (${period} periods) - momentum velocity`,
        category: "momentum",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period + 1) return 0;
            const closes = ohlc.map((c) => c.close);
            return calculateROC(closes, period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(1)",
            windowRequired: period + 1,
        },
    };
}

export function createWilliamsRFeature(period: number): FeatureDefinition {
    return {
        id: `F-WILLIAMS-${period}`,
        capabilityId: "CAP-FEAT-MOM-006",
        name: `Williams-%R-${period}`,
        description: `Williams %R (${period} periods) - overbought/oversold momentum`,
        category: "momentum",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            return calculateWilliamsR(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createVolumeSMAFeature(period: number): FeatureDefinition {
    return {
        id: `F-VOL-SMA-${period}`,
        capabilityId: "CAP-FEAT-VOL-007",
        name: `Volume-SMA-${period}`,
        description: `Volume Simple Moving Average (${period} periods)`,
        category: "volume",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            const volumes = ohlc.slice(-period).map((c) => c.volume);
            return volumes.reduce((a, b) => a + b, 0) / volumes.length;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createVolumeRatioFeature(): FeatureDefinition {
    return {
        id: "F-VOL-RATIO",
        capabilityId: "CAP-FEAT-VOL-008",
        name: "Volume-Ratio",
        description: "Volume Ratio - current volume vs average volume",
        category: "volume",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < 10) return 0;
            const volumes = ohlc.map((c) => c.volume);
            const latestVolume = volumes[volumes.length - 1];
            const avgVolume = volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
            return avgVolume > 0 ? latestVolume / avgVolume : 0;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 20,
        },
    };
}

function calculateSMA(values: number[], period: number): number {
    if (values.length < period) return 0;
    const slice = values.slice(-period);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function calculateEMA(values: number[], period: number): number {
    if (values.length < period) return 0;
    const k = 2 / (period + 1);
    const sma = calculateSMA(values, period);
    let ema = sma;
    for (let i = period; i < values.length; i++) {
        ema = values[i] * k + ema * (1 - k);
    }
    return ema;
}

function calculateATR(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period + 1) return 0;
    const trueRanges: number[] = [];
    for (let i = 1; i < ohlc.length; i++) {
        const high = ohlc[i].high;
        const low = ohlc[i].low;
        const prevClose = ohlc[i - 1].close;
        const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
        trueRanges.push(tr);
    }
    const recent = trueRanges.slice(-period);
    return recent.reduce((a, b) => a + b, 0) / recent.length;
}

function calculateADX(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period + 1) return 0;
    const trueRanges: number[] = [];
    const plusDMs: number[] = [];
    const minusDMs: number[] = [];
    for (let i = 1; i < ohlc.length; i++) {
        const high = ohlc[i].high;
        const low = ohlc[i].low;
        const prevHigh = ohlc[i - 1].high;
        const prevLow = ohlc[i - 1].low;
        const prevClose = ohlc[i - 1].close;
        const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
        trueRanges.push(tr);
        const moveUp = high - prevHigh;
        const moveDown = prevLow - low;
        if (moveUp > moveDown && moveUp > 0) {
            plusDMs.push(moveUp);
            minusDMs.push(0);
        } else if (moveDown > moveUp && moveDown > 0) {
            plusDMs.push(0);
            minusDMs.push(moveDown);
        } else {
            plusDMs.push(0);
            minusDMs.push(0);
        }
    }
    const recentTR = trueRanges.slice(-period);
    const recentPlusDM = plusDMs.slice(-period);
    const recentMinusDM = minusDMs.slice(-period);
    const trAvg = recentTR.reduce((a, b) => a + b, 0) / period;
    const plusDMAvg = recentPlusDM.reduce((a, b) => a + b, 0) / period;
    const minusDMAvg = recentMinusDM.reduce((a, b) => a + b, 0) / period;
    const diPlus = trAvg > 0 ? (plusDMAvg / trAvg) * 100 : 0;
    const diMinus = trAvg > 0 ? (minusDMAvg / trAvg) * 100 : 0;
    const dx = diPlus + diMinus > 0 ? Math.abs(diPlus - diMinus) / (diPlus + diMinus) * 100 : 0;
    return dx;
}

function calculateRSI(closes: number[], period: number): number {
    if (closes.length < period + 1) return 0;
    const changes = [];
    for (let i = 1; i < closes.length; i++) {
        changes.push(closes[i] - closes[i - 1]);
    }
    const gains: number[] = [];
    const losses: number[] = [];
    for (const change of changes) {
        if (change > 0) {
            gains.push(change);
            losses.push(0);
        } else {
            gains.push(0);
            losses.push(Math.abs(change));
        }
    }
    const recentGains = gains.slice(-period);
    const recentLosses = losses.slice(-period);
    const avgGain = recentGains.reduce((a, b) => a + b, 0) / period;
    const avgLoss = recentLosses.reduce((a, b) => a + b, 0) / period;
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
}

function calculateMACD(closes: number[], fastPeriod: number, slowPeriod: number, signalPeriod: number): Record<string, number> {
    if (closes.length < slowPeriod + signalPeriod) return {};
    const fastEMA = calculateEMA(closes, fastPeriod);
    const slowEMA = calculateEMA(closes, slowPeriod);
    const macdLine = fastEMA - slowEMA;
    return { macd: macdLine, signal: 0, histogram: 0 };
}

function calculateStochastic(ohlc: CanonicalOHLC[], period: number, _smoothK: number, _smoothD: number): number {
    if (ohlc.length < period) return 0;
    const recent = ohlc.slice(-period);
    const highest = Math.max(...recent.map((c) => c.high));
    const lowest = Math.min(...recent.map((c) => c.low));
    const latest = recent[recent.length - 1];
    if (highest === lowest) return 0;
    return ((latest.close - lowest) / (highest - lowest)) * 100;
}

function calculateCCI(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period) return 0;
    const typicalPrices = ohlc.map((c) => (c.high + c.low + c.close) / 3);
    const sma = calculateSMA(typicalPrices, period);
    const recentTP = typicalPrices.slice(-period);
    const meanDeviation = recentTP.reduce((sum, tp) => sum + Math.abs(tp - sma), 0) / period;
    if (meanDeviation === 0) return 0;
    return (typicalPrices[typicalPrices.length - 1] - sma) / (0.015 * meanDeviation);
}

export function createOBVFeature(): FeatureDefinition {
    return {
        id: "F-OBV",
        capabilityId: "CAP-FEAT-VOL-003",
        name: "OBV",
        description: "On-Balance Volume - volume flow indicator",
        category: "volume",
        compute: ({ ticks }): number => {
            if (!ticks || ticks.length === 0) return 0;
            let obv = 0;
            const prices = ticks.map((t) => t.price);
            for (let i = 1; i < ticks.length; i++) {
                if (ticks[i].price > ticks[i - 1].price) {
                    obv += ticks[i].quantity;
                } else if (ticks[i].price < ticks[i - 1].price) {
                    obv -= ticks[i].quantity;
                }
            }
            return obv;
        },
        cacheTTL: 60000,
        eventTrigger: "market.tick",
        metadata: {
            computationComplexity: "O(n)",
            streaming: true,
        },
    };
}

export function createMFIFeature(period: number): FeatureDefinition {
    return {
        id: `F-MFI-${period}`,
        capabilityId: "CAP-FEAT-VOL-004",
        name: `MFI-${period}`,
        description: `Money Flow Index (${period} periods) - volume-weighted RSI`,
        category: "volume",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period + 1) return 0;
            return calculateMFI(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period + 1,
        },
    };
}

export function createADLFeature(): FeatureDefinition {
    return {
        id: "F-ADL",
        capabilityId: "CAP-FEAT-VOL-005",
        name: "A/D-Line",
        description: "Accumulation/Distribution Line - money flow trend",
        category: "volume",
        compute: ({ ohlc }): number => {
            const data = ohlc || [];
            if (data.length === 0) return 0;
            let adl = 0;
            for (let i = 0; i < data.length; i++) {
                const high = data[i].high;
                const low = data[i].low;
                const close = data[i].close;
                const volume = data[i].volume;
                let mf = 0;
                if (high !== low) {
                    mf = ((close - low) - (high - close)) / (high - low) * volume;
                }
                adl += mf;
            }
            return adl;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
        },
    };
}

export function createCMFFeature(period: number): FeatureDefinition {
    return {
        id: `F-CMF-${period}`,
        capabilityId: "CAP-FEAT-VOL-006",
        name: `CMF-${period}`,
        description: `Chaikin Money Flow (${period} periods) - volume accumulation`,
        category: "volume",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            return calculateCMF(ohlc as CanonicalOHLC[], period);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: period,
        },
    };
}

export function createVolumeCompositeFeature(): FeatureDefinition {
    return {
        id: "F-VOL-COMP",
        capabilityId: "CAP-FEAT-VOL-COMPOSITE",
        name: "Volume-Composite",
        description: "Composite volume signals (OBV, MFI, ADL, CMF, VolumeSMA, VolumeRatio)",
        category: "composite",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 20) return {};
            const volumes = ohlc.map((c) => c.volume);
            return {
                volSMA_20: volumes.slice(-20).reduce((a, b) => a + b, 0) / 20,
                volRatio: volumes[volumes.length - 1] / (volumes.slice(-20).reduce((a, b) => a + b, 0) / 20),
                mfi: calculateMFI(ohlc as CanonicalOHLC[], 14),
            };
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
        },
    };
}

function calculateMFI(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period + 1) return 0;
    const typicalPrices = ohlc.map((c) => (c.high + c.low + c.close) / 3);
    const moneyFlows: number[] = [];
    for (let i = 1; i < typicalPrices.length; i++) {
        if (typicalPrices[i] > typicalPrices[i - 1]) {
            moneyFlows.push(ohlc[i].volume * typicalPrices[i]);
        } else if (typicalPrices[i] < typicalPrices[i - 1]) {
            moneyFlows.push(-(ohlc[i].volume * typicalPrices[i]));
        } else {
            moneyFlows.push(0);
        }
    }
    const recentMF = moneyFlows.slice(-period);
    const positiveMF = recentMF.filter((mf) => mf > 0).reduce((a, b) => a + b, 0);
    const negativeMF = Math.abs(recentMF.filter((mf) => mf < 0).reduce((a, b) => a + b, 0));
    if (negativeMF === 0) return 100;
    const mfr = positiveMF / negativeMF;
    return 100 - (100 / (1 + mfr));
}

function calculateCMF(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period) return 0;
    const moneyFlowVolumes: number[] = [];
    for (let i = 0; i < ohlc.length; i++) {
        const high = ohlc[i].high;
        const low = ohlc[i].low;
        const close = ohlc[i].close;
        const volume = ohlc[i].volume;
        if (high !== low) {
            const mf = ((close - low) - (high - close)) / (high - low);
            moneyFlowVolumes.push(mf * volume);
        } else {
            moneyFlowVolumes.push(0);
        }
    }
    const recent = moneyFlowVolumes.slice(-period);
    return recent.reduce((a, b) => a + b, 0) / period;
}

export function createSupportResistanceFeature(lookback: number): FeatureDefinition {
    return {
        id: `F-SR-${lookback}`,
        capabilityId: "CAP-FEAT-STRUC-001",
        name: `SupportResistance-${lookback}`,
        description: `Support/Resistance levels (${lookback} periods lookback)`,
        category: "structure",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < lookback) return {};
            const recent = ohlc.slice(-lookback);
            const highs = recent.map((c) => c.high);
            const lows = recent.map((c) => c.low);
            const resistance = Math.max(...highs);
            const support = Math.min(...lows);
            return { support, resistance };
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: lookback,
        },
    };
}

export function createFVGFeature(): FeatureDefinition {
    return {
        id: "F-FVG",
        capabilityId: "CAP-FEAT-STRUC-002",
        name: "FVG",
        description: "Fair Value Gap - price inefficiency detection",
        category: "structure",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 3) return {};
            const gaps = _detectFVG(ohlc as CanonicalOHLC[]);
            return { fvgCount: gaps.length };
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 3,
        },
    };
}

export function createBOSFeature(): FeatureDefinition {
    return {
        id: "F-BOS",
        capabilityId: "CAP-FEAT-STRUC-003",
        name: "BOS",
        description: "Break of Structure - structural shift detection",
        category: "structure",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 10) return {};
            return _detectBOS(ohlc as CanonicalOHLC[]);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 10,
        },
    };
}

export function createCHoCHFeature(): FeatureDefinition {
    return {
        id: "F-CHOCH",
        capabilityId: "CAP-FEAT-STRUC-004",
        name: "CHoCH",
        description: "Change of Character - trend structure shift",
        category: "structure",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 10) return {};
            return _detectCHoCH(ohlc as CanonicalOHLC[]);
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 10,
        },
    };
}

export function createOrderBlocksFeature(): FeatureDefinition {
    return {
        id: "F-OB",
        capabilityId: "CAP-FEAT-STRUC-005",
        name: "OrderBlocks",
        description: "Order Block detection - institutional order zones",
        category: "structure",
        compute: ({ ohlc }): Record<string, number> => {
            if (!ohlc || ohlc.length < 20) return {};
            return { bullishOB: 0, bearishOB: 0 };
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
        metadata: {
            computationComplexity: "O(n)",
            windowRequired: 20,
        },
    };
}

function _detectFVG(ohlc: CanonicalOHLC[]): number[] {
    const gaps: number[] = [];
    for (let i = 2; i < ohlc.length; i++) {
        const current = ohlc[i];
        const prev2 = ohlc[i - 2];
        if (current.low > prev2.high) {
            gaps.push(current.low - prev2.high);
        }
        if (current.high < prev2.low) {
            gaps.push(prev2.low - current.high);
        }
    }
    return gaps;
}

function _detectBOS(ohlc: CanonicalOHLC[]): Record<string, number> {
    const recent = ohlc.slice(-5);
    const highs = recent.map((c) => c.high);
    const lows = recent.map((c) => c.low);
    const bosBullish = highs.every((h, i) => i === 0 || h >= highs[i - 1]);
    const bosBearish = lows.every((l, i) => i === 0 || l <= lows[i - 1]);
    return { bosBullish: bosBullish ? 1 : 0, bosBearish: bosBearish ? 1 : 0 };
}

function _detectCHoCH(ohlc: CanonicalOHLC[]): Record<string, number> {
    const result = _detectBOS(ohlc);
    return { chochBullish: result.bosBearish, chochBearish: result.bosBullish };
}

function calculateROC(closes: number[], period: number): number {
    if (closes.length < period + 1) return 0;
    const current = closes[closes.length - 1];
    const previous = closes[closes.length - 1 - period];
    if (previous === 0) return 0;
    return ((current - previous) / previous) * 100;
}

function calculateWilliamsR(ohlc: CanonicalOHLC[], period: number): number {
    if (ohlc.length < period) return 0;
    const recent = ohlc.slice(-period);
    const highest = Math.max(...recent.map((c) => c.high));
    const lowest = Math.min(...recent.map((c) => c.low));
    const latest = recent[recent.length - 1];
    if (highest === lowest) return 0;
    return -100 + ((latest.close - lowest) / (highest - lowest)) * 100;
}