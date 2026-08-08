import { describe, it, expect, beforeEach } from "vitest";
import { ReplayEngine, ReplayEventHandler } from "./index";
import { EventEnvelope, InMemoryReplayStore } from "@enaltrading/event-infrastructure";

describe("Replay Engine", () => {
    let replayEngine: ReplayEngine;
    let replayStore: InMemoryReplayStore;
    let mockEventBus: any;

    beforeEach(() => {
        replayStore = new InMemoryReplayStore();
        mockEventBus = {
            replay: () => Promise.resolve(),
            publish: () => Promise.resolve({}),
        };
        replayEngine = new ReplayEngine(mockEventBus, replayStore);
    });

    const createMockEvent = (type: string, index: number): EventEnvelope => ({
        id: `event-${index}`,
        timestamp: new Date(Date.now() - (10 - index) * 1000),
        source: "test",
        type,
        version: "1.0.0",
        payload: { value: index },
        metadata: { traceId: `trace-${index}` },
        priority: "normal" as const,
        retryCount: 0,
        maxRetries: 3,
    });

    describe("Seedable Random", () => {
        it("should generate deterministic random values", () => {
            const engine1 = new ReplayEngine(mockEventBus, replayStore);
            const engine2 = new ReplayEngine(mockEventBus, replayStore);

            engine1.setSeed(12345);
            engine2.setSeed(12345);

            const values1 = Array.from({ length: 5 }, () => engine1.getRandom());
            const values2 = Array.from({ length: 5 }, () => engine2.getRandom());

            expect(values1).toEqual(values2);
        });

        it("should produce different values for different seeds", () => {
            const engine1 = new ReplayEngine(mockEventBus, replayStore);
            const engine2 = new ReplayEngine(mockEventBus, replayStore);

            engine1.setSeed(111);
            engine2.setSeed(222);

            expect(engine1.getRandom()).not.toBe(engine2.getRandom());
        });
    });

    describe("Event Loading", () => {
        it("should load events from replay store", async () => {
            const events = Array.from({ length: 5 }, (_, i) => createMockEvent("market.tick", i));

            for (const event of events) {
                await replayStore.save(event);
            }

            const loaded = await replayEngine.loadEvents({ eventTypes: ["market.tick"] });

            expect(loaded).toHaveLength(5);
            expect(loaded[0].id).toBe("event-0");
        });

        it("should sort events by timestamp", async () => {
            const events = [
                createMockEvent("market.tick", 5),
                createMockEvent("market.tick", 2),
                createMockEvent("market.tick", 8),
            ];

            for (const event of events) {
                await replayStore.save(event);
            }

            const loaded = await replayEngine.loadEvents({ eventTypes: ["market.tick"] });

            expect(loaded).toHaveLength(3);
            expect(loaded[0].id).toBe("event-2");
            expect(loaded[2].id).toBe("event-8");
        });
    });

    describe("Replay Execution", () => {
        it("should replay events and produce traces", async () => {
            const events = Array.from({ length: 3 }, (_, i) => createMockEvent("market.tick", i));

            for (const event of events) {
                await replayStore.save(event);
            }

            const traces = await replayEngine.replay({ eventTypes: ["market.tick"] });

            expect(traces).toHaveLength(3);
            expect(traces[0].type).toBe("market.tick");
        });
    });
});

describe("Replay Event Handler", () => {
    it("should record traces for events", async () => {
        const handler = new ReplayEventHandler();
        const event: EventEnvelope = {
            id: "test-event-1",
            timestamp: new Date(),
            source: "test",
            type: "market.tick",
            version: "1.0.0",
            payload: { price: 100 },
            metadata: { traceId: "trace-123" },
            priority: "normal",
            retryCount: 0,
            maxRetries: 3,
        };

        await handler.handle(event);

        const traces = handler.getTraces();
        expect(traces).toHaveLength(1);
        expect(traces[0].eventId).toBe("test-event-1");
        expect(traces[0].traceId).toBe("trace-123");
    });
});