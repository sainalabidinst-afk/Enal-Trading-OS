import { Workflow, WorkflowStep, WorkflowStatus, OrchestratorEvent, OrchestratorEventType, ExecutionContext } from "@enaltrading/types";

export interface WorkflowExecutionResult {
  workflowId: string;
  status: WorkflowStatus;
  steps: WorkflowStepResult[];
  error?: string;
}

export interface WorkflowStepResult {
  stepId: string;
  success: boolean;
  output: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export function createWorkflowEvent(workflow: Workflow, eventType: OrchestratorEventType, payload: Record<string, unknown> = {}): OrchestratorEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "orchestrator",
    type: eventType,
    version: "1.0.0",
    payload: { workflowId: workflow.id, workflowName: workflow.name, ...payload },
    metadata: {
      traceId: workflow.context.traceId,
      correlationId: workflow.context.correlationId,
      idempotencyKey: workflow.context.idempotencyKey,
      workflowId: workflow.id,
      userId: workflow.context.userId,
      sessionId: workflow.context.sessionId,
      initiatedBy: workflow.context.initiatedBy,
    },
  };
}

export async function orchestrateWorkflow(workflow: Workflow): Promise<WorkflowExecutionResult> {
  const steps: WorkflowStepResult[] = [];
  const context: Record<string, unknown> = { ...workflow.context };

  for (const step of workflow.steps) {
    const startTime = Date.now();
    try {
      const output = await executeWorkflowStep(step, context);
      steps.push({
        stepId: step.id,
        success: true,
        output,
        durationMs: Date.now() - startTime,
      });
      if (step.next) {
        (context as Record<string, unknown>)[`step.${step.id}`] = output;
      }
    } catch (error) {
      steps.push({
        stepId: step.id,
        success: false,
        output: {},
        error: error instanceof Error ? error.message : "Unknown error",
        durationMs: Date.now() - startTime,
      });
      if (step.onError) {
        const compensationStep = workflow.steps.find((s) => s.id === step.onError);
        if (compensationStep) {
          await executeWorkflowStep(compensationStep, context);
        }
      }
      return {
        workflowId: workflow.id,
        status: "failed",
        steps,
        error: steps[steps.length - 1].error,
      };
    }
  }

  return {
    workflowId: workflow.id,
    status: "completed",
    steps,
  };
}

async function executeWorkflowStep(step: WorkflowStep, context: Record<string, unknown>): Promise<Record<string, unknown>> {
  switch (step.type) {
    case "condition":
      return evaluateWorkflowCondition(step, context);
    case "action":
      return executeWorkflowAction(step, context);
    case "saga":
      return executeSagaStep(step, context);
    case "delay":
      return executeDelay(step, context);
    default:
      return { stepId: step.id, type: step.type, result: "executed" };
  }
}

function evaluateWorkflowCondition(step: WorkflowStep, context: Record<string, unknown>): Record<string, unknown> {
  const expression = step.config.expression as string | undefined;
  if (!expression) {
    return { result: true };
  }
  try {
    const sanitized = expression.replace(/[^a-zA-Z0-9_.\s+\-*/()<>=!&|]+/g, "");
    const fn = new Function(...Object.keys(context), `return ${sanitized};`);
    const result = fn(...Object.values(context));
    return { result: Boolean(result) };
  } catch {
    return { result: false };
  }
}

async function executeWorkflowAction(step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  const actionType = step.config.actionType as string | undefined;
  const params = (step.config.params || {}) as Record<string, unknown>;
  return { actionType, params, result: "executed" };
}

async function executeSagaStep(step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  const sagaId = step.config.sagaId as string | undefined;
  return { sagaId, result: "saga_started" };
}

async function executeDelay(step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  const delayMs = (step.config.delayMs as number) || 0;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return { delayMs, result: "completed" };
}
