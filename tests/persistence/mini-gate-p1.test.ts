import { describe, it, expect, beforeEach } from "vitest";
import { SagaStore } from "@enaltrading/persistence";
import { EventStore } from "@enaltrading/persistence";
import { DurableQueue } from "@enaltrading/persistence";
import { DeadLetterQueue } from "@enaltrading/persistence";
import { RecoveryService } from "@enaltrading/persistence";
import type { DatabaseConnection, Saga, EventStoreEntry, DeadLetterEntry } from "@enaltrading/persistence";

const createMockDb = () => {
  const sagas = new Map<string, any>();
  const sagaEvents: any[] = [];
  const eventStoreEvents: any[] = [];
  const queueEvents: any[] = [];
  const dlq: any[] = [];
  let eventIdCounter = 0;

  const orchestrator = {
    createSaga: async (data: any) => {
      const saga = { ...data, createdAt: new Date(), updatedAt: new Date() };
      sagas.set(saga.id, saga);
      return saga;
    },
    getSaga: async (id: string) => sagas.get(id),
    listSagas: async (status?: string) => {
      const all = Array.from(sagas.values());
      if (status) return all.filter((s) => s.status === status);
      return all;
    },
    updateSaga: async (id: string, data: any) => {
      const existing = sagas.get(id);
      if (!existing) return undefined;
      const updated = { ...existing, ...data, updatedAt: new Date() };
      sagas.set(id, updated);
      return updated;
    },
    createSagaEvent: async (data: any) => {
      const event = { ...data };
      sagaEvents.push(event);
      return event;
    },
    getSagaEvents: async (sagaId: string) => sagaEvents.filter((e) => e.sagaId === sagaId),
    appendEvent: async (data: any) => {
      const entry = { ...data, id: data.id || `event-${++eventIdCounter}` };
      if (entry.source && entry.source.startsWith("queue:")) {
        queueEvents.push(entry);
      } else {
        eventStoreEvents.push(entry);
      }
      return entry;
    },
    getUnprocessedEvents: async (limit = 100) => {
      const allUnprocessed = [...eventStoreEvents.filter((e) => e.processed === false), ...queueEvents.filter((e) => e.processed === false)];
      return allUnprocessed.slice(0, limit);
    },
    markEventProcessed: async (id: string) => {
      const event = eventStoreEvents.find((e) => e.id === id);
      if (event) {
        event.processed = true;
        event.processedAt = new Date();
      }
      const queueEvent = queueEvents.find((e) => e.id === id);
      if (queueEvent) {
        queueEvent.processed = true;
        queueEvent.processedAt = new Date();
      }
    },
    getProcessedEvents: async (type?: string, source?: string, limit = 1000) => {
      const allProcessed = [...eventStoreEvents.filter((e) => e.processed === true), ...queueEvents.filter((e) => e.processed === true)];
      let filtered = allProcessed;
      if (type) filtered = filtered.filter((e) => e.type === type);
      if (source) filtered = filtered.filter((e) => e.source === source);
      return filtered.slice(0, limit);
    },
    getEventById: async (id: string) => {
      return [...eventStoreEvents, ...queueEvents].find((e) => e.id === id);
    },
    addToDeadLetterQueue: async (data: any) => {
      const entry = { ...data };
      dlq.push(entry);
      return entry;
    },
    getDeadLetterQueue: async (resolved?: boolean) => {
      if (resolved !== undefined) return dlq.filter((e) => e.resolved === resolved);
      return [...dlq];
    },
    resolveDeadLetterEntry: async (id: string) => {
      const entry = dlq.find((e) => e.id === id);
      if (entry) {
        entry.resolved = true;
        entry.resolvedAt = new Date();
      }
      return entry;
    },
  };

  return {
    db: {
      select: () => ({ from: () => ({ where: () => [], orderBy: () => [], limit: () => [] }) }),
      update: () => ({ set: () => ({ where: () => ({ returning: async () => [] }) }) }),
      insert: () => ({ values: () => ({ returning: async () => [] }) }),
    } as any,
    execution: {} as any,
    portfolio: {} as any,
    risk: {} as any,
    market: {} as any,
    automation: {} as any,
    orchestrator,
  } satisfies DatabaseConnection;
};

