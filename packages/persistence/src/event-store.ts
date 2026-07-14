import { createLogger } from "@enaltrading/logger";
import { DatabaseConnection } from "@enaltrading/database";

const logger = createLogger({ name: "persistence:event-store" });

export interface EventStoreEntry {
  id: string;
  type: string;
  source: string;
  payload: Record<string, unknown>;
  metadata: Record<string, unknown>;
  processed: boolean;
  processedAt?: Date;
  retryCount: number;
  timestamp: Date;
}

export class EventStore {
  constructor(private db: DatabaseConnection) {}

  async append(event: Omit<EventStoreEntry, "id" | "processed" | "processedAt" | "retryCount" | "timestamp">): Promise<EventStoreEntry> {
    const entry = await this.db.orchestrator.appendEvent({
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      ...event,
      processed: false,
      retryCount: 0,
      timestamp: new Date(),
    });
    return {
      ...entry,
      processed: entry.processed ?? false,
    };
  }

  async getUnprocessed(limit = 100): Promise<EventStoreEntry[]> {
    const rows = await this.db.orchestrator.getUnprocessedEvents(limit);
    return rows.map((row: any) => ({
      ...row,
      processed: row.processed ?? false,
    }));
  }

  async markProcessed(id: string): Promise<void> {
    await this.db.orchestrator.markEventProcessed(id);
  }

  async getProcessedEvents(type?: string, source?: string, limit = 1000): Promise<EventStoreEntry[]> {
    const rows = await this.db.orchestrator.getProcessedEvents(type, source, limit);
    return rows.map((row: any) => ({
      ...row,
      processed: true,
    }));
  }
}
