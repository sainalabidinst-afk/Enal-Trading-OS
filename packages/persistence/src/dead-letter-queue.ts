import { createLogger } from "@enaltrading/logger";
import { DatabaseConnection } from "@enaltrading/database";

const logger = createLogger({ name: "persistence:dlq" });

export interface DeadLetterEntry {
  id: string;
  originalEventId?: string;
  type: string;
  source: string;
  payload: Record<string, unknown>;
  metadata: Record<string, unknown>;
  error: string;
  retryCount: number;
  resolved: boolean;
  resolvedAt?: Date;
  timestamp: Date;
}

export class DeadLetterQueue {
  constructor(private db: DatabaseConnection) {}

  async add(entry: Omit<DeadLetterEntry, "id" | "resolved" | "resolvedAt" | "timestamp">): Promise<DeadLetterEntry> {
    const result = await this.db.orchestrator.addToDeadLetterQueue({
      id: `dlq-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      ...entry,
      resolved: false,
      timestamp: new Date(),
    });
    return {
      ...result,
      resolved: result.resolved ?? false,
    };
  }

  async getUnresolved(limit = 100): Promise<DeadLetterEntry[]> {
    const entries = await this.db.orchestrator.getDeadLetterQueue(false);
    return entries.map((entry: any) => ({
      ...entry,
      resolved: entry.resolved ?? false,
    }));
  }

  async resolve(id: string): Promise<DeadLetterEntry | undefined> {
    const result = await this.db.orchestrator.resolveDeadLetterEntry(id);
    if (!result) return undefined;
    return {
      ...result,
      resolved: result.resolved ?? true,
      resolvedAt: result.resolvedAt,
    };
  }

  async getAll(limit = 1000): Promise<DeadLetterEntry[]> {
    const entries = await this.db.orchestrator.getDeadLetterQueue(undefined);
    return entries.slice(0, limit).map((entry: any) => ({
      ...entry,
      resolved: entry.resolved ?? false,
    }));
  }
}
