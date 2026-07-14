import { Strategy, StrategyStatus, Rule, Action, ActionType, AutomationEvent, AutomationEventType } from "@enaltrading/types";

export interface StrategyEvaluationResult {
  matched: boolean;
  matchedRule?: Rule;
  actions: Action[];
  reason?: string;
}

export function createStrategyEvent(strategy: Strategy, eventType: AutomationEventType, payload: Record<string, unknown> = {}): AutomationEvent {
  return {
    id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date(),
    source: "automation",
    type: eventType,
    version: "1.0.0",
    payload: { strategyId: strategy.id, strategyName: strategy.name, ...payload },
    metadata: {
      traceId: `strategy-${strategy.id}-${Date.now()}`,
    },
  };
}

export function evaluateStrategy(strategy: Strategy, context: Record<string, unknown>): StrategyEvaluationResult {
  if (strategy.status !== "active") {
    return { matched: false, actions: [], reason: `Strategy is ${strategy.status}` };
  }

  const enabledRules = strategy.rules
    .filter((rule) => rule.enabled)
    .sort((a, b) => a.priority - b.priority);

  for (const rule of enabledRules) {
    if (evaluateCondition(rule.condition, context)) {
      const enabledActions = rule.actions.filter((action) => action.enabled);
      return {
        matched: true,
        matchedRule: rule,
        actions: enabledActions,
      };
    }
  }

  return { matched: false, actions: [], reason: "No rule matched" };
}

export function evaluateCondition(condition: { type: string; expression?: string; params?: Record<string, unknown> }, context: Record<string, unknown>): boolean {
  switch (condition.type) {
    case "always":
      return true;
    case "expression":
      return evaluateExpression(condition.expression || "", context);
    case "market_condition":
      return evaluateMarketCondition(condition, context);
    case "risk_condition":
      return evaluateRiskCondition(condition, context);
    case "time_condition":
      return evaluateTimeCondition(condition);
    default:
      return false;
  }
}

function evaluateExpression(expression: string, context: Record<string, unknown>): boolean {
  try {
    const sanitized = expression.replace(/[^a-zA-Z0-9_.\s+\-*/()<>=!&|]+/g, "");
    const fn = new Function(...Object.keys(context), `return ${sanitized};`);
    const result = fn(...Object.values(context));
    return Boolean(result);
  } catch {
    return false;
  }
}

function evaluateMarketCondition(_condition: { params?: Record<string, unknown> }, context: Record<string, unknown>): boolean {
  const params = _condition.params || {};
  const price = context.price as number | undefined;
  const volume = context.volume as number | undefined;
  const priceAbove = params.priceAbove as number | undefined;
  const priceBelow = params.priceBelow as number | undefined;
  const volumeAbove = params.volumeAbove as number | undefined;
  const volumeBelow = params.volumeBelow as number | undefined;

  if (priceAbove !== undefined && price !== undefined && price <= priceAbove) return false;
  if (priceBelow !== undefined && price !== undefined && price >= priceBelow) return false;
  if (volumeAbove !== undefined && volume !== undefined && volume <= volumeAbove) return false;
  if (volumeBelow !== undefined && volume !== undefined && volume >= volumeBelow) return false;
  return true;
}

function evaluateRiskCondition(_condition: { params?: Record<string, unknown> }, context: Record<string, unknown>): boolean {
  const params = _condition.params || {};
  const exposure = context.exposure as number | undefined;
  const drawdown = context.drawdown as number | undefined;
  const maxExposure = params.maxExposure as number | undefined;
  const maxDrawdown = params.maxDrawdown as number | undefined;

  if (maxExposure !== undefined && exposure !== undefined && exposure > maxExposure) return false;
  if (maxDrawdown !== undefined && drawdown !== undefined && drawdown > maxDrawdown) return false;
  return true;
}

function evaluateTimeCondition(_condition: { params?: Record<string, unknown> }): boolean {
  const params = _condition.params || {};
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTime = currentHour * 60 + currentMinute;

  if (params.startTime !== undefined && params.endTime !== undefined) {
    const [startHour, startMinute] = (params.startTime as string).split(":").map(Number);
    const [endHour, endMinute] = (params.endTime as string).split(":").map(Number);
    const startTime = startHour * 60 + startMinute;
    const endTime = endHour * 60 + endMinute;
    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    }
    return currentTime >= startTime || currentTime <= endTime;
  }

  if (params.daysOfWeek !== undefined) {
    const currentDay = now.getDay();
    const allowedDays = params.daysOfWeek as number[];
    if (!allowedDays.includes(currentDay)) return false;
  }

  return true;
}

export function executeAction(action: Action, context: Record<string, unknown>): Record<string, unknown> {
  switch (action.type) {
    case "execute_order":
      return { type: "execute_order", params: action.params };
    case "send_notification":
      return { type: "send_notification", params: action.params };
    case "log":
      return { type: "log", params: action.params };
    case "webhook":
      return { type: "webhook", params: action.params };
    case "workflow":
      return { type: "workflow", params: action.params };
    default:
      return { type: "unknown", params: action.params };
  }
}
