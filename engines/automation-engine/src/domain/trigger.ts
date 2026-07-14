import { Trigger, TriggerType, AutomationEvent, AutomationEventType } from "@enaltrading/types";

export interface TriggerEvaluationResult {
  fired: boolean;
  event?: AutomationEvent;
  reason?: string;
}

export function createTriggerEvent(trigger: Trigger, payload: Record<string, unknown> = {}): AutomationEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "automation",
    type: "automation.trigger.fired",
    version: "1.0.0",
    payload: { triggerId: trigger.id, triggerType: trigger.type, ...payload },
    metadata: {
      traceId: `trigger-${trigger.id}-${Date.now()}`,
    },
  };
}

export function evaluateTrigger(trigger: Trigger, context: Record<string, unknown>): TriggerEvaluationResult {
  if (!trigger.enabled) {
    return { fired: false, reason: "Trigger is disabled" };
  }

  switch (trigger.type) {
    case "manual":
      return { fired: true, event: createTriggerEvent(trigger, { mode: "manual" }) };
    case "cron":
      return evaluateCronTrigger(trigger, context);
    case "market_event":
      return evaluateMarketEventTrigger(trigger, context);
    case "risk_event":
      return evaluateRiskEventTrigger(trigger, context);
    case "webhook":
      return evaluateWebhookTrigger(trigger, context);
    default:
      return { fired: false, reason: `Unknown trigger type: ${trigger.type}` };
  }
}

function evaluateCronTrigger(trigger: Trigger, _context: Record<string, unknown>): TriggerEvaluationResult {
  const cronExpr = trigger.config.schedule as string | undefined;
  if (!cronExpr) {
    return { fired: false, reason: "Missing cron schedule in trigger config" };
  }
  return { fired: true, event: createTriggerEvent(trigger, { schedule: cronExpr }) };
}

function evaluateMarketEventTrigger(trigger: Trigger, context: Record<string, unknown>): TriggerEvaluationResult {
  const eventType = trigger.config.eventType as string | undefined;
  const symbolId = trigger.config.symbolId as string | undefined;
  const incomingEventType = context.eventType as string | undefined;
  const incomingSymbolId = context.symbolId as string | undefined;

  if (!eventType || !symbolId) {
    return { fired: false, reason: "Missing market event configuration" };
  }
  if (incomingEventType !== eventType || incomingSymbolId !== symbolId) {
    return { fired: false, reason: "Market event does not match trigger criteria" };
  }
  return { fired: true, event: createTriggerEvent(trigger, { eventType, symbolId }) };
}

function evaluateRiskEventTrigger(trigger: Trigger, context: Record<string, unknown>): TriggerEvaluationResult {
  const limitType = trigger.config.limitType as string | undefined;
  const incomingLimitType = context.limitType as string | undefined;

  if (!limitType) {
    return { fired: false, reason: "Missing risk event configuration" };
  }
  if (incomingLimitType !== limitType) {
    return { fired: false, reason: "Risk event does not match trigger criteria" };
  }
  return { fired: true, event: createTriggerEvent(trigger, { limitType }) };
}

function evaluateWebhookTrigger(trigger: Trigger, context: Record<string, unknown>): TriggerEvaluationResult {
  const path = trigger.config.path as string | undefined;
  const method = (trigger.config.method as string | undefined)?.toLowerCase() || "post";
  const incomingPath = context.path as string | undefined;
  const incomingMethod = (context.method as string | undefined)?.toLowerCase() || "post";

  if (!path) {
    return { fired: false, reason: "Missing webhook path in trigger config" };
  }
  if (incomingPath !== path || incomingMethod !== method) {
    return { fired: false, reason: "Webhook request does not match trigger criteria" };
  }
  return { fired: true, event: createTriggerEvent(trigger, { path, method }) };
}
