import { createLogger } from "@enaltrading/logger";
import { DatabaseConnection } from "@enaltrading/database";

const logger = createLogger({ name: "persistence:durable-queue" });

export interface QueueMessage<T = Record<string, unknown>> {
  id: string;
  type: string;
  payload: T;
  metadata: Record<string, unknown>;
  retryCount: number;
  scheduledAt?: Date;
}

export class DurableQueue {
  constructor(private db: DatabaseConnection, private queueName = "default") {}

  async enqueue<T>(type: string, payload: T, metadata: Record<string, unknown> = {}): Promise<QueueMessage<T>> {
    const entry = await this.db.orchestrator.appendEvent({
      id: `queue-${this.queueName}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type,
      source: `queue:${this.queueName}`,
      payload: payload as any,
      metadata,
      processed: false,
      retryCount: 0,
      timestamp: new Date(),
    });
    return {
      id: entry.id,
      type: entry.type,
      payload: payload,
      metadata,
      retryCount: 0,
    };
  }

  async dequeue<T = Record<string, unknown>>(limit = 10): Promise<QueueMessage<T>[]> {
    const events = await this.db.orchestrator.getUnprocessedEvents(limit);
    return events.map((e) => ({
      id: e.id,
      type: e.type,
      payload: e.payload as T,
      metadata: e.metadata,
      retryCount: e.retryCount,
    }));
  }

  async ack(messageId: string): Promise<void> {
    await this.db.orchestrator.markEventProcessed(messageId);
  }

  async nack(messageId: string, error: string): Promise<void> {
    await this.db.orchestrator.addToDeadLetterQueue({
      id: `dlq-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      originalEventId: messageId,
      type: "nack",
      source: `queue:${this.queueName}`,
      payload: {},
      metadata: {},
      error,
      retryCount: 0,
      resolved: false,
      timestamp: new Date(),
    });
    await this.db.orchestrator.markEventProcessed(messageId);
  }

  async retry(messageId: string): Promise<void> {
    const existing = await this.db.orchestrator.getEventById(messageId);
    const currentRetryCount = existing?.retryCount ?? 0;
    await this.db.orchestrator.markEventProcessed(messageId);
    await this.db.orchestrator.appendEvent({
      id: `queue-${this.queueName}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type: "queue.retry",
      source: `queue:${this.queueName}`,
      payload: { originalMessageId: messageId },
      metadata: {},
      processed: false,
      retryCount: currentRetryCount + 1,
      timestamp: new Date(),
    });
  }
}
