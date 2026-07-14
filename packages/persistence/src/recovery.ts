import { createLogger } from "@enaltrading/logger";
import { DatabaseConnection } from "@enaltrading/database";
import { SagaStore } from "./saga-store";
import { EventStore } from "./event-store";
import { DurableQueue } from "./durable-queue";

const logger = createLogger({ name: "persistence:recovery" });

export interface RecoveryResult {
  recoveredSagas: number;
  recoveredEvents: number;
  failedRecoveries: number;
  durationMs: number;
}

export class RecoveryService {
  constructor(
    private db: DatabaseConnection,
    private sagaStore: SagaStore,
    private eventStore: EventStore,
    private durableQueue: DurableQueue
  ) {}

  async recover(): Promise<RecoveryResult> {
    const startTime = Date.now();
    let recoveredSagas = 0;
    let recoveredEvents = 0;
    let failedRecoveries = 0;

    try {
      const runningSagas = await this.sagaStore.listRunningSagas();
      const pendingSagas = await this.sagaStore.listPendingSagas();

      for (const saga of [...runningSagas, ...pendingSagas]) {
        try {
          const events = await this.sagaStore.getSagaEvents(saga.id);
          if (events.length === 0) {
            await this.sagaStore.updateSagaStatus(saga.id, "failed", "No events found during recovery");
            failedRecoveries++;
            continue;
          }
          recoveredSagas++;
        } catch (error) {
          logger.error("Failed to recover saga", { sagaId: saga.id, error });
          failedRecoveries++;
        }
      }

      const unprocessedEvents = await this.eventStore.getUnprocessed(1000);
      for (const event of unprocessedEvents) {
        try {
          await this.durableQueue.enqueue(event.type, event.payload, event.metadata);
          await this.eventStore.markProcessed(event.id);
          recoveredEvents++;
        } catch (error) {
          logger.error("Failed to recover event", { eventId: event.id, error });
          failedRecoveries++;
        }
      }

      const durationMs = Date.now() - startTime;
      logger.info("Recovery completed", { recoveredSagas, recoveredEvents, failedRecoveries, durationMs });

      return { recoveredSagas, recoveredEvents, failedRecoveries, durationMs };
    } catch (error) {
      logger.error("Recovery service failed", { error });
      throw error;
    }
  }

  async healthCheck(): Promise<{ healthy: boolean; details: Record<string, unknown> }> {
    try {
      const sagaCount = (await this.sagaStore.listRunningSagas()).length;
      const eventCount = (await this.eventStore.getUnprocessed(1)).length;

      return {
        healthy: true,
        details: {
          runningSagas: sagaCount,
          pendingEvents: eventCount,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      logger.error("Recovery health check failed", { error });
      return {
        healthy: false,
        details: {
          error: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      };
    }
  }
}
