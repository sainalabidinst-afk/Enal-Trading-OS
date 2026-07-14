import { ExecutionEvent, AutomationEvent, AutomationEventType } from "@enaltrading/types";

export interface ExecutionConsumer {
  onExecutionEvent(handler: (event: ExecutionEvent) => void): () => void;
  consume(event: ExecutionEvent): AutomationEvent | null;
}

export function createExecutionConsumer(): ExecutionConsumer {
  const handlers: ((event: ExecutionEvent) => void)[] = [];

  return {
    onExecutionEvent(handler: (event: ExecutionEvent) => void): () => void {
      handlers.push(handler);
      return () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) {
          handlers.splice(index, 1);
        }
      };
    },
    consume(event: ExecutionEvent): AutomationEvent | null {
      const automationEvent = createAutomationEventFromExecution(event);
      if (automationEvent) {
        for (const handler of handlers) {
          handler(event);
        }
      }
      return automationEvent;
    },
  };
}

export function createAutomationEventFromExecution(event: ExecutionEvent): AutomationEvent | null {
  const automationType = mapExecutionToAutomationEvent(event.type);
  if (!automationType) {
    return null;
  }

  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "automation",
    type: automationType,
    version: "1.0.0",
    payload: { ...event.payload, executionEventId: event.id },
    metadata: {
      traceId: event.metadata.traceId,
      correlationId: event.metadata.correlationId,
      idempotencyKey: event.metadata.idempotencyKey,
      strategyId: event.metadata.strategyId,
      workflowId: event.metadata.workflowId,
      taskId: event.metadata.taskId,
      userId: event.metadata.userId,
      sessionId: event.metadata.sessionId,
      initiatedBy: event.metadata.initiatedBy,
    },
  };
}

function mapExecutionToAutomationEvent(type: string): AutomationEventType | null {
  switch (type) {
    case "execution.order.accepted":
      return "automation.workflow.step.completed";
    case "execution.order.filled":
      return "automation.workflow.step.completed";
    case "execution.order.rejected":
      return "automation.workflow.step.failed";
    case "execution.order.cancelled":
      return "automation.workflow.compensated";
    case "execution.order.expired":
      return "automation.workflow.step.failed";
    case "execution.fill.received":
      return "automation.workflow.step.completed";
    default:
      return null;
  }
}
