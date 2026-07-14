import { Workflow, WorkflowStep, WorkflowStatus, AutomationEvent, AutomationEventType, ExecutionContext } from "@enaltrading/types";

export interface StepResult {
  stepId: string;
  success: boolean;
  output: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export interface WorkflowExecutionResult {
  workflowId: string;
  status: WorkflowStatus;
  steps: StepResult[];
  error?: string;
  stepEvents?: Array<{ type: AutomationEventType; payload: Record<string, unknown> }>;
}

export function createWorkflowEvent(workflow: Workflow, eventType: AutomationEventType, payload: Record<string, unknown> = {}): AutomationEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "automation",
    type: eventType,
    version: "1.0.0",
    payload: { workflowId: workflow.id, workflowName: workflow.name, ...payload },
    metadata: {
      traceId: workflow.context.traceId,
      correlationId: workflow.context.correlationId,
      idempotencyKey: workflow.context.idempotencyKey,
      strategyId: workflow.context.strategyId,
      workflowId: workflow.id,
      userId: workflow.context.userId,
      sessionId: workflow.context.sessionId,
      initiatedBy: workflow.context.initiatedBy,
    },
  };
}

export async function executeWorkflow(workflow: Workflow): Promise<WorkflowExecutionResult> {
  const steps: StepResult[] = [];
  const stepEvents: Array<{ type: AutomationEventType; payload: Record<string, unknown> }> = [];
  const context: Record<string, unknown> = { ...workflow.context };

  for (const step of workflow.steps) {
    const startTime = Date.now();
    try {
      const output = await executeStep(step, context);
      steps.push({
        stepId: step.id,
        success: true,
        output,
        durationMs: Date.now() - startTime,
      });
      stepEvents.push({ type: "automation.workflow.step.completed", payload: { stepId: step.id, workflowId: workflow.id } });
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
      stepEvents.push({ type: "automation.workflow.step.failed", payload: { stepId: step.id, workflowId: workflow.id, error: steps[steps.length - 1].error } });
      if (step.onError) {
        const compensationStep = workflow.steps.find((s) => s.id === step.onError);
        if (compensationStep) {
          await executeStep(compensationStep, context);
          stepEvents.push({ type: "automation.workflow.compensated", payload: { workflowId: workflow.id, stepId: compensationStep.id } });
        }
      }
      return {
        workflowId: workflow.id,
        status: "failed",
        steps,
        error: steps[steps.length - 1].error,
        stepEvents,
      };
    }
  }

  return {
    workflowId: workflow.id,
    status: "completed",
    steps,
    stepEvents,
  };
}

async function executeStep(step: WorkflowStep, context: Record<string, unknown>): Promise<Record<string, unknown>> {
  switch (step.type) {
    case "condition":
      return evaluateWorkflowCondition(step, context);
    case "action":
      return executeWorkflowAction(step, context);
    case "delay":
      return executeDelay(step, context);
    case "parallel":
      return executeParallel(step, context);
    default:
      return executeGenericStep(step, context);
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

async function executeDelay(step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  const delayMs = (step.config.delayMs as number) || 0;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return { delayMs, result: "completed" };
}

async function executeParallel(_step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  return { result: "parallel_executed" };
}

async function executeGenericStep(step: WorkflowStep, _context: Record<string, unknown>): Promise<Record<string, unknown>> {
  return { stepId: step.id, type: step.type, config: step.config, result: "executed" };
}
