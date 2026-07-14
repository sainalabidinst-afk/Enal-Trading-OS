export interface Symbol {
  id: string;
  ticker: string;
  name: string;
  exchange: string;
  assetClass: AssetClass;
  currency: string;
  lotSize: number;
  tickSize: number;
  isActive: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export type AssetClass = "equity" | "etf" | "future" | "option" | "crypto" | "forex";

export interface CreateSymbolInput {
  ticker: string;
  name: string;
  exchange: string;
  assetClass: AssetClass;
  currency: string;
  lotSize?: number;
  tickSize?: number;
  metadata?: Record<string, unknown>;
}

export interface UpdateSymbolInput {
  ticker?: string;
  name?: string;
  exchange?: string;
  assetClass?: AssetClass;
  currency?: string;
  lotSize?: number;
  tickSize?: number;
  metadata?: Record<string, unknown>;
}

export type SortOrder = "asc" | "desc";

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SymbolFilter extends PaginationParams {
  ticker?: string;
  exchange?: string;
  assetClass?: AssetClass;
  isActive?: boolean;
}

export type MarketEventType =
  | "market.symbol.created"
  | "market.symbol.updated"
  | "market.symbol.deleted"
  | "market.ohlc.updated"
  | "market.tick.received"
  | "market.orderbook.updated"
  | "market.volatility.updated"
  | "market.pattern.detected";

export interface MarketEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: MarketEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    userId?: string;
    sessionId?: string;
  };
}