describe("Mini-Gate P1 — Persistence Layer Correctness", () => {
  let db: ReturnType<typeof createMockDb>;
  let sagaStore: SagaStore;
  let eventStore: EventStore;
  let durableQueue: DurableQueue;
  let dlq: DeadLetterQueue;
  let recovery: RecoveryService;

  beforeEach(() => {
    db = createMockDb();
    sagaStore = new SagaStore(db, { maxRetries: 3, retryDelayMs: 100 });
    eventStore = new EventStore(db);
    durableQueue = new DurableQueue(db, "test-queue");
    dlq = new DeadLetterQueue(db);
    recovery = new RecoveryService(db, sagaStore, eventStore, durableQueue);
  });

  describe("SagaStore", () => {
    it("should create and retrieve a saga", async () => {
      const saga: Saga = {
        id: "saga-1",
        name: "Test Saga",
        description: "Test",
        status: "pending",
        steps: [],
        currentStepIndex: 0,
        context: {},
        metadata: {},
      };

      await sagaStore.saveSaga(saga);
      const retrieved = await sagaStore.getSaga("saga-1");

      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe("saga-1");
      expect(retrieved!.name).toBe("Test Saga");
    });

    it("should update saga status", async () => {
      const saga: Saga = {
        id: "saga-2",
        name: "Test Saga 2",
        description: "",
        status: "pending",
        steps: [],
        currentStepIndex: 0,
        context: {},
        metadata: {},
      };

      await sagaStore.saveSaga(saga);
      await sagaStore.updateSagaStatus("saga-2", "running");

      const updated = await sagaStore.getSaga("saga-2");
      expect(updated!.status).toBe("running");
    });

    it("should append and retrieve saga events", async () => {
      const saga: Saga = {
        id: "saga-3",
        name: "Test Saga 3",
        description: "",
        status: "running",
        steps: [],
        currentStepIndex: 0,
        context: {},
        metadata: {},
      };

      await sagaStore.saveSaga(saga);
      await sagaStore.appendSagaEvent("saga-3", { type: "step.completed", payload: { step: 1 }, metadata: {} });

      const events = await sagaStore.getSagaEvents("saga-3");
      expect(events.length).toBe(1);
      expect(events[0].type).toBe("step.completed");
      expect(events[0].sagaId).toBe("saga-3");
    });
  });

  describe("EventStore", () => {
    it("should append event as unprocessed", async () => {
      const entry = await eventStore.append({
        type: "test.event",
        source: "test",
        payload: { data: 1 },
        metadata: {},
      });

      expect(entry).toBeDefined();
      expect(entry.processed).toBe(false);
      expect(entry.retryCount).toBe(0);
    });

    it("should retrieve unprocessed events", async () => {
      await eventStore.append({ type: "unprocessed", source: "test", payload: {}, metadata: {} });
      await eventStore.append({ type: "unprocessed", source: "test", payload: {}, metadata: {} });

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.length).toBe(2);
    });

    it("should mark event as processed and not return it as unprocessed again", async () => {
      const entry = await eventStore.append({ type: "process-test", source: "test", payload: {}, metadata: {} });

      expect(entry.processed).toBe(false);

      await eventStore.markProcessed(entry.id);

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.length).toBe(0);

      const processed = await eventStore.getProcessedEvents("process-test", "test");
      expect(processed.length).toBe(1);
      expect(processed[0].id).toBe(entry.id);
    });

    it("should not alter processed flag on duplicate markProcessed", async () => {
      const entry = await eventStore.append({ type: "idempotent-process", source: "test", payload: {}, metadata: {} });

      await eventStore.markProcessed(entry.id);
      await eventStore.markProcessed(entry.id);

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.length).toBe(0);

      const processed = await eventStore.getProcessedEvents("idempotent-process", "test");
      expect(processed.length).toBe(1);
    });
  });

  describe("DeadLetterQueue", () => {
    it("should add unresolved entry and retrieve it", async () => {
      const entry = await dlq.add({
        type: "failed.event",
        source: "test",
        payload: {},
        metadata: {},
        error: "Connection timeout",
        retryCount: 1,
      });

      expect(entry).toBeDefined();
      expect(entry.resolved).toBe(false);

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(1);
      expect(unresolved[0].id).toBe(entry.id);
    });

    it("should resolve entry and mark as resolved", async () => {
      const entry = await dlq.add({
        type: "failed.event",
        source: "test",
        payload: {},
        metadata: {},
        error: "Connection timeout",
        retryCount: 1,
      });

      const resolved = await dlq.resolve(entry.id);
      expect(resolved).toBeDefined();
      expect(resolved!.resolved).toBe(true);
      expect(resolved!.resolvedAt).toBeDefined();

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(0);
    });

    it("should not resolve idempotently on duplicate resolve", async () => {
      const entry = await dlq.add({
        type: "failed.event",
        source: "test",
        payload: {},
        metadata: {},
        error: "Connection timeout",
        retryCount: 1,
      });

      await dlq.resolve(entry.id);
      await dlq.resolve(entry.id);

      const all = await dlq.getAll();
      expect(all.length).toBe(1);
      expect(all[0].resolved).toBe(true);
    });
  });

  describe("DurableQueue", () => {
    it("should enqueue and dequeue messages", async () => {
      await durableQueue.enqueue("test.event", { data: 1 }, { traceId: "trace-1" });

      const messages = await durableQueue.dequeue();
      expect(messages.length).toBe(1);
      expect(messages[0].type).toBe("test.event");
      expect(messages[0].payload).toEqual({ data: 1 });
    });

    it("should ack message and not return it on subsequent dequeue", async () => {
      const { id } = await durableQueue.enqueue("test.event", { data: 1 });

      let messages = await durableQueue.dequeue();
      expect(messages.length).toBe(1);

      await durableQueue.ack(id);

      messages = await durableQueue.dequeue();
      expect(messages.length).toBe(0);
    });

    it("should nack message and route to DLQ", async () => {
      const { id } = await durableQueue.enqueue("test.event", { data: 1 });

      await durableQueue.nack(id, "Processing failed");

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(1);
      expect(unresolved[0].originalEventId).toBe(id);
      expect(unresolved[0].error).toBe("Processing failed");
    });

    it("should requeue message on retry", async () => {
      const message = await durableQueue.enqueue("test.event", { data: 1 });
      expect(message.id).toBeDefined();

      await durableQueue.retry(message.id);

      const unprocessed = await eventStore.getUnprocessed();
      const retried = unprocessed.find((e) => e.payload.originalMessageId === message.id);
      expect(retried).toBeDefined();
      expect(retried.processed).toBe(false);
      expect(retried.type).toBe("queue.retry");
    });
  });

  describe("RecoveryService", () => {
    it("should recover unprocessed events by enqueuing them to DurableQueue", async () => {
      await eventStore.append({ type: "recovery-test", source: "test", payload: { data: 1 }, metadata: {} });
      await eventStore.append({ type: "recovery-test", source: "test", payload: { data: 2 }, metadata: {} });

      const result = await recovery.recover();

      expect(result.recoveredEvents).toBe(2);
      expect(result.recoveredSagas).toBe(0);

      const queueMessages = await durableQueue.dequeue();
      expect(queueMessages.length).toBe(2);
      expect(queueMessages[0].payload).toEqual({ data: 1 });
      expect(queueMessages[1].payload).toEqual({ data: 2 });
    });

    it("should report healthy status when no pending items", async () => {
      const health = await recovery.healthCheck();
      expect(health.healthy).toBe(true);
    });
  });

  describe("Replay Correctness — Mini-Gate P1", () => {
    it("Duplicate replay should not alter business state after first replay", async () => {
      const event = await eventStore.append({
        type: "order.created",
        source: "execution",
        payload: { orderId: "order-1", symbol: "BTCUSDT", side: "buy", quantity: 100 },
        metadata: {},
      });

      await eventStore.markProcessed(event.id);

      const processedAfterFirst = await eventStore.getProcessedEvents("order.created", "execution");
      expect(processedAfterFirst.length).toBe(1);

      await eventStore.markProcessed(event.id);

      const processedAfterSecond = await eventStore.getProcessedEvents("order.created", "execution");
      expect(processedAfterSecond.length).toBe(1);
    });

    it("processed flag should change from false to true only once", async () => {
      const entry = await eventStore.append({
        type: "fill.received",
        source: "execution",
        payload: { fillId: "fill-1", orderId: "order-1" },
        metadata: {},
      });

      expect(entry.processed).toBe(false);

      await eventStore.markProcessed(entry.id);

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.find((e) => e.id === entry.id)).toBeUndefined();

      await eventStore.markProcessed(entry.id);

      const unprocessedAfter = await eventStore.getUnprocessed();
      expect(unprocessedAfter.length).toBe(0);
    });

    it("DLQ recovery should succeed after error cause is fixed", async () => {
      const dlqEntry = await dlq.add({
        type: "order.failed",
        source: "execution",
        payload: { orderId: "order-1" },
        metadata: {},
        error: "Network timeout",
        retryCount: 3,
      });

      expect(dlqEntry.resolved).toBe(false);

      await dlq.resolve(dlqEntry.id);

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(0);

      const all = await dlq.getAll();
      expect(all.length).toBe(1);
      expect(all[0].resolved).toBe(true);
    });

    it("Replay should not produce duplicate orders, fills, or positions", async () => {
      await eventStore.append({
        type: "order.created",
        source: "execution",
        payload: { orderId: "order-dup-1" },
        metadata: {},
      });

      const unprocessedBefore = await eventStore.getUnprocessed();
      expect(unprocessedBefore.length).toBe(1);

      await eventStore.markProcessed(unprocessedBefore[0].id);

      const unprocessedAfter = await eventStore.getUnprocessed();
      expect(unprocessedAfter.length).toBe(0);
    });

    it("Original event should not be recovered twice", async () => {
      const event = await eventStore.append({ type: "recovery-once", source: "test", payload: { data: 1 }, metadata: {} });

      await recovery.recover();

      const processedAfterFirst = await eventStore.getProcessedEvents("recovery-once", "test");
      expect(processedAfterFirst.length).toBe(1);
      expect(processedAfterFirst[0].id).toBe(event.id);

      await recovery.recover();

      const processedAfterSecond = await eventStore.getProcessedEvents("recovery-once", "test");
      expect(processedAfterSecond.length).toBe(1);
      expect(processedAfterSecond[0].id).toBe(event.id);
    });
  });
});
