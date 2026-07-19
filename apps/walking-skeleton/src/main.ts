import { RuntimeKernel } from "@enaltrading/runtime-kernel";
import { EventBus, SchemaRegistry, EventValidator, DeadLetterQueue, RetryPolicyResolver, EventRegistry } from "@enaltrading/event-infrastructure";
import { Normalizer, CanonicalOHLC } from "@enaltrading/market-pipeline";
import { FeatureStore, createVWAPFeature, createSMAFeature } from "@enaltrading/feature-store";
import { MarketIntelligenceEngine } from "@enaltrading/market-intelligence";
import { metrics, tracer } from "@enaltrading/observability";

const kernel = RuntimeKernel.create();

const schemaRegistry = new SchemaRegistry();
const dlq = new DeadLetterQueue();
const retryPolicy = new RetryPolicyResolver();
const eventValidator = new EventValidator(schemaRegistry);
const eventBus = new EventBus(eventValidator, dlq, retryPolicy);

const eventRegistry = new EventRegistry();
eventRegistry.register({
    type: "market.tick",
    version: "1.0.0",
    name: "Market Tick",
    description: "Raw market tick data",
    category: "market",
    payload: { symbolId: "string", price: "number", quantity: "number" },
});
eventRegistry.register({
    type: "feature.computed",
    version: "1.0.0",
    name: "Feature Computed",
    description: "Computed feature value",
    category: "market",
    payload: { featureId: "string", symbolId: "string", value: "number" },
});
eventRegistry.register({
    type: "market.intelligence.analyzed",
    version: "1.0.0",
    name: "Market Intelligence Analyzed",
    description: "Market intelligence analysis complete",
    category: "market",
    payload: { symbolId: "string", regime: "string" },
});

const featureStore = new FeatureStore({ eventBus });
featureStore.register(createVWAPFeature());
featureStore.register(createSMAFeature(20));
featureStore.register(createSMAFeature(50));

const intelligenceEngine = new MarketIntelligenceEngine(eventBus, featureStore);

kernel.register({
    name: "event-bus",
    initialize: async () => {
        eventBus.subscribe("market.tick", async (event) => {
            const tick = event.payload as { symbolId: string; price: number; quantity: number; time: Date };
            const vwapResult = featureStore.compute("F-025", tick.symbolId, { ticks: [tick as any] });
            metrics.getCounter("feature_computed_total").inc(1);
        });
    },
    healthCheck: async () => ({ status: "healthy" }),
});

kernel.register({
    name: "walking-skeleton",
    initialize: async () => {
        const traceId = `trace-${Date.now()}`;
        tracer.startSpan("walking-skeleton", { traceId });
        
        await runWalkingSkeleton(traceId);
        
        tracer.endSpan({} as any, undefined);
    },
    healthCheck: async () => ({ status: "healthy" }),
});

async function runWalkingSkeleton(traceId: string): Promise<void> {
    const normalizer = new Normalizer();
    
    const rawTicks = [
        { symbolId: "AAPL", price: 150.25, quantity: 100, time: new Date() },
        { symbolId: "AAPL", price: 150.30, quantity: 200, time: new Date(Date.now() + 1000) },
        { symbolId: "AAPL", price: 150.28, quantity: 150, time: new Date(Date.now() + 2000) },
    ];
    
    const normalized = normalizer.normalize({ ticks: rawTicks });
    console.log("Normalized ticks:", normalized.ticks.length);
    
    const vwapResult = featureStore.compute("F-025", "AAPL", { ticks: normalized.ticks });
    console.log("VWAP computed:", vwapResult?.value);
    
    const ohlc: CanonicalOHLC[] = [
        { symbolId: "AAPL", timeframe: "1m", time: new Date(), open: 150.0, high: 150.5, low: 149.9, close: 150.25, volume: 1000 },
        { symbolId: "AAPL", timeframe: "1m", time: new Date(Date.now() + 60000), open: 150.25, high: 150.6, low: 150.1, close: 150.40, volume: 1200 },
    ];
    
    const sma20Result = featureStore.compute("F-SMA-20", "AAPL", { ohlc });
    console.log("SMA-20 computed:", sma20Result?.value);
    
    await eventBus.publish("feature.computed", "walking-skeleton", { featureId: "F-025", symbolId: "AAPL", value: vwapResult?.value }, { metadata: { traceId } });
    
    console.log("Walking Skeleton completed successfully");
}

kernel.bootstrap()
    .then(() => {
        console.log("Kernel bootstrap complete");
        process.exit(0);
    })
    .catch((err) => {
        console.error("Bootstrap failed:", err);
        process.exit(1);
    });