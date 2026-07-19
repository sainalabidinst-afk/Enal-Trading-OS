import { createLogger, setCurrentTraceId } from "@enaltrading/logger";
import { EventBus, EventEnvelope } from "@enaltrading/event-infrastructure";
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
    compute: (inputs: { ticks: CanonicalTick[]; ohlc: CanonicalOHLC[] }) => number | Record<string, number>;
    cacheTTL: number;
    eventTrigger: string;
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
    };
}

export function createSMAFeature(period: number): FeatureDefinition {
    return {
        id: `F-SMA-${period}`,
        name: `SMA-${period}`,
        description: `Simple Moving Average (${period} periods)`,
        category: "trend",
        compute: ({ ohlc }): number => {
            if (!ohlc || ohlc.length < period) return 0;
            const closes = ohlc.slice(-period).map((c) => c.close);
            return closes.reduce((a, b) => a + b, 0) / closes.length;
        },
        cacheTTL: 60000,
        eventTrigger: "market.ohlcv.updated",
    };
}

export function createEMATickFeature(): FeatureDefinition {
    return {
        id: "F-025-TICK",
        name: "VWAP-TICK",
        description: "VWAP computed incrementally from ticks",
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
    };
}