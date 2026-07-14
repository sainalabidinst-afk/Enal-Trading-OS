import { createLogger } from "@enaltrading/logger";
import { DatabaseConnection } from "@enaltrading/database";
import { Saga, SagaStatus } from "@enaltrading/types";

const logger = createLogger({ name: "persistence:saga-store" });

export interface SagaStoreOptions {
  maxRetries?: number;
  retryDelayMs?: number;
}

export class SagaStore {
  constructor(private db: DatabaseConnection, private options: SagaStoreOptions = {}) {}

  async saveSaga(saga: Saga): Promise<Saga> {
    try {
      const existing = await this.db.orchestrator.getSaga(saga.id);
      if (existing) {
        return this.db.orchestrator.updateSaga(saga.id, saga);
      }
      return this.db.orchestrator.createSaga({
        id: saga.id,
        name: saga.name,
        description: saga.description,
        status: saga.status,
        steps: saga.steps,
        currentStepIndex: saga.currentStepIndex,
        context: saga.context,
        completedAt: saga.completedAt,
        error: saga.error,
        metadata: saga.metadata,
      });
    } catch (error) {
      logger.error("Failed to save saga", { sagaId: saga.id, error });
      throw error;
    }
  }

  async getSaga(sagaId: string): Promise<Saga | undefined> {
    return this.db.orchestrator.getSaga(sagaId);
  }

  async updateSagaStatus(sagaId: string, status: SagaStatus, error?: string): Promise<Saga | undefined> {
    const updates: any = { status };
    if (error) updates.error = error;
    if (status === "completed" || status === "compensated") {
      updates.completedAt = new Date();
    }
    return this.db.orchestrator.updateSaga(sagaId, updates);
  }

  async appendSagaEvent(sagaId: string, event: { type: string; payload: Record<string, unknown>; metadata: Record<string, unknown> }): Promise<void> {
    await this.db.orchestrator.createSagaEvent({
      id: `saga-event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      sagaId,
      type: event.type,
      payload: event.payload,
      metadata: event.metadata,
      timestamp: new Date(),
    });
  }

  async getSagaEvents(sagaId: string): Promise<any[]> {
    return this.db.orchestrator.getSagaEvents(sagaId);
  }

  async listRunningSagas(): Promise<Saga[]> {
    return this.db.orchestrator.listSagas("running");
  }

  async listPendingSagas(): Promise<Saga[]> {
    return this.db.orchestrator.listSagas("pending");
  }
}
