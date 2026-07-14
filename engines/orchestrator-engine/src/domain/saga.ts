import { Saga, SagaStep, SagaStatus, SagaExecutionResult, CompensationResult, OrchestratorEvent, OrchestratorEventType } from "@enaltrading/types";

export function createSagaEvent(saga: Saga, eventType: OrchestratorEventType, payload: Record<string, unknown> = {}): OrchestratorEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "orchestrator",
    type: eventType,
    version: "1.0.0",
    payload: { sagaId: saga.id, sagaName: saga.name, ...payload },
    metadata: {
      traceId: saga.context.traceId,
      correlationId: saga.context.correlationId,
      idempotencyKey: saga.context.idempotencyKey,
      sagaId: saga.id,
      workflowId: saga.context.workflowId,
      userId: saga.context.userId,
      sessionId: saga.context.sessionId,
      initiatedBy: saga.context.initiatedBy,
    },
  };
}

export async function executeSaga(saga: Saga): Promise<SagaExecutionResult> {
  const completedSteps: string[] = [];
  let currentSaga = { ...saga, status: "running" as SagaStatus };

  for (let i = 0; i < currentSaga.steps.length; i++) {
    const step = currentSaga.steps[i];
    try {
      await executeStep(step);
      completedSteps.push(step.id);
      currentSaga = {
        ...currentSaga,
        currentStepIndex: i + 1,
        updatedAt: new Date(),
      };
    } catch (error) {
      const failedStep = step.id;
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      
      if (step.compensation) {
        const compensationResult = await compensateStep(step);
        return {
          sagaId: saga.id,
          status: "compensated",
          completedSteps: completedSteps.length,
          failedStep,
          compensationResult,
          error: errorMessage,
        };
      }
      
      return {
        sagaId: saga.id,
        status: "failed",
        completedSteps: completedSteps.length,
        failedStep,
        error: errorMessage,
      };
    }
  }

  return {
    sagaId: saga.id,
    status: "completed",
    completedSteps: completedSteps.length,
  };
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
      throw new Error(`Unknown engine: ${step.engine}`);
  }
}

async function executeExecutionStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "place_order") {
    return { result: "order_placed", orderId: `order-${Date.now()}` };
  }
  if (action === "cancel_order") {
    return { result: "order_cancelled", orderId: step.params.orderId };
  }
  throw new Error(`Unknown execution action: ${action}`);
}

async function executePortfolioStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "update_position") {
    return { result: "position_updated", positionId: step.params.positionId };
  }
  throw new Error(`Unknown portfolio action: ${action}`);
}

async function executeRiskStep(step: SagaStep): Promise<Record<string, unknown>> {
  const action = step.action;
  if (action === "validate_order") {
    return { result: "validated", approved: true };
  }
  throw new Error(`Unknown risk action: ${action}`);
}

async function compensateStep(step: SagaStep): Promise<CompensationResult> {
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

export function canRetryStep(step: SagaStep, attempt: number): boolean {
  if (!step.retry) return false;
  return attempt < step.retry.maxAttempts;
}

export function calculateStepBackoff(step: SagaStep, attempt: number): number {
  if (!step.retry) return 0;
  const { backoff, delayMs } = step.retry;
  if (backoff === "exponential") {
    return delayMs * Math.pow(2, attempt - 1);
  }
  return delayMs * attempt;
}
