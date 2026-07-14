import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { createDatabase, createClient } from "@enaltrading/database";
import { SagaStore, EventStore, DurableQueue, DeadLetterQueue, RecoveryService } from "@enaltrading/persistence";

const DOCKER_COMPOSE = "infra/docker/docker-compose.yml";
const DATABASE_URL = process.env.DATABASE_URL || "postgres://enaltrading:enaltrading@localhost:5432/enaltrading";
const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

async function runDockerCompose(args: string[]) {
  const { execSync } = await import("node:child_process");
  execSync(`docker compose -f ${DOCKER_COMPOSE} ${args.join(" ")}`, { stdio: "pipe" });
}

async function isContainerRunning(containerName: string): Promise<boolean> {
  try {
    const { execSync } = await import("node:child_process");
    const output = execSync(`docker ps --filter name=${containerName} --format "{{.Names}}"`, { encoding: "utf8" });
    return output.trim().includes(containerName);
  } catch {
    return false;
  }
}

async function waitForPostgres(url: string, maxRetries = 30): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const client = await createClient(url);
      await client.query("SELECT 1");
      await client.end();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error("PostgreSQL did not become ready in time");
}

describe("Level 2 — Production Readiness (PostgreSQL + Redis)", () => {
  let db: ReturnType<typeof createDatabase>;
  let sagaStore: SagaStore;
  let eventStore: EventStore;
  let durableQueue: DurableQueue;
  let dlq: DeadLetterQueue;
  let recovery: RecoveryService;

  beforeAll(async () => {
    const postgresRunning = await isContainerRunning("enaltrading-postgres");
    const redisRunning = await isContainerRunning("enaltrading-redis");

    if (!postgresRunning || !redisRunning) {
      await runDockerCompose(["up", "-d"]);
    }

    await waitForPostgres(DATABASE_URL);

    db = createDatabase({ url: DATABASE_URL });
    sagaStore = new SagaStore(db, { maxRetries: 3, retryDelayMs: 100 });
    eventStore = new EventStore(db);
    durableQueue = new DurableQueue(db, "integration-test");
    dlq = new DeadLetterQueue(db);
    recovery = new RecoveryService(db, sagaStore, eventStore, durableQueue);
  }, 120000);

  afterAll(async () => {
    if (db) {
      const client = db.db as any;
      if (client?.$client) {
        await client.$client.end();
      }
    }
  });

  beforeEach(async () => {
    const client = await createClient(DATABASE_URL);
    try {
      await client.query("DELETE FROM dead_letter_queue");
      await client.query("DELETE FROM event_store");
      await client.query("DELETE FROM saga_events");
      await client.query("DELETE FROM sagas");
    } finally {
      await client.end();
    }
  });

  describe("Drizzle ORM — Actual Persistence", () => {
    it("should persist saga to PostgreSQL and retrieve it", async () => {
      await sagaStore.saveSaga({
        id: "saga-pg-1",
        name: "PG Test Saga",
        description: "Testing PostgreSQL persistence",
        status: "pending",
        steps: [],
        currentStepIndex: 0,
        context: {},
        metadata: {},
      });

      const retrieved = await sagaStore.getSaga("saga-pg-1");
      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe("saga-pg-1");
      expect(retrieved!.name).toBe("PG Test Saga");
      expect(retrieved!.status).toBe("pending");
    });

    it("should persist event with boolean processed flag", async () => {
      const entry = await eventStore.append({
        type: "pg.event.test",
        source: "integration",
        payload: { key: "value" },
        metadata: {},
      });

      expect(entry.processed).toBe(false);
      expect(entry.retryCount).toBe(0);

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.length).toBe(1);
      expect(unprocessed[0].id).toBe(entry.id);

      await eventStore.markProcessed(entry.id);

      const processed = await eventStore.getProcessedEvents("pg.event.test", "integration");
      expect(processed.length).toBe(1);
      expect(processed[0].processed).toBe(true);
    });

    it("should persist DLQ entry with boolean resolved flag", async () => {
      const entry = await dlq.add({
        type: "pg.dlq.test",
        source: "integration",
        payload: {},
        metadata: {},
        error: "Test error",
        retryCount: 1,
      });

      expect(entry.resolved).toBe(false);

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(1);

      await dlq.resolve(entry.id);

      const all = await dlq.getAll();
      expect(all.length).toBe(1);
      expect(all[0].resolved).toBe(true);
      expect(all[0].resolvedAt).toBeDefined();
    });
  });

  describe("Transaction & Rollback", () => {
    it("should rollback within transaction using raw client", async () => {
      const client = await createClient(DATABASE_URL);
      try {
        await client.query("BEGIN");
        await client.query("INSERT INTO sagas (id, name, description, status, steps, current_step_index, context, metadata, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())", ["saga-tx-raw", "TX Raw", "", "pending", JSON.stringify([]), 0, JSON.stringify({}), JSON.stringify({})]);
        const result = await client.query("SELECT * FROM sagas WHERE id = 'saga-tx-raw'");
        expect(result.rows.length).toBe(1);
        await client.query("ROLLBACK");
      } finally {
        await client.end();
      }

      const client2 = await createClient(DATABASE_URL);
      try {
        const result = await client2.query("SELECT * FROM sagas WHERE id = 'saga-tx-raw'");
        expect(result.rows.length).toBe(0);
      } finally {
        await client2.end();
      }
    });

    it("should enforce primary key constraint on sagas", async () => {
      await sagaStore.saveSaga({
        id: "saga-pk-1",
        name: "PK Saga",
        description: "",
        status: "pending",
        steps: [],
        currentStepIndex: 0,
        context: {},
        metadata: {},
      });

      const client = await createClient(DATABASE_URL);
      try {
        await expect(
          client.query(
            "INSERT INTO sagas (id, name, description, status, steps, current_step_index, context, metadata, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())",
            ["saga-pk-1", "Duplicate", "", "pending", JSON.stringify([]), 0, JSON.stringify({}), JSON.stringify({})]
          )
        ).rejects.toThrow();
      } finally {
        await client.end();
      }
    });

    it("should enforce not-null constraint on event_store type", async () => {
      const client = await createClient(DATABASE_URL);
      try {
        await expect(
          client.query(
            "INSERT INTO event_store (id, type, source, payload, metadata, processed, retry_count, timestamp) VALUES ($1, NULL, $2, $3, $4, $5, $6, NOW())",
            ["event-nn-1", "test", JSON.stringify({}), JSON.stringify({}), false, 0]
          )
        ).rejects.toThrow();
      } finally {
        await client.end();
      }
    });
  });

  describe("Queue Persistence (PostgreSQL-backed)", () => {
    it("should persist enqueued message and survive connection restart", async () => {
      await durableQueue.enqueue("persist.test", { data: "hello" }, { traceId: "trace-1" });

      const client = await createClient(DATABASE_URL);
      try {
        const result = await client.query("SELECT * FROM event_store WHERE type = 'persist.test' AND processed = false");
        expect(result.rows.length).toBe(1);
        expect(result.rows[0].payload).toEqual({ data: "hello" });
      } finally {
        await client.end();
      }
    });

    it("should ack message and remove from unprocessed queue", async () => {
      const { id } = await durableQueue.enqueue("ack.test", { data: "world" });

      let messages = await durableQueue.dequeue();
      expect(messages.length).toBe(1);

      await durableQueue.ack(id);

      messages = await durableQueue.dequeue();
      expect(messages.length).toBe(0);
    });

    it("should route nacked message to DLQ with original event reference", async () => {
      const { id } = await durableQueue.enqueue("nack.test", { data: "fail" });

      await durableQueue.nack(id, "Simulated failure");

      const unresolved = await dlq.getUnresolved();
      expect(unresolved.length).toBe(1);
      expect(unresolved[0].originalEventId).toBe(id);
      expect(unresolved[0].error).toBe("Simulated failure");
    });
  });

  describe("Recovery After Restart", () => {
    it("should recover unprocessed events after simulated restart", async () => {
      await eventStore.append({ type: "restart.test", source: "integration", payload: { step: 1 }, metadata: {} });
      await eventStore.append({ type: "restart.test", source: "integration", payload: { step: 2 }, metadata: {} });

      const result = await recovery.recover();
      expect(result.recoveredEvents).toBe(2);
      expect(result.recoveredSagas).toBe(0);

      const queueMessages = await durableQueue.dequeue();
      expect(queueMessages.length).toBe(2);
      expect(queueMessages[0].payload).toEqual({ step: 1 });
      expect(queueMessages[1].payload).toEqual({ step: 2 });
    });

    it("should not recover already processed events", async () => {
      const event = await eventStore.append({ type: "restart.processed", source: "integration", payload: {}, metadata: {} });
      await eventStore.markProcessed(event.id);

      const result = await recovery.recover();
      expect(result.recoveredEvents).toBe(0);

      const queueMessages = await durableQueue.dequeue();
      expect(queueMessages.length).toBe(0);
    });

    it("should maintain data consistency after recovery", async () => {
      await eventStore.append({ type: "restart.consistency", source: "integration", payload: { orderId: "order-consistency-1" }, metadata: {} });

      const result1 = await recovery.recover();
      expect(result1.recoveredEvents).toBe(1);

      const client = await createClient(DATABASE_URL);
      try {
        const eventResult = await client.query("SELECT COUNT(*) as count FROM event_store WHERE type = 'restart.consistency' AND processed = true");
        expect(parseInt(eventResult.rows[0].count)).toBe(1);
      } finally {
        await client.end();
      }
    });
  });

  describe("No Data Corruption", () => {
    it("should preserve exact payload through round-trip", async () => {
      const payload = {
        nested: { deep: { value: 42 } },
        array: [1, 2, 3],
        boolean: true,
        nullValue: null,
      };

      const entry = await eventStore.append({
        type: "corruption.test",
        source: "integration",
        payload,
        metadata: { traceId: "trace-corruption" },
      });

      await eventStore.markProcessed(entry.id);

      const processed = await eventStore.getProcessedEvents("corruption.test", "integration");
      expect(processed.length).toBe(1);
      expect(processed[0].payload).toEqual(payload);
    });

    it("should not lose precision on numeric payloads", async () => {
      const entry = await eventStore.append({
        type: "precision.test",
        source: "integration",
        payload: { price: 123.456789, quantity: 1000000.1234 },
        metadata: {},
      });

      await eventStore.markProcessed(entry.id);

      const processed = await eventStore.getProcessedEvents("precision.test", "integration");
      expect(processed.length).toBe(1);
      expect(processed[0].payload.price).toBe(123.456789);
      expect(processed[0].payload.quantity).toBe(1000000.1234);
    });

    it("should handle concurrent inserts without corruption", async () => {
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(eventStore.append({ type: "concurrent.test", source: "integration", payload: { index: i }, metadata: {} }));
      }

      const entries = await Promise.all(promises);
      expect(entries.length).toBe(10);

      const unprocessed = await eventStore.getUnprocessed();
      expect(unprocessed.length).toBe(10);

      const ids = entries.map((e) => e.id);
      const foundIds = unprocessed.map((e) => e.id);
      expect(foundIds.sort()).toEqual(ids.sort());
    });
  });

  describe("Redis Integration (Queue Hot Path)", () => {
    it("should be able to connect to Redis", async () => {
      const { execSync } = await import("node:child_process");
      const output = execSync("docker exec enaltrading-redis redis-cli ping", { encoding: "utf8" });
      expect(output.trim()).toBe("PONG");
    });
  });
});
