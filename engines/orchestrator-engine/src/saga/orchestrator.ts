import { Saga, SagaStatus, SagaStep, OrchestratorEvent, OrchestratorEventType, ExecutionContext } from "@enaltrading/types";
import { executeSaga, createSagaEvent, canRetryStep, calculateStepBackoff } from "../domain/saga";

export interface SagaManager {
  startSaga(saga: Saga): Promise<Saga>;
  getSaga(sagaId: string): Saga | undefined;
  retrySagaStep(sagaId: string, stepIndex: number): Promise<Saga>;
  compensateSaga(sagaId: string): Promise<Saga>;
  listSagas(): Saga[];
}

export function createSagaManager(): SagaManager {
  const sagas: Map<string, Saga> = new Map();

  return {
    async startSaga(saga: Saga): Promise<Saga> {
      sagas.set(saga.id, saga);
      const event = createSagaEvent(saga, "orchestrator.saga.started", { stepCount: saga.steps.length });
      emit(event);
      const result = await executeSaga(saga);
      const updated: Saga = { ...saga, status: result.status, updatedAt: new Date() };
      if (result.status === "completed") {
        updated.completedAt = new Date();
        emit(createSagaEvent(updated, "orchestrator.saga.completed", { completedSteps: result.completedSteps }));
      } else if (result.status === "failed") {
        updated.error = result.error;
        emit(createSagaEvent(updated, "orchestrator.saga.step.failed", { failedStep: result.failedStep, error: result.error }));
      } else if (result.status === "compensated") {
        updated.error = result.error;
        emit(createSagaEvent(updated, "orchestrator.saga.compensated", { failedStep: result.failedStep, compensationResult: result.compensationResult }));
      }
      sagas.set(saga.id, updated);
      return updated;
    },

    getSaga(sagaId: string): Saga | undefined {
      return sagas.get(sagaId);
    },

    async retrySagaStep(sagaId: string, stepIndex: number): Promise<Saga> {
      const saga = sagas.get(sagaId);
      if (!saga) {
        throw new Error(`Saga not found: ${sagaId}`);
      }
      const step = saga.steps[stepIndex];
      if (!step) {
        throw new Error(`Step not found: ${stepIndex}`);
      }
      if (!canRetryStep(step, 1)) {
        throw new Error(`Step cannot be retried: ${step.id}`);
      }
      const backoffMs = calculateStepBackoff(step, 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
      const result = await executeSaga(saga);
      const updated: Saga = { ...saga, status: result.status, updatedAt: new Date() };
      sagas.set(sagaId, updated);
      return updated;
    },

    async compensateSaga(sagaId: string): Promise<Saga> {
      const saga = sagas.get(sagaId);
      if (!saga) {
        throw new Error(`Saga not found: ${sagaId}`);
      }
      const compensationResults = [];
      for (let i = saga.steps.length - 1; i >= 0; i--) {
        const step = saga.steps[i];
        if (step.compensation) {
          const result = await compensateStep(step);
          compensationResults.push(result);
        }
      }
      const updated: Saga = { ...saga, status: "compensated", updatedAt: new Date() };
      sagas.set(sagaId, updated);
      emit(createSagaEvent(updated, "orchestrator.saga.compensated", { compensationResults }));
      return updated;
    },

    listSagas(): Saga[] {
      return Array.from(sagas.values());
    },
  };
}

function emit(event: OrchestratorEvent): void {
  console.log("[Orchestrator Event]", event.type, event.payload);
}

async function compensateStep(step: SagaStep): Promise<{ success: boolean; stepId: string; error?: string; timestamp: Date }> {
  if (!step.compensation) {
    return {
      success: false,
      stepId: step.id,
      error: "No compensation defined",
      timestamp: new Date(),
    };
  }
  try {
    await executeStep({
      ...step,
      action: step.compensation.action,
      params: step.compensation.params,
    });
    return {
      success: true,
      stepId: step.id,
      timestamp: new Date(),
    };
  } catch (error) {
    return {
      success: false,
      stepId: step.id,
      error: error instanceof Error ? error.message : "Compensation failed",
      timestamp: new Date(),
    };
  }
}

async function executeStep(step: SagaStep): Promise<Record<string, unknown>> {
  switch (step.engine) {
    case "execution":
      return executeExecutionStep(step);
    case "portfolio":
      return executePortfolioStep(step);
    case "risk":
      return executeRiskStep(step);
    default:
      return { result: "executed", engine: step.engine };
  }
}

function executeExecutionStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "place_order") {
    return Promise.resolve({ result: "order_placed", orderId: `order-${Date.now()}` });
  }
  if (action === "cancel_order") {
    return Promise.resolve({ result: "order_cancelled", orderId: step.params.orderId });
  }
  return Promise.resolve({ result: "executed", action });
}

function executePortfolioStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "update_position") {
    return Promise.resolve({ result: "position_updated", positionId: step.params.positionId });
  }
  return Promise.resolve({ result: "executed", action });
}

function executeRiskStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "validate_order") {
    return Promise.resolve({ result: "validated", approved: true });
  }
  return Promise.resolve({ result: "executed", action });
}
