import { createLogger } from "@enaltrading/logger";
import { EventBus, EventEnvelope } from "@enaltrading/event-infrastructure";
import { CanonicalTick } from "@enaltrading/market-pipeline";

const logger = createLogger({ name: "feature-store" });

export interface FeatureValue {
    featureId: string;
    symbolId: string;
    value: number;
    computedAt: Date;
    quality: number;
}

export interface FeatureDefinition {
    id: string;
    name: string;
    description: string;
    compute: (inputs: { ticks: CanonicalTick[] }) => number;
}

export class FeatureStore {
    private readonly features = new Map<string, FeatureDefinition>();
    private readonly cache = new Map<string, FeatureValue>();
    private readonly logger = createLogger({ name: "feature-store" });

    register(definition: FeatureDefinition): void {
        this.features.set(definition.id, definition);
        this.logger.info("Feature registered", { id: definition.id, name: definition.name });
    }

    compute(featureId: string, symbolId: string, ticks: CanonicalTick[]): FeatureValue | null {
        const feature = this.features.get(featureId);
        if (!feature) {
            this.logger.warn("Feature not found", { featureId });
            return null;
        }

        const value = feature.compute({ ticks });
        const result: FeatureValue = {
            featureId,
            symbolId,
            value,
            computedAt: new Date(),
            quality: this.validateQuality(value),
        };

        this.cache.set(`${symbolId}:${featureId}`, result);
        return result;
    }

    get(featureId: string, symbolId: string): FeatureValue | null {
        const cached = this.cache.get(`${symbolId}:${featureId}`);
        if (!cached) return null;

        const age = Date.now() - cached.computedAt.getTime();
        const ttl = 60_000;
        if (age > ttl) {
            this.cache.delete(`${symbolId}:${featureId}`);
            return null;
        }

        return cached;
    }

    private validateQuality(value: number): number {
        if (isNaN(value) || !isFinite(value)) return 0;
        if (value < 0 || value > 1_000_000) return 0.3;
        return 0.95;
    }
}

export function createVWAPFeature(): FeatureDefinition {
    return {
        id: "F-025",
        name: "VWAP",
        description: "Volume Weighted Average Price",
        compute: ({ ticks }): number => {
            if (ticks.length === 0) return 0;
            
            let cumulativeTPV = 0;
            let cumulativeVolume = 0;
            
            for (const tick of ticks) {
                cumulativeTPV += tick.price * tick.quantity;
                cumulativeVolume += tick.quantity;
            }
            
            return cumulativeVolume > 0 ? cumulativeTPV / cumulativeVolume : 0;
        },
    };
}

export class VWAPCalculator {
    compute(ticks: CanonicalTick[]): number {
        if (ticks.length === 0) return 0;
        
        let cumulativeTPV = 0;
        let cumulativeVolume = 0;
        
        for (const tick of ticks) {
            cumulativeTPV += tick.price * tick.quantity;
            cumulativeVolume += tick.quantity;
        }
        
        return cumulativeVolume > 0 ? cumulativeTPV / cumulativeVolume : 0;
    }
}