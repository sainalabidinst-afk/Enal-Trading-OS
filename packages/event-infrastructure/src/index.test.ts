import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  EventBus,
  SchemaRegistry,
  EventValidator,
  DeadLetterQueue,
  RetryPolicyResolver,
  InMemoryReplayStore,
  EventEnvelope,
  EventHandler,
  EventRegistry,
} from "../src/index";

describe("Event Infrastructure", () => {
  let schemaRegistry: SchemaRegistry;
  let validator: EventValidator;
  let dlq: DeadLetterQueue;
  let retryPolicy: RetryPolicyResolver;
  let replayStore: InMemoryReplayStore;
  let eventBus: EventBus;

  beforeEach(() => {
    schemaRegistry = new SchemaRegistry();
    validator = new EventValidator(schemaRegistry);
    dlq = new DeadLetterQueue();
    retryPolicy = new RetryPolicyResolver();
    replayStore = new InMemoryReplayStore();
    eventBus = new EventBus(validator, dlq, retryPolicy);
  });

  describe("SchemaRegistry", () => {
    it("should register and retrieve schema", () => {
      const schema = {
        type: "test.event",
        version: "1.0.0",
        payloadSchema: {},
        requiredFields: ["field1"],
        producer: "test",
        consumers: ["consumer1"],
        retentionDays: 30,
        replaySupported: true,
        idempotent: true,
      };

      schemaRegistry.register(schema);
      const retrieved = schemaRegistry.get("test.event", "1.0.0");

      expect(retrieved).toBeDefined();
      expect(retrieved?.type).toBe("test.event");
      expect(retrieved?.requiredFields).toContain("field1");
    });

    it("should validate event against schema", () => {
      const schema = {
        type: "test.event",
        version: "1.0.0",
        payloadSchema: {},
        requiredFields: ["field1"],
        producer: "test",
        consumers: ["consumer1"],
        retentionDays: 30,
        replaySupported: true,
        idempotent: true,
      };

      schemaRegistry.register(schema);

      const validEnvelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: { field1: "value" },
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      const invalidEnvelope: EventEnvelope = {
        id: "2",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-2" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      expect(schemaRegistry.validate(validEnvelope)).toBe(true);
      expect(schemaRegistry.validate(invalidEnvelope)).toBe(false);
    });
  });

  describe("EventValidator", () => {
    it("should validate valid event", () => {
      const envelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      const result = validator.validate(envelope);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject event with missing traceId", () => {
      const envelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: {},
        priority: "normal" as const,
        retryCount: 0,
        maxRetries: 3,
      };

      const result = validator.validate(envelope as EventEnvelope);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Missing traceId in metadata");
    });
  });

  describe("DeadLetterQueue", () => {
    it("should add and retrieve entries", () => {
      const envelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 3,
        maxRetries: 3,
      };

      dlq.add(envelope, "Handler failed");
      const entries = dlq.getAll();

      expect(entries).toHaveLength(1);
      expect(entries[0].reason).toBe("Handler failed");
      expect(entries[0].retries).toBe(3);
    });

    it("should filter by type", () => {
      const envelope1: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "event.a",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      const envelope2: EventEnvelope = {
        id: "2",
        timestamp: new Date(),
        source: "test",
        type: "event.b",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-2" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      dlq.add(envelope1, "Failed");
      dlq.add(envelope2, "Failed");

      const typeA = dlq.getByType("event.a");
      expect(typeA).toHaveLength(1);
      expect(typeA[0].envelope.type).toBe("event.a");
    });
  });

  describe("RetryPolicyResolver", () => {
    it("should return default policy for unknown event", () => {
      const envelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "unknown.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      const policy = retryPolicy.resolve(envelope);
      expect(policy.maxRetries).toBe(3);
    });

    it("should return custom policy for registered event", () => {
      retryPolicy.register("custom.event", {
        maxRetries: 5,
        backoff: "linear",
        delayMs: 200,
      });

      const envelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "custom.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 5,
      };

      const policy = retryPolicy.resolve(envelope);
      expect(policy.maxRetries).toBe(5);
      expect(policy.backoff).toBe("linear");
    });
  });

  describe("EventBus", () => {
    it("should publish and deliver events", async () => {
      const handler = vi.fn();
      eventBus.subscribe("test.event", handler);

      const envelope = await eventBus.publish("test.event", "test-source", { data: 1 });
      expect(envelope.type).toBe("test.event");
      expect(envelope.source).toBe("test-source");
      expect(handler).toHaveBeenCalledTimes(1);
    });

    it("should not deliver to unknown event types", async () => {
      const handler = vi.fn();
      eventBus.subscribe("other.event", handler);

      await eventBus.publish("test.event", "test-source", { data: 1 });
      expect(handler).not.toHaveBeenCalled();
    });

    it("should support unsubscribe", async () => {
      const handler = vi.fn();
      const subscription = eventBus.subscribe("test.event", handler);
      await subscription.unsubscribe();

      await eventBus.publish("test.event", "test-source", { data: 1 });
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("InMemoryReplayStore", () => {
    it("should save and retrieve events", async () => {
      const envelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: { data: 1 },
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      await replayStore.save(envelope);
      const events = await replayStore.getByType("test.event");

      expect(events).toHaveLength(1);
      expect(events[0].id).toBe("1");
    });

    it("should filter by date range", async () => {
      const oldEnvelope: EventEnvelope = {
        id: "1",
        timestamp: new Date(Date.now() - 86400000),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-1" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      const newEnvelope: EventEnvelope = {
        id: "2",
        timestamp: new Date(),
        source: "test",
        type: "test.event",
        version: "1.0.0",
        payload: {},
        metadata: { traceId: "trace-2" },
        priority: "normal",
        retryCount: 0,
        maxRetries: 3,
      };

      await replayStore.save(oldEnvelope);
      await replayStore.save(newEnvelope);

      const from = new Date(Date.now() - 3600000);
      const events = await replayStore.getByType("test.event", from);
      expect(events).toHaveLength(1);
      expect(events[0].id).toBe("2");
    });
  });

  describe("EventRegistry", () => {
    let registry: EventRegistry;

    beforeEach(() => {
      registry = new EventRegistry();
    });

    it("should register and retrieve event definitions", () => {
      registry.register({
        type: "market.tick",
        version: "1.0.0",
        name: "Market Tick",
        description: "Raw market tick data",
        category: "market",
        payload: { symbolId: "string", price: "number" },
      });

      const retrieved = registry.get("market.tick", "1.0.0");
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("Market Tick");
    });

    it("should track multiple versions of same event type", () => {
      registry.register({ type: "test.event", version: "1.0.0", name: "Test", description: "Test", category: "system", payload: {} });
      registry.register({ type: "test.event", version: "2.0.0", name: "Test", description: "Test", category: "system", payload: {} });

      expect(registry.getVersions("test.event")).toContain("1.0.0");
      expect(registry.getVersions("test.event")).toContain("2.0.0");
    });

    it("should check compatibility for same major version", () => {
      registry.register({ type: "test.event", version: "1.0.0", name: "Test", description: "Test", category: "system", payload: {} });
      registry.register({ type: "test.event", version: "1.1.0", name: "Test", description: "Test", category: "system", payload: {} });

      expect(registry.checkCompatibility("test.event", "1.0.0", "1.1.0")).toBe("compatible");
      expect(registry.checkCompatibility("test.event", "1.1.0", "1.0.0")).toBe("compatible");
    });

    it("should detect incompatible versions", () => {
      registry.register({ type: "test.event", version: "1.0.0", name: "Test", description: "Test", category: "system", payload: {} });
      registry.register({ type: "test.event", version: "2.0.0", name: "Test", description: "Test", category: "system", payload: {} });

      expect(registry.checkCompatibility("test.event", "1.0.0", "2.0.0")).toBe("incompatible");
    });

    it("should deprecate events", () => {
      registry.register({ type: "old.event", version: "1.0.0", name: "Old", description: "Old", category: "system", payload: {} });

      expect(registry.deprecate("old.event", "1.0.0", "Use new.event instead")).toBe(true);
      expect(registry.isDeprecated("old.event", "1.0.0")).toBe(true);
    });

    it("should return latest events per type", () => {
      registry.register({ type: "a.event", version: "1.0.0", name: "A1", description: "A", category: "system", payload: {} });
      registry.register({ type: "a.event", version: "2.0.0", name: "A2", description: "A", category: "system", payload: {} });
      registry.register({ type: "b.event", version: "1.0.0", name: "B", description: "B", category: "system", payload: {} });

      const latest = registry.getLatest();
      expect(latest.filter((e) => e.type.startsWith("a.event"))).toHaveLength(1);
      expect(latest.filter((e) => e.type.startsWith("b.event"))).toHaveLength(1);
    });
  });
});
