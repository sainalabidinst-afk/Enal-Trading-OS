/**
 * Enal Trading OS — Orchestrator Engine
 *
 * Deterministic replay foundation for backtesting.
 *
 * Components:
 * - Replay Event capability
 * - Replay Trace capability
 * - Deterministic ordering
 * - Seedable random foundation
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus, EventEnvelope, InMemoryReplayStore } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "orchestrator-engine" });

// ============================================================================
// Replay Engine
// ============================================================================

export interface ReplayOptions {
    seed?: number;
    from?: Date;
    to?: Date;
    symbolIds?: string[];
    eventTypes?: string[];
}

export interface ReplayTrace {
    traceId: string;
    eventId: string;
    timestamp: Date;
    type: string;
    payload: Record<string, unknown>;
}

export class ReplayEngine {
    private readonly logger = createLogger({ name: "orchestrator-engine:replay" });
    private readonly replayStore: InMemoryReplayStore;
    private readonly eventBus: EventBus;
    private readonly randomSeed: number;
    private eventSequence: EventEnvelope[] = [];

    constructor(eventBus: EventBus, replayStore: InMemoryReplayStore) {
        this.eventBus = eventBus;
        this.replayStore = replayStore;
        this.randomSeed = 42;
    }

    setSeed(seed: number): void {
        this.randomSeed = seed;
        this.logger.info("Replay seed set", { seed });
    }

    async loadEvents(options: ReplayOptions): Promise<EventEnvelope[]> {
        const events = await this.replayStore.getByType(
            options.eventTypes?.[0] ?? "*",
            options.from,
            options.to
        );

        this.eventSequence = events.sort((a, b) =>
            a.timestamp.getTime() - b.timestamp.getTime()
        );

        this.logger.info("Events loaded for replay", {
            count: events.length,
            from: options.from,
            to: options.to,
        });

        return this.eventSequence;
    }

    async replay(options: ReplayOptions): Promise<ReplayTrace[]> {
        const events = await this.loadEvents(options);
        const traces: ReplayTrace[] = [];

        this.seedRandom(this.randomSeed);

        for (const event of events) {
            const trace: ReplayTrace = {
                traceId: event.metadata.traceId,
                eventId: event.id,
                timestamp: event.timestamp,
                type: event.type,
                payload: event.payload as Record<string, unknown>,
            };
            traces.push(trace);

            await this.eventBus.replay(event.type, [event]);
        }

        this.logger.info("Replay complete", {
            eventCount: events.length,
            traceCount: traces.length,
        });

        return traces;
    }

    seedRandom(seed: number): void {
        this.randomSeed = seed;
        let x = seed;
        Math.random = () => {
            x = (x * 1664525 + 1013904223) % 4294967296;
            return x / 4294967296;
        };
    }

    getRandom(): number {
        this.randomSeed = (this.randomSeed * 1664525 + 1013904223) % 4294967296;
        return this.randomSeed / 4294967296;
    }

    getEventSequence(): EventEnvelope[] {
        return [...this.eventSequence];
    }
}

// ============================================================================
// Replay Event Handler
// ============================================================================

export interface ReplayHandler {
    handle(event: EventEnvelope): Promise<void>;
}

export class ReplayEventHandler implements ReplayHandler {
    private readonly logger = createLogger({ name: "orchestrator-engine:handler" });
    private readonly traces: ReplayTrace[] = [];

    async handle(event: EventEnvelope): Promise<void> {
        this.traces.push({
            traceId: event.metadata.traceId,
            eventId: event.id,
            timestamp: event.timestamp,
            type: event.type,
            payload: event.payload as Record<string, unknown>,
        });
        this.logger.debug("Replay event handled", { eventId: event.id, type: event.type });
    }

    getTraces(): ReplayTrace[] {
        return [...this.traces];
    }

    clear(): void {
        this.traces.length = 0;
    }
}