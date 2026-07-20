import { describe, it, expect, beforeEach } from "vitest";
import {
    FeatureStore,
    FeatureValue,
    FeatureDefinition,
    createVWAPFeature,
    createSMAFeature,
    createEMATickFeature,
    createEMAFeature,
    createATRFeature,
    createADXFeature,
    createTrendCompositeFeature,
    createRSIFeature,
    createMACDCompositeFeature,
    createStochasticFeature,
    createCCIFeature,
    createMomentumCompositeFeature,
    createROCFeature,
    createWilliamsRFeature,
    createOBVFeature,
    createMFIFeature,
    createADLFeature,
    createCMFFeature,
    createVolumeCompositeFeature,
    createVolumeSMAFeature,
    createVolumeRatioFeature,
    createSupportResistanceFeature,
    createFVGFeature,
    createBOSFeature,
    createCHoCHFeature,
    createOrderBlocksFeature,
} from "./index";
import { CanonicalTick, CanonicalOHLC } from "@enaltrading/market-pipeline";

describe("Feature Store", () => {
    let featureStore: FeatureStore;
    const mockEventBus = {
        publish: () => Promise.resolve({}),
    };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createMockTicks = (count: number, basePrice = 100, baseQty = 1000): CanonicalTick[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            time: new Date(Date.now() - (count - i) * 1000),
            price: basePrice + i * 0.5,
            quantity: baseQty + i * 100,
            side: "buy" as const,
        }));
    };

    const createMockOHLC = (count: number, basePrice = 100): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: basePrice + i * 0.5,
            high: basePrice + i * 0.7,
            low: basePrice + i * 0.3,
            close: basePrice + i * 0.5,
            volume: 1000 + i * 100,
        }));
    };

    describe("Feature Registration", () => {
        it("should register and retrieve VWAP feature", () => {
            const vwapDef = createVWAPFeature();
            featureStore.register(vwapDef);

            const defs = featureStore.getDefinitions();
            expect(defs).toHaveLength(1);
            expect(defs[0].id).toBe("F-025");
            expect(defs[0].name).toBe("VWAP");
        });

        it("should register SMA feature with period", () => {
            const smaDef = createSMAFeature(20);
            featureStore.register(smaDef);

            const defs = featureStore.getDefinitions();
            expect(defs).toHaveLength(1);
            expect(defs[0].id).toBe("F-SMA-20");
            expect(defs[0].category).toBe("trend");
        });

        it("should register EMA feature with period", () => {
            const emaDef = createEMAFeature(14);
            featureStore.register(emaDef);

            const defs = featureStore.getDefinitions();
            expect(defs).toHaveLength(1);
            expect(defs[0].id).toBe("F-EMA-14");
            expect(defs[0].category).toBe("trend");
        });

        it("should register ATR feature with period", () => {
            const atrDef = createATRFeature(14);
            featureStore.register(atrDef);

            const defs = featureStore.getDefinitions();
            expect(defs).toHaveLength(1);
            expect(defs[0].id).toBe("F-ATR-14");
            expect(defs[0].category).toBe("volatility");
        });

        it("should register ADX feature with period", () => {
            const adxDef = createADXFeature(14);
            featureStore.register(adxDef);

            const defs = featureStore.getDefinitions();
            expect(defs).toHaveLength(1);
            expect(defs[0].id).toBe("F-ADX-14");
            expect(defs[0].category).toBe("trend");
        });
    });

    describe("VWAP Computation", () => {
        it("should compute VWAP from ticks", () => {
            const vwapDef = createVWAPFeature();
            featureStore.register(vwapDef);

            const ticks = createMockTicks(5);
            const result = featureStore.compute("F-025", "TEST", { ticks });

            expect(result).not.toBeNull();
            expect(result?.featureId).toBe("F-025");
            expect(typeof result?.value).toBe("number");
            expect(result?.quality).toBe(0.95);
        });

        it("should return 0 for empty ticks", () => {
            const vwapDef = createVWAPFeature();
            featureStore.register(vwapDef);

            const result = featureStore.compute("F-025", "TEST", { ticks: [] });
            expect(result?.value).toBe(0);
            expect(result?.quality).toBe(0);
        });
    });

    describe("SMA Computation", () => {
        it("should compute SMA from OHLC close prices", () => {
            const smaDef = createSMAFeature(5);
            featureStore.register(smaDef);

            const ohlc = createMockOHLC(10);
            const result = featureStore.compute("F-SMA-5", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");

            const expectedSMA = ohlc.slice(-5).reduce((a, b) => a + b.close, 0) / 5;
            expect(result?.value).toBeCloseTo(expectedSMA, 2);
        });

        it("should return 0 if insufficient data for SMA period", () => {
            const smaDef = createSMAFeature(10);
            featureStore.register(smaDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-SMA-10", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("EMA Computation", () => {
        it("should compute EMA from OHLC close prices", () => {
            const emaDef = createEMAFeature(5);
            featureStore.register(emaDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-EMA-5", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThan(0);
        });

        it("should return 0 if insufficient data for EMA period", () => {
            const emaDef = createEMAFeature(10);
            featureStore.register(emaDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-EMA-10", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("EMA Tick Computation", () => {
        it("should compute EMA-TICK from tick prices", () => {
            const emaTickDef = createEMATickFeature();
            featureStore.register(emaTickDef);

            const ticks = createMockTicks(20, 100, 1000);
            const result = featureStore.compute("F-EMA-TICK", "TEST", { ticks });

            expect(result).not.toBeNull();
            expect(result?.featureId).toBe("F-EMA-TICK");
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThan(0);
        });

        it("should return 0 for insufficient tick data", () => {
            const emaTickDef = createEMATickFeature();
            featureStore.register(emaTickDef);

            const ticks = createMockTicks(5, 100, 1000);
            const result = featureStore.compute("F-EMA-TICK", "TEST", { ticks });

            expect(result?.value).toBe(0);
        });
    });

    describe("ATR Computation", () => {
        it("should compute ATR from OHLC", () => {
            const atrDef = createATRFeature(14);
            featureStore.register(atrDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-ATR-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThan(0);
        });

        it("should return 0 if insufficient data for ATR period", () => {
            const atrDef = createATRFeature(14);
            featureStore.register(atrDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-ATR-14", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("ADX Computation", () => {
        it("should compute ADX from OHLC", () => {
            const adxDef = createADXFeature(14);
            featureStore.register(adxDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-ADX-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThanOrEqual(0);
            expect(result?.value).toBeLessThanOrEqual(100);
        });

        it("should return 0 if insufficient data for ADX period", () => {
            const adxDef = createADXFeature(14);
            featureStore.register(adxDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-ADX-14", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("Trend Composite Feature", () => {
        it("should compute multiple SMA periods", () => {
            const compDef = createTrendCompositeFeature([5, 10, 20]);
            featureStore.register(compDef);

            const ohlc = createMockOHLC(30);
            const result = featureStore.compute("F-TREND-COMP-5-10-20", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
            const values = result?.value as Record<string, number>;
            expect(values.sma_5).toBeGreaterThan(0);
            expect(values.sma_10).toBeGreaterThan(0);
            expect(values.sma_20).toBeGreaterThan(0);
        });
    });

    describe("Feature Cache", () => {
        it("should cache computed features", () => {
            const smaDef = createSMAFeature(5);
            featureStore.register(smaDef);

            const ohlc = createMockOHLC(10);
            featureStore.compute("F-SMA-5", "TEST", { ohlc });

            const cached = featureStore.get("F-SMA-5", "TEST");
            expect(cached).not.toBeNull();
            expect(cached?.featureId).toBe("F-SMA-5");
        });

        it("should return null for expired cache", () => {
            const shortTTLDef: FeatureDefinition = {
                ...createSMAFeature(5),
                cacheTTL: 1,
            };
            featureStore.register(shortTTLDef);

            const ohlc = createMockOHLC(10);
            featureStore.compute("F-SMA-5", "TEST", { ohlc });

            setTimeout(() => {
                const expired = featureStore.get("F-SMA-5", "TEST");
                expect(expired).toBeNull();
            }, 10);
        });
    });

    describe("Batch Computation", () => {
        it("should compute multiple features in batch", () => {
            const smaDef = createSMAFeature(5);
            const emaDef = createEMAFeature(5);
            featureStore.register(smaDef);
            featureStore.register(emaDef);

            const ohlc = createMockOHLC(10);
            const results = featureStore.computeBatch("TEST", ["F-SMA-5", "F-EMA-5"], { ohlc });

            expect(results).toHaveLength(2);
            expect(results.every((r) => r.value !== 0)).toBe(true);
        });
    });

    describe("Error Handling", () => {
        it("should return null for unregistered feature", () => {
            const result = featureStore.compute("UNKNOWN", "TEST", { ohlc: [] });
            expect(result).toBeNull();
        });

        it("should handle invalid price values gracefully", () => {
            const smaDef = createSMAFeature(5);
            featureStore.register(smaDef);

            const ohlc = createMockOHLC(10);
            ohlc[0].close = NaN;
            const result = featureStore.compute("F-SMA-5", "TEST", { ohlc });

            expect(result?.quality).toBe(0);
        });
    });
});

describe("Trend Feature Benchmarks", () => {
    let featureStore: FeatureStore;
    const mockEventBus = { publish: () => Promise.resolve({}) };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createLargeOHLC = (count: number): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: 100 + i * 0.01,
            high: 100 + i * 0.02,
            low: 100 + i * 0.005,
            close: 100 + i * 0.01,
            volume: 1000,
        }));
    };

    it("should compute SMA 1000 elements in < 10ms", () => {
        const smaDef = createSMAFeature(20);
        featureStore.register(smaDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-SMA-20", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(10);
    });

    it("should compute EMA 1000 elements in < 15ms", () => {
        const emaDef = createEMAFeature(20);
        featureStore.register(emaDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-EMA-20", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(15);
    });

    it("should compute ATR 1000 elements in < 15ms", () => {
        const atrDef = createATRFeature(14);
        featureStore.register(atrDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-ATR-14", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(15);
    });

    it("should compute ADX 1000 elements in < 20ms", () => {
        const adxDef = createADXFeature(14);
        featureStore.register(adxDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-ADX-14", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(20);
    });

    it("should compute EMA-TICK 1000 elements in < 15ms", () => {
        const emaTickDef = createEMATickFeature();
        featureStore.register(emaTickDef);

        const ticks = createLargeTicks(1000);
        const start = performance.now();
        featureStore.compute("F-EMA-TICK", "TEST", { ticks });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(15);
    });
});

function createLargeTicks(count: number): CanonicalTick[] {
    return Array.from({ length: count }, (_, i) => ({
        symbolId: "TEST",
        time: new Date(Date.now() - (count - i) * 1000),
        price: 100 + i * 0.01,
        quantity: 1000,
        side: "buy" as const,
    }));
}

describe("Volume Features", () => {
    let featureStore: FeatureStore;
    const mockEventBus = { publish: () => Promise.resolve({}) };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createMockOHLC = (count: number, basePrice = 100): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: basePrice + i * 0.5,
            high: basePrice + i * 0.7,
            low: basePrice + i * 0.3,
            close: basePrice + i * 0.5,
            volume: 1000 + i * 100,
        }));
    };

    const createMockTicks = (count: number, basePrice = 100): CanonicalTick[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            time: new Date(Date.now() - (count - i) * 1000),
            price: basePrice + i * 0.5,
            quantity: 1000 + i * 100,
            side: "buy" as const,
        }));
    };

    describe("OBV Feature", () => {
        it("should compute OBV from ticks", () => {
            const obvDef = createOBVFeature();
            featureStore.register(obvDef);

            const ticks = createMockTicks(20, 100);
            const result = featureStore.compute("F-OBV", "TEST", { ticks });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });
    });

    describe("MFI Feature", () => {
        it("should compute MFI from OHLC", () => {
            const mfiDef = createMFIFeature(14);
            featureStore.register(mfiDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-MFI-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThanOrEqual(0);
            expect(result?.value).toBeLessThanOrEqual(100);
        });
    });

    describe("ADL Feature", () => {
        it("should compute ADL from OHLC", () => {
            const adlDef = createADLFeature();
            featureStore.register(adlDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-ADL", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });
    });

    describe("CMF Feature", () => {
        it("should compute CMF from OHLC", () => {
            const cmfDef = createCMFFeature(20);
            featureStore.register(cmfDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-CMF-20", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });
    });

    describe("Volume SMA Feature", () => {
        it("should compute Volume SMA from OHLC", () => {
            const volSmaDef = createVolumeSMAFeature(20);
            featureStore.register(volSmaDef);

            const ohlc = createMockOHLC(25);
            const result = featureStore.compute("F-VOL-SMA-20", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThan(0);
        });
    });

    describe("Volume Ratio Feature", () => {
        it("should compute Volume Ratio from OHLC", () => {
            const volRatioDef = createVolumeRatioFeature();
            featureStore.register(volRatioDef);

            const ohlc = createMockOHLC(25);
            const result = featureStore.compute("F-VOL-RATIO", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });
    });

    describe("Volume Composite Feature", () => {
        it("should compute Volume Composite from OHLC", () => {
            const compDef = createVolumeCompositeFeature();
            featureStore.register(compDef);

            const ohlc = createMockOHLC(30);
            const result = featureStore.compute("F-VOL-COMP", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });
    });
});

describe("Momentum Features", () => {
    let featureStore: FeatureStore;
    const mockEventBus = { publish: () => Promise.resolve({}) };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createMockOHLC = (count: number, basePrice = 100): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: basePrice + i * 0.5,
            high: basePrice + i * 0.7,
            low: basePrice + i * 0.3,
            close: basePrice + i * 0.5,
            volume: 1000 + i * 100,
        }));
    };

    describe("RSI Feature", () => {
        it("should compute RSI from OHLC", () => {
            const rsiDef = createRSIFeature(14);
            featureStore.register(rsiDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-RSI-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThanOrEqual(0);
            expect(result?.value).toBeLessThanOrEqual(100);
        });

        it("should return 0 for insufficient data", () => {
            const rsiDef = createRSIFeature(14);
            featureStore.register(rsiDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-RSI-14", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("MACD Composite Feature", () => {
        it("should compute MACD from OHLC", () => {
            const macdDef = createMACDCompositeFeature(12, 26, 9);
            featureStore.register(macdDef);

            const ohlc = createMockOHLC(40);
            const result = featureStore.compute("F-MACD-COMP-12-26-9", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });
    });

    describe("Stochastic Feature", () => {
        it("should compute Stochastic from OHLC", () => {
            const stochDef = createStochasticFeature(14, 3, 3);
            featureStore.register(stochDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-STOCH-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThanOrEqual(0);
            expect(result?.value).toBeLessThanOrEqual(100);
        });
    });

    describe("CCI Feature", () => {
        it("should compute CCI from OHLC", () => {
            const cciDef = createCCIFeature(20);
            featureStore.register(cciDef);

            const ohlc = createMockOHLC(25);
            const result = featureStore.compute("F-CCI-20", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });
    });

    describe("ROC Feature", () => {
        it("should compute Rate of Change from OHLC", () => {
            const rocDef = createROCFeature(14);
            featureStore.register(rocDef);

            const ohlc = createMockOHLC(30);
            const result = featureStore.compute("F-ROC-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
        });

        it("should return 0 for insufficient data", () => {
            const rocDef = createROCFeature(14);
            featureStore.register(rocDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-ROC-14", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("Williams %R Feature", () => {
        it("should compute Williams %R from OHLC", () => {
            const williamsDef = createWilliamsRFeature(14);
            featureStore.register(williamsDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-WILLIAMS-14", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("number");
            expect(result?.value).toBeGreaterThanOrEqual(-100);
            expect(result?.value).toBeLessThanOrEqual(0);
        });

        it("should return 0 for insufficient data", () => {
            const williamsDef = createWilliamsRFeature(14);
            featureStore.register(williamsDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-WILLIAMS-14", "TEST", { ohlc });

            expect(result?.value).toBe(0);
        });
    });

    describe("Momentum Composite Feature", () => {
        it("should compute composite momentum signals", () => {
            const compDef = createMomentumCompositeFeature();
            featureStore.register(compDef);

            const ohlc = createMockOHLC(30);
            const result = featureStore.compute("F-MOM-COMP", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });
    });
});

describe("Structure Features", () => {
    let featureStore: FeatureStore;
    const mockEventBus = { publish: () => Promise.resolve({}) };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createMockOHLC = (count: number, basePrice = 100): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: basePrice + i * 0.5,
            high: basePrice + i * 0.7,
            low: basePrice + i * 0.3,
            close: basePrice + i * 0.5,
            volume: 1000 + i * 100,
        }));
    };

    describe("Support Resistance Feature", () => {
        it("should compute support/resistance levels", () => {
            const srDef = createSupportResistanceFeature(20);
            featureStore.register(srDef);

            const ohlc = createMockOHLC(20);
            const result = featureStore.compute("F-SR-20", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
            const values = result?.value as Record<string, number>;
            expect(values.support).toBeGreaterThan(0);
            expect(values.resistance).toBeGreaterThan(0);
        });

        it("should return empty object for insufficient data", () => {
            const srDef = createSupportResistanceFeature(20);
            featureStore.register(srDef);

            const ohlc = createMockOHLC(5);
            const result = featureStore.compute("F-SR-20", "TEST", { ohlc });

            expect(result?.value).toEqual({});
        });
    });

    describe("FVG Feature", () => {
        it("should detect fair value gaps", () => {
            const fvgDef = createFVGFeature();
            featureStore.register(fvgDef);

            const ohlc = createMockOHLC(10);
            const result = featureStore.compute("F-FVG", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });

        it("should return empty for insufficient data", () => {
            const fvgDef = createFVGFeature();
            featureStore.register(fvgDef);

            const ohlc = createMockOHLC(2);
            const result = featureStore.compute("F-FVG", "TEST", { ohlc });

            expect(result?.value).toEqual({});
        });
    });

    describe("BOS Feature", () => {
        it("should detect break of structure", () => {
            const bosDef = createBOSFeature();
            featureStore.register(bosDef);

            const ohlc = createMockOHLC(10);
            const result = featureStore.compute("F-BOS", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });
    });

    describe("CHoCH Feature", () => {
        it("should detect change of character", () => {
            const chochDef = createCHoCHFeature();
            featureStore.register(chochDef);

            const ohlc = createMockOHLC(10);
            const result = featureStore.compute("F-CHOCH", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });
    });

    describe("Order Blocks Feature", () => {
        it("should detect order blocks", () => {
            const obDef = createOrderBlocksFeature();
            featureStore.register(obDef);

            const ohlc = createMockOHLC(25);
            const result = featureStore.compute("F-OB", "TEST", { ohlc });

            expect(result).not.toBeNull();
            expect(typeof result?.value).toBe("object");
        });

        it("should return zeros for insufficient data", () => {
            const obDef = createOrderBlocksFeature();
            featureStore.register(obDef);

            const ohlc = createMockOHLC(10);
            const result = featureStore.compute("F-OB", "TEST", { ohlc });

            expect(result?.value).toEqual({ bullishOB: 0, bearishOB: 0 });
        });
    });
});

describe("Structure Feature Benchmarks", () => {
    let featureStore: FeatureStore;
    const mockEventBus = { publish: () => Promise.resolve({}) };

    beforeEach(() => {
        featureStore = new FeatureStore({ eventBus: mockEventBus as any });
    });

    const createLargeOHLC = (count: number): CanonicalOHLC[] => {
        return Array.from({ length: count }, (_, i) => ({
            symbolId: "TEST",
            timeframe: "1m",
            time: new Date(Date.now() - (count - i) * 60000),
            open: 100 + i * 0.01,
            high: 100 + i * 0.02,
            low: 100 + i * 0.005,
            close: 100 + i * 0.01,
            volume: 1000,
        }));
    };

    it("should compute SupportResistance 1000 elements in < 5ms", () => {
        const srDef = createSupportResistanceFeature(20);
        featureStore.register(srDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-SR-20", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(5);
    });

    it("should compute FVG 1000 elements in < 5ms", () => {
        const fvgDef = createFVGFeature();
        featureStore.register(fvgDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-FVG", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(5);
    });

    it("should compute BOS 1000 elements in < 5ms", () => {
        const bosDef = createBOSFeature();
        featureStore.register(bosDef);

        const ohlc = createLargeOHLC(1000);
        const start = performance.now();
        featureStore.compute("F-BOS", "TEST", { ohlc });
        const elapsed = performance.now() - start;

        expect(elapsed).toBeLessThan(5);
    });
});