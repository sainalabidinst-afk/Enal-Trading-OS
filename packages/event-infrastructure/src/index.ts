/**
 * Enal Trading OS — Event Infrastructure
 *
 * Provides:
 * - Event Envelope
 * - Event Bus
 * - Publisher / Subscriber
 * - Schema Registry
 * - Event Registry
 * - Dead Letter Queue
 * - Retry Policy
 * - Event Validation
 * - Replay Support
 */

import { createLogger } from "@enaltrading/logger";

// ============================================================================
// Event Registry
// ============================================================================

export interface EventDefinition {
    type: string;
    version: string;
    name: string;
    description: string;
    category: "market" | "portfolio" | "risk" | "execution" | "automation" | "ai" | "system";
    payload: Record<string, unknown>;
    schemaRef?: string;
    deprecated?: boolean;
    deprecationMessage?: string;
    migrationPath?: string;
    compatibility?: "backward" | "forward" | "breaking";
    status?: "draft" | "active" | "deprecated" | "removed";
}

export class EventRegistry {
    private readonly events = new Map<string, EventDefinition>();
    private readonly versions = new Map<string, string[]>();
    private readonly logger = createLogger({ name: "event-infrastructure:event-registry" });

    register(definition: EventDefinition): void {
        const key = `${definition.type}:${definition.version}`;
        this.events.set(key, definition);
        
        const typeVersions = this.versions.get(definition.type) || [];
        if (!typeVersions.includes(definition.version)) {
            typeVersions.push(definition.version);
        }
        this.versions.set(definition.type, typeVersions);
        
        this.logger.info("Event registered", { type: definition.type, version: definition.version });
    }

    get(type: string, version?: string): EventDefinition | undefined {
        if (version) {
            return this.events.get(`${type}:${version}`);
        }
        return Array.from(this.events.values()).find((e) => e.type === type);
    }

    getByCategory(category: string): EventDefinition[] {
        return Array.from(this.events.values()).filter((e) => e.category === category);
    }

    getAll(): EventDefinition[] {
        return Array.from(this.events.values());
    }

    exists(type: string, version: string): boolean {
        return this.events.has(`${type}:${version}`);
    }

    getVersions(type: string): string[] {
        return [...(this.versions.get(type) || [])];
    }

    checkCompatibility(eventType: string, consumerVersion: string, producerVersion: string): "compatible" | "incompatible" | "unknown" {
        const versions = this.versions.get(eventType) || [];
        
        if (!versions.length) return "unknown";
        
        const semver = (v: string) => v.split(".").map(Number);
        const [cvMajor] = semver(consumerVersion);
        const [pvMajor] = semver(producerVersion);
        
        if (cvMajor === pvMajor) return "compatible";
        return "incompatible";
    }

    deprecate(type: string, version: string, message: string, migrationPath?: string): boolean {
        const key = `${type}:${version}`;
        const event = this.events.get(key);
        if (!event) return false;
        
        event.deprecated = true;
        event.deprecationMessage = message;
        event.migrationPath = migrationPath;
        
        this.logger.warn("Event deprecated", { type, version, message });
        return true;
    }

    isDeprecated(type: string, version: string): boolean {
        const key = `${type}:${version}`;
        const event = this.events.get(key);
        return event?.deprecated ?? false;
    }

    getLatest(): EventDefinition[] {
        return Array.from(this.versions.entries())
            .map(([type, versions]) => {
                const latest = versions.sort().pop();
                return this.events.get(`${type}:${latest}`);
            })
            .filter((e): e is EventDefinition => !!e);
    }
}

// ============================================================================
// Types
// ============================================================================

export type EventPriority = "critical" | "high" | "normal" | "low";

export interface EventMetadata {
  traceId: string;
  correlationId?: string;
  userId?: string;
  sessionId?: string;
  initiatedBy?: string;
}

export interface EventEnvelope<T = Record<string, unknown>> {
  id: string;
  timestamp: Date;
  source: string;
  type: string;
  version: string;
  payload: T;
  metadata: EventMetadata;
  priority: EventPriority;
  retryCount: number;
  maxRetries: number;
}

export interface EventHandler<T = Record<string, unknown>> {
  (event: EventEnvelope<T>): Promise<void> | void;
}

export interface Subscription {
  id: string;
  eventType: string;
  handler: EventHandler;
  unsubscribe: () => Promise<void> | void;
}

export interface PublishOptions {
  priority?: EventPriority;
  maxRetries?: number;
  metadata?: Partial<EventMetadata>;
}

export interface DeadLetterEntry {
  envelope: EventEnvelope;
  reason: string;
  failedAt: Date;
  retries: number;
}

// ============================================================================
// Schema Registry
// ============================================================================

export interface EventSchema {
  type: string;
  version: string;
  payloadSchema: Record<string, unknown>;
  requiredFields: string[];
  producer: string;
  consumers: string[];
  retentionDays: number;
  replaySupported: boolean;
  idempotent: boolean;
}

export class SchemaRegistry {
  private readonly schemas = new Map<string, EventSchema>();
  private readonly logger = createLogger({ name: "event-infrastructure:schema-registry" });

  register(schema: EventSchema): void {
    const key = this.getKey(schema.type, schema.version);
    this.schemas.set(key, schema);
    this.logger.info("Schema registered", { type: schema.type, version: schema.version });
  }

  get(type: string, version: string): EventSchema | undefined {
    return this.schemas.get(this.getKey(type, version));
  }

  getAll(): EventSchema[] {
    return Array.from(this.schemas.values());
  }

  validate(envelope: EventEnvelope): boolean {
    const schema = this.get(envelope.type, envelope.version);
    if (!schema) {
      this.logger.warn("Schema not found for event", { type: envelope.type, version: envelope.version });
      return false;
    }

    const payload = envelope.payload as Record<string, unknown>;
    for (const field of schema.requiredFields) {
      if (!(field in payload)) {
        this.logger.warn("Event validation failed: missing required field", { type: envelope.type, field });
        return false;
      }
    }

    return true;
  }

  private getKey(type: string, version: string): string {
    return `${type}:${version}`;
  }
}

// ============================================================================
// Event Validation
// ============================================================================

export class EventValidator {
  private readonly schemaRegistry: SchemaRegistry;

  constructor(schemaRegistry: SchemaRegistry) {
    this.schemaRegistry = schemaRegistry;
  }

  validate(envelope: EventEnvelope): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!envelope.id) errors.push("Missing event id");
    if (!envelope.timestamp) errors.push("Missing event timestamp");
    if (!envelope.source) errors.push("Missing event source");
    if (!envelope.type) errors.push("Missing event type");
    if (!envelope.version) errors.push("Missing event version");
    if (!envelope.payload) errors.push("Missing event payload");
    if (!envelope.metadata?.traceId) errors.push("Missing traceId in metadata");

    const schemaValid = this.schemaRegistry.validate(envelope);
    if (!schemaValid) {
      errors.push("Schema validation failed");
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

// ============================================================================
// Dead Letter Queue
// ============================================================================

export class DeadLetterQueue {
  private readonly entries: DeadLetterEntry[] = [];
  private readonly logger = createLogger({ name: "event-infrastructure:dlq" });
  private readonly maxEntries = 10_000;

  add(envelope: EventEnvelope, reason: string): void {
    if (this.entries.length >= this.maxEntries) {
      this.entries.shift();
    }

    this.entries.push({
      envelope,
      reason,
      failedAt: new Date(),
      retries: envelope.retryCount,
    });

    this.logger.warn("Event moved to DLQ", {
      type: envelope.type,
      id: envelope.id,
      reason,
      retries: envelope.retryCount,
    });
  }

  getAll(): DeadLetterEntry[] {
    return [...this.entries];
  }

  getByType(eventType: string): DeadLetterEntry[] {
    return this.entries.filter((e) => e.envelope.type === eventType);
  }

  clear(): void {
    this.entries.length = 0;
  }
}

// ============================================================================
// Retry Policy
// ============================================================================

export interface RetryPolicy {
  maxRetries: number;
  backoff: "linear" | "exponential";
  delayMs: number;
  maxDelayMs?: number;
}

export class RetryPolicyResolver {
  private readonly defaultPolicy: RetryPolicy = {
    maxRetries: 3,
    backoff: "exponential",
    delayMs: 100,
    maxDelayMs: 5000,
  };

  private readonly policies = new Map<string, RetryPolicy>();

  register(eventType: string, policy: RetryPolicy): void {
    this.policies.set(eventType, policy);
  }

  resolve(envelope: EventEnvelope): RetryPolicy {
    return this.policies.get(envelope.type) ?? this.defaultPolicy;
  }

  getNextDelay(envelope: EventEnvelope): number {
    const policy = this.resolve(envelope);
    const delay =
      policy.backoff === "exponential"
        ? policy.delayMs * Math.pow(2, envelope.retryCount)
        : policy.delayMs * (envelope.retryCount + 1);

    return Math.min(delay, policy.maxDelayMs ?? Number.MAX_SAFE_INTEGER);
  }
}

// ============================================================================
// Event Bus
// ============================================================================

export class EventBus {
  private readonly subscriptions = new Map<string, Set<Subscription>>();
  private readonly logger = createLogger({ name: "event-infrastructure:bus" });
  private readonly validator: EventValidator;
  private readonly dlq: DeadLetterQueue;
  private readonly retryPolicy: RetryPolicyResolver;

  constructor(
    validator: EventValidator,
    dlq: DeadLetterQueue,
    retryPolicy: RetryPolicyResolver,
  ) {
    this.validator = validator;
    this.dlq = dlq;
    this.retryPolicy = retryPolicy;
  }

  async publish<T = Record<string, unknown>>(
    eventType: string,
    source: string,
    payload: T,
    options?: PublishOptions,
  ): Promise<EventEnvelope<T>> {
    const envelope: EventEnvelope<T> = {
      id: options?.metadata?.traceId ?? `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      source,
      type: eventType,
      version: "1.0.0",
      payload,
      metadata: {
        traceId: options?.metadata?.traceId ?? `trace-${Date.now()}`,
        correlationId: options?.metadata?.correlationId,
        userId: options?.metadata?.userId,
        sessionId: options?.metadata?.sessionId,
        initiatedBy: options?.metadata?.initiatedBy,
      },
      priority: options?.priority ?? "normal",
      retryCount: 0,
      maxRetries: options?.maxRetries ?? 3,
    };

    const validation = this.validator.validate(envelope as EventEnvelope);
    if (!validation.valid) {
      this.logger.error("Event validation failed", { type: eventType, errors: validation.errors });
      throw new Error(`Event validation failed: ${validation.errors.join(", ")}`);
    }

    const handlers = this.subscriptions.get(eventType);
    if (!handlers || handlers.size === 0) {
      this.logger.debug("No handlers for event", { type: eventType });
      return envelope;
    }

    for (const subscription of handlers) {
      await this.dispatch(subscription, envelope);
    }

    return envelope;
  }

  subscribe(eventType: string, handler: EventHandler): Subscription {
    const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const subscription: Subscription = {
      id,
      eventType,
      handler,
      unsubscribe: async () => {
        const handlers = this.subscriptions.get(eventType);
        handlers?.delete(subscription);
        this.logger.info("Subscription removed", { id, eventType });
      },
    };

    const handlers = this.subscriptions.get(eventType) ?? new Set<Subscription>();
    handlers.add(subscription);
    this.subscriptions.set(eventType, handlers);

    this.logger.info("Subscription created", { id, eventType, handlers: handlers.size });
    return subscription;
  }

  async replay(eventType: string, events: EventEnvelope[]): Promise<void> {
    this.logger.info("Replaying events", { type: eventType, count: events.length });

    for (const envelope of events) {
      const handlers = this.subscriptions.get(eventType);
      if (!handlers) continue;

      for (const subscription of handlers) {
        await this.dispatch(subscription, envelope);
      }
    }
  }

  private async dispatch(subscription: Subscription, envelope: EventEnvelope): Promise<void> {
    try {
      await subscription.handler(envelope);
    } catch (error) {
      this.logger.error("Event handler failed", {
        subscription: subscription.id,
        eventType: envelope.type,
        eventId: envelope.id,
        error,
      });

      if (envelope.retryCount < envelope.maxRetries) {
        const delay = this.retryPolicy.getNextDelay(envelope);
        this.logger.warn("Retrying event handler", {
          subscription: subscription.id,
          eventType: envelope.type,
          retry: envelope.retryCount + 1,
          delayMs: delay,
        });

        await new Promise((resolve) => setTimeout(resolve, delay));

        const retryEnvelope = {
          ...envelope,
          retryCount: envelope.retryCount + 1,
        };

        await this.dispatch(subscription, retryEnvelope);
      } else {
        this.dlq.add(envelope, `Handler failed after ${envelope.retryCount} retries`);
      }
    }
  }
}

// ============================================================================
// Replay Store
// ============================================================================

export interface ReplayStore {
  save(envelope: EventEnvelope): Promise<void>;
  getByType(eventType: string, from?: Date, to?: Date): Promise<EventEnvelope[]>;
  delete(envelopeId: string): Promise<void>;
}

export class InMemoryReplayStore implements ReplayStore {
  private readonly events: EventEnvelope[] = [];
  private readonly logger = createLogger({ name: "event-infrastructure:replay-store" });

  async save(envelope: EventEnvelope): Promise<void> {
    this.events.push(envelope);
    this.logger.debug("Event saved for replay", { type: envelope.type, id: envelope.id });
  }

  async getByType(eventType: string, from?: Date, to?: Date): Promise<EventEnvelope[]> {
    return this.events.filter((e) => {
      if (e.type !== eventType) return false;
      if (from && e.timestamp < from) return false;
      if (to && e.timestamp > to) return false;
      return true;
    });
  }

  async delete(envelopeId: string): Promise<void> {
    const index = this.events.findIndex((e) => e.id === envelopeId);
    if (index >= 0) {
      this.events.splice(index, 1);
    }
  }
}