export interface Candle {
  time: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OHLC {
  id: string;
  symbolId: string;
  timeframe: string;
  time: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjustedClose?: number;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface OHLCImportInput {
  symbolId: string;
  timeframe: string;
  candles: {
    time: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[];
}

export interface OHLCQuery {
  symbolId: string;
  timeframe: string;
  from?: Date;
  to?: Date;
  limit?: number;
}

export interface Tick {
  id: string;
  symbolId: string;
  time: Date;
  price: number;
  quantity: number;
  side: "buy" | "sell" | "unknown";
  exchange?: string;
  conditions?: string[];
  metadata: Record<string, unknown>;
}

export interface TickImportInput {
  symbolId: string;
  ticks: {
    time: Date;
    price: number;
    quantity: number;
    side: "buy" | "sell" | "unknown";
    exchange?: string;
    conditions?: string[];
  }[];
}

export interface TickQuery {
  symbolId: string;
  from?: Date;
  to?: Date;
  limit?: number;
}

export interface OrderBookLevel {
  price: number;
  quantity: number;
  count: number;
}

export interface OrderBook {
  id: string;
  symbolId: string;
  time: Date;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  spread: number;
  midPrice: number;
  metadata: Record<string, unknown>;
}

export interface IndicatorResult {
  name: string;
  values: Record<string, number>;
  timestamp: Date;
}

export interface PatternDetection {
  name: string;
  confidence: number;
  strength: number;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export interface VolatilityMetrics {
  id: string;
  symbolId: string;
  timeframe: string;
  time: Date;
  atr14?: number;
  stdDev20?: number;
  realizedVolatility?: number;
  impliedVolatility?: number;
  bollingerUpper?: number;
  bollingerMiddle?: number;
  bollingerLower?: number;
  metadata: Record<string, unknown>;
}

export interface MarketState {
  id: string;
  symbolId: string;
  state: MarketStateValue;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export type MarketStateValue =
  | "PRE_MARKET"
  | "OPEN"
  | "HALT"
  | "AUCTION"
  | "CLOSED"
  | "HOLIDAY";

export interface MarketCalendar {
  id: string;
  exchange: string;
  date: Date;
  isTradingDay: boolean;
  openTime?: string;
  closeTime?: string;
  metadata: Record<string, unknown>;
}

export interface Portfolio {
  id: string;
  name: string;
  ownerId: string;
  cash: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export interface CreatePortfolioInput {
  name: string;
  ownerId: string;
  cash?: number;
  currency?: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePositionInput {
  portfolioId: string;
  symbolId: string;
  side: PositionSide;
  quantity: number;
  price: number;
  metadata?: Record<string, unknown>;
}

export type PositionSide = "long" | "short";

export type PositionStatus = "open" | "closed" | "partial";

export interface Position {
  id: string;
  portfolioId: string;
  symbolId: string;
  side: PositionSide;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  unrealizedPnL: number;
  realizedPnL: number;
  status: PositionStatus;
  openedAt: Date;
  closedAt?: Date;
  metadata: Record<string, unknown>;
}

export interface PnLHistory {
  id: string;
  portfolioId: string;
  symbolId?: string;
  time: Date;
  realizedPnL: number;
  unrealizedPnL: number;
  totalPnL: number;
  metadata: Record<string, unknown>;
}

export interface PortfolioSummary {
  totalValue: number;
  totalPnL: number;
  totalPnLPercent: number;
  dayPnL: number;
  dayPnLPercent: number;
  positions: number;
  cash: number;
  exposure: number;
  largestPosition: {
    symbol: string;
    value: number;
    percent: number;
  };
}

export interface Allocation {
  symbol: string;
  value: number;
  percent: number;
}

export interface PortfolioMetrics {
  sharpeRatio?: number;
  sortinoRatio?: number;
  maxDrawdown?: number;
  winRate?: number;
  profitFactor?: number;
}

export type PortfolioEventType =
  | "portfolio.position.opened"
  | "portfolio.position.closed"
  | "portfolio.pnl.updated"
  | "portfolio.pnl.threshold";

export interface PortfolioEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: PortfolioEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    userId?: string;
    sessionId?: string;
  };
}

export type RiskLimitType = "MAX_POSITION_SIZE" | "MAX_DRAWDOWN" | "DAILY_LOSS" | "MAX_EXPOSURE";

export type RiskLimitScope = "global" | "symbol" | "sector" | "assetClass" | "portfolio";

export interface RiskLimit {
  id: string;
  type: RiskLimitType;
  scope: RiskLimitScope;
  symbol?: string;
  sector?: string;
  assetClass?: string;
  portfolioId?: string;
  value: number;
  current: number;
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
  metadata: Record<string, unknown>;
}

export interface CreateRiskLimitInput {
  type: RiskLimitType;
  scope: RiskLimitScope;
  symbol?: string;
  sector?: string;
  assetClass?: string;
  portfolioId?: string;
  value: number;
  effectiveFrom?: Date;
  effectiveTo?: Date;
}

export interface Exposure {
  symbol: string;
  value: number;
  percent: number;
  side: "long" | "short" | "net";
}

export interface ExposureSummary {
  totalExposure: number;
  exposureBySymbol: Exposure[];
  exposureBySector: { sector: string; value: number; percent: number }[];
  exposureByAssetClass: { assetClass: string; value: number; percent: number }[];
}

export interface OrderValidationResult {
  approved: boolean;
  warnings: string[];
  newExposure: number;
  riskScore: number;
  reason?: string;
  limit?: {
    type: RiskLimitType;
    current: number;
    maxAllowed: number;
    requested: number;
  };
}

export interface RiskAlert {
  id: string;
  type: "approached" | "breached";
  limitType: RiskLimitType;
  message: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export interface RiskReport {
  totalValue: number;
  totalExposure: number;
  exposurePercent: number;
  activeLimits: number;
  breachedLimits: number;
  alerts: RiskAlert[];
  generatedAt: Date;
}

export type OrderSide = "buy" | "sell";

export type OrderType = "market" | "limit" | "stop" | "stop_limit" | "trailing_stop";

export type OrderStatus = "pending_new" | "new" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired";

export type TimeInForce = "day" | "gtc" | "ioc" | "fok";

export interface Order {
  id: string;
  clientOrderId: string;
  portfolioId: string;
  symbolId: string;
  side: OrderSide;
  orderType: OrderType;
  quantity: number;
  price?: number;
  stopPrice?: number;
  timeInForce: TimeInForce;
  status: OrderStatus;
  filledQuantity: number;
  avgFillPrice: number;
  leavesQuantity: number;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
  brokerOrderId?: string;
  error?: string;
  legs?: OrderLeg[];
  auditTrail?: AuditTrailEntry[];
  idempotencyKey?: string;
  correlationId?: string;
}

export interface OrderLeg {
  id: string;
  orderId: string;
  parentLegId?: string;
  side: OrderSide;
  orderType: OrderType;
  quantity: number;
  price?: number;
  stopPrice?: number;
  status: OrderStatus;
  filledQuantity: number;
  avgFillPrice: number;
  leavesQuantity: number;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export interface AuditTrailEntry {
  id: string;
  orderId: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  timestamp: Date;
  reason?: string;
  metadata: Record<string, unknown>;
}

export interface Fill {
  id: string;
  orderId: string;
  symbolId: string;
  side: OrderSide;
  quantity: number;
  price: number;
  commission: number;
  fees: number;
  timestamp: Date;
  liquidity?: string;
  correlationId?: string;
  idempotencyKey?: string;
  metadata: Record<string, unknown>;
}

export interface ExecutionContext {
  id: string;
  traceId: string;
  correlationId?: string;
  idempotencyKey?: string;
  orderId?: string;
  portfolioId?: string;
  symbolId?: string;
  strategyId?: string;
  workflowId?: string;
  taskId?: string;
  userId?: string;
  sessionId?: string;
  initiatedBy?: string;
  broker?: string;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export type ExecutionEventType =
  | "execution.order.created"
  | "execution.order.validated"
  | "execution.order.submitted"
  | "execution.order.accepted"
  | "execution.order.partially_filled"
  | "execution.order.filled"
  | "execution.order.cancelled"
  | "execution.order.rejected"
  | "execution.order.expired"
  | "execution.fill.received";

export interface ExecutionEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: ExecutionEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    correlationId?: string;
    idempotencyKey?: string;
    strategyId?: string;
    workflowId?: string;
    taskId?: string;
    userId?: string;
    sessionId?: string;
    initiatedBy?: string;
  };
}

export type ExecutionPolicy =
  | "immediate"
  | "passive"
  | "aggressive"
  | "twap"
  | "vwap"
  | "iceberg"
  | "best_execution";

export interface ExecutionPolicyConfig {
  policy: ExecutionPolicy;
  params?: Record<string, unknown>;
}

export type AutomationEventType =
  | "automation.strategy.created"
  | "automation.strategy.started"
  | "automation.strategy.stopped"
  | "automation.strategy.completed"
  | "automation.strategy.failed"
  | "automation.trigger.fired"
  | "automation.workflow.created"
  | "automation.workflow.started"
  | "automation.workflow.step.completed"
  | "automation.workflow.step.failed"
  | "automation.workflow.completed"
  | "automation.workflow.compensated"
  | "automation.task.scheduled"
  | "automation.task.executed"
  | "automation.task.retried"
  | "automation.task.timeout";

export interface AutomationEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: AutomationEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    correlationId?: string;
    idempotencyKey?: string;
    strategyId?: string;
    workflowId?: string;
    taskId?: string;
    userId?: string;
    sessionId?: string;
    initiatedBy?: string;
  };
}

export type TriggerType = "cron" | "manual" | "market_event" | "risk_event" | "webhook";

export interface Trigger {
  id: string;
  name: string;
  type: TriggerType;
  enabled: boolean;
  config: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export type StrategyStatus = "draft" | "active" | "paused" | "stopped" | "completed" | "error";

export interface Strategy {
  id: string;
  name: string;
  description?: string;
  status: StrategyStatus;
  rules: Rule[];
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export interface Rule {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  condition: Condition;
  actions: Action[];
  priority: number;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export type ConditionType = "always" | "expression" | "market_condition" | "risk_condition" | "time_condition";

export interface Condition {
  type: ConditionType;
  expression?: string;
  params?: Record<string, unknown>;
}

export type ActionType = "execute_order" | "send_notification" | "log" | "webhook" | "workflow";

export interface Action {
  id: string;
  type: ActionType;
  params: Record<string, unknown>;
  enabled: boolean;
}

export type WorkflowStatus = "draft" | "running" | "completed" | "failed" | "compensated" | "timeout";

export interface WorkflowStep {
  id: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
  next?: string;
  onError?: string;
  retry?: {
    maxAttempts: number;
    backoff: "linear" | "exponential";
    delayMs: number;
  };
  timeoutMs?: number;
}

export interface Workflow {
  id: string;
  name: string;
  description?: string;
  status: WorkflowStatus;
  steps: WorkflowStep[];
  currentStep?: string;
  context: ExecutionContext;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export type TaskStatus = "pending" | "scheduled" | "running" | "completed" | "failed" | "retrying" | "timeout" | "cancelled";

export interface Task {
  id: string;
  workflowId?: string;
  strategyId?: string;
  name: string;
  status: TaskStatus;
  payload: Record<string, unknown>;
  context: ExecutionContext;
  scheduledAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  attempt: number;
  maxAttempts: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export type OrchestratorEventType =
  | "orchestrator.workflow.started"
  | "orchestrator.workflow.step.completed"
  | "orchestrator.workflow.step.failed"
  | "orchestrator.workflow.completed"
  | "orchestrator.workflow.failed"
  | "orchestrator.saga.started"
  | "orchestrator.saga.step.completed"
  | "orchestrator.saga.step.failed"
  | "orchestrator.saga.compensated"
  | "orchestrator.saga.completed";

export interface OrchestratorEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: OrchestratorEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    correlationId?: string;
    idempotencyKey?: string;
    sagaId?: string;
    workflowId?: string;
    stepId?: string;
    userId?: string;
    sessionId?: string;
    initiatedBy?: string;
  };
}

export type SagaStatus = "pending" | "running" | "completed" | "failed" | "compensating" | "compensated";

export interface SagaStep {
  id: string;
  name: string;
  engine: string;
  action: string;
  params: Record<string, unknown>;
  compensation?: {
    engine: string;
    action: string;
    params: Record<string, unknown>;
  };
  timeoutMs?: number;
  retry?: {
    maxAttempts: number;
    backoff: "linear" | "exponential";
    delayMs: number;
  };
}

export interface Saga {
  id: string;
  name: string;
  description?: string;
  status: SagaStatus;
  steps: SagaStep[];
  currentStepIndex: number;
  context: ExecutionContext;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  error?: string;
  metadata: Record<string, unknown>;
}

export interface CompensationResult {
  success: boolean;
  stepId: string;
  error?: string;
  timestamp: Date;
}

export interface SagaExecutionResult {
  sagaId: string;
  status: SagaStatus;
  completedSteps: number;
  failedStep?: string;
  compensationResult?: CompensationResult;
  error?: string;
}
