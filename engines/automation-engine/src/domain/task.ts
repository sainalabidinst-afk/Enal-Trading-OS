import { Task, TaskStatus, AutomationEvent, AutomationEventType } from "@enaltrading/types";

export interface TaskResult {
  taskId: string;
  status: TaskStatus;
  output: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export function createTaskEvent(task: Task, eventType: AutomationEventType, payload: Record<string, unknown> = {}): AutomationEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "automation",
    type: eventType,
    version: "1.0.0",
    payload: { taskId: task.id, taskName: task.name, ...payload },
    metadata: {
      traceId: task.context.traceId,
      correlationId: task.context.correlationId,
      idempotencyKey: task.context.idempotencyKey,
      strategyId: task.strategyId,
      workflowId: task.workflowId,
      taskId: task.id,
      userId: task.context.userId,
      sessionId: task.context.sessionId,
      initiatedBy: task.context.initiatedBy,
    },
  };
}

export function canRetry(task: Task): boolean {
  return task.attempt < task.maxAttempts && task.status === "failed";
}

export function calculateBackoff(attempt: number, backoff: "linear" | "exponential", baseDelayMs: number): number {
  if (backoff === "exponential") {
    return baseDelayMs * Math.pow(2, attempt - 1);
  }
  return baseDelayMs * attempt;
}

export function updateTaskStatus(task: Task, status: TaskStatus, error?: string): Task {
  const now = new Date();
  const updated: Task = { ...task, status, error, updatedAt: now };

  switch (status) {
    case "running":
      updated.startedAt = now;
      break;
    case "completed":
    case "failed":
    case "timeout":
    case "cancelled":
      updated.completedAt = now;
      break;
    case "retrying":
      updated.attempt += 1;
      break;
    default:
      break;
  }

  return updated;
}
