CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  client_order_id TEXT NOT NULL,
  portfolio_id TEXT NOT NULL,
  symbol_id TEXT NOT NULL,
  side TEXT NOT NULL DEFAULT 'buy',
  order_type TEXT NOT NULL DEFAULT 'limit',
  quantity NUMERIC(18,8) NOT NULL,
  price NUMERIC(18,8),
  stop_price NUMERIC(18,8),
  time_in_force TEXT NOT NULL DEFAULT 'day',
  status TEXT NOT NULL DEFAULT 'pending_new',
  filled_quantity NUMERIC(18,8) NOT NULL DEFAULT '0',
  avg_fill_price NUMERIC(18,8) NOT NULL DEFAULT '0',
  leaves_quantity NUMERIC(18,8) NOT NULL,
  broker_order_id TEXT,
  error TEXT,
  idempotency_key TEXT,
  correlation_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fills (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  symbol_id TEXT NOT NULL,
  side TEXT NOT NULL,
  quantity NUMERIC(18,8) NOT NULL,
  price NUMERIC(18,8) NOT NULL,
  commission NUMERIC(18,8) NOT NULL DEFAULT '0',
  fees NUMERIC(18,8) NOT NULL DEFAULT '0',
  metadata JSONB NOT NULL DEFAULT '{}',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_trail (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  cash NUMERIC(18,8) NOT NULL DEFAULT '0',
  currency TEXT NOT NULL DEFAULT 'USD',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS positions (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  symbol_id TEXT NOT NULL,
  side TEXT NOT NULL,
  quantity NUMERIC(18,8) NOT NULL,
  avg_price NUMERIC(18,8) NOT NULL,
  unrealized_pnl NUMERIC(18,8) NOT NULL DEFAULT '0',
  realized_pnl NUMERIC(18,8) NOT NULL DEFAULT '0',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pnl_history (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  realized_pnl NUMERIC(18,8) NOT NULL DEFAULT '0',
  unrealized_pnl NUMERIC(18,8) NOT NULL DEFAULT '0',
  total_pnl NUMERIC(18,8) NOT NULL DEFAULT '0',
  metadata JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS allocations (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  symbol_id TEXT NOT NULL,
  sector TEXT,
  asset_class TEXT,
  weight NUMERIC(5,4) NOT NULL,
  value NUMERIC(18,8) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_limits (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'global',
  symbol TEXT,
  sector TEXT,
  asset_class TEXT,
  portfolio_id TEXT,
  value NUMERIC(18,8) NOT NULL,
  current NUMERIC(18,8) NOT NULL DEFAULT '0',
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_alerts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  limit_type TEXT NOT NULL,
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by TEXT,
  acknowledged_at TIMESTAMPTZ,
  portfolio_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exposures (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  value NUMERIC(18,8) NOT NULL,
  side TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS symbols (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  exchange TEXT NOT NULL,
  asset_class TEXT NOT NULL,
  currency TEXT NOT NULL,
  tick_size NUMERIC(18,8) NOT NULL,
  lot_size NUMERIC(18,8) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS candles (
  id TEXT PRIMARY KEY,
  symbol_id TEXT NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
  timeframe TEXT NOT NULL,
  time TIMESTAMPTZ NOT NULL,
  open NUMERIC(18,8) NOT NULL,
  high NUMERIC(18,8) NOT NULL,
  low NUMERIC(18,8) NOT NULL,
  close NUMERIC(18,8) NOT NULL,
  volume NUMERIC(18,8) NOT NULL DEFAULT '0',
  adjusted_close NUMERIC(18,8)
);

CREATE TABLE IF NOT EXISTS ticks (
  id TEXT PRIMARY KEY,
  symbol_id TEXT NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
  time TIMESTAMPTZ NOT NULL,
  price NUMERIC(18,8) NOT NULL,
  quantity NUMERIC(18,8) NOT NULL,
  side TEXT NOT NULL DEFAULT 'unknown',
  exchange TEXT,
  conditions JSONB NOT NULL DEFAULT '[]',
  metadata JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS strategies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  rules JSONB NOT NULL DEFAULT '[]',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS triggers (
  id TEXT PRIMARY KEY,
  strategy_id TEXT REFERENCES strategies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  steps JSONB NOT NULL DEFAULT '[]',
  context JSONB NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  workflow_id TEXT REFERENCES workflows(id) ON DELETE CASCADE,
  strategy_id TEXT REFERENCES strategies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL DEFAULT '{}',
  context JSONB NOT NULL DEFAULT '{}',
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error TEXT,
  scheduled_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sagas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  steps JSONB NOT NULL DEFAULT '[]',
  current_step_index INTEGER NOT NULL DEFAULT 0,
  context JSONB NOT NULL DEFAULT '{}',
  completed_at TIMESTAMPTZ,
  error TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saga_events (
  id TEXT PRIMARY KEY,
  saga_id TEXT NOT NULL REFERENCES sagas(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_store (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  source TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}',
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  processed_at TIMESTAMPTZ,
  retry_count INTEGER NOT NULL DEFAULT 0,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dead_letter_queue (
  id TEXT PRIMARY KEY,
  original_event_id TEXT,
  type TEXT NOT NULL,
  source TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}',
  error TEXT NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_portfolio_id ON orders(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_orders_symbol_id ON orders(symbol_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_idempotency_key ON orders(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_orders_correlation_id ON orders(correlation_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

CREATE INDEX IF NOT EXISTS idx_fills_order_id ON fills(order_id);
CREATE INDEX IF NOT EXISTS idx_fills_timestamp ON fills(timestamp);

CREATE INDEX IF NOT EXISTS idx_audit_trail_order_id ON audit_trail(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_trail_timestamp ON audit_trail(timestamp);

CREATE INDEX IF NOT EXISTS idx_portfolios_owner_id ON portfolios(owner_id);

CREATE INDEX IF NOT EXISTS idx_positions_portfolio_id ON positions(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_positions_symbol_id ON positions(symbol_id);

CREATE INDEX IF NOT EXISTS idx_pnl_history_portfolio_id ON pnl_history(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_pnl_history_timestamp ON pnl_history(timestamp);

CREATE INDEX IF NOT EXISTS idx_allocations_portfolio_id ON allocations(portfolio_id);

CREATE INDEX IF NOT EXISTS idx_risk_limits_portfolio_id ON risk_limits(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_risk_limits_type ON risk_limits(type);
CREATE INDEX IF NOT EXISTS idx_risk_limits_is_active ON risk_limits(is_active);

CREATE INDEX IF NOT EXISTS idx_risk_alerts_portfolio_id ON risk_alerts(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_type ON risk_alerts(type);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_timestamp ON risk_alerts(timestamp);

CREATE INDEX IF NOT EXISTS idx_exposures_portfolio_id ON exposures(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_exposures_symbol ON exposures(symbol);

CREATE INDEX IF NOT EXISTS idx_symbols_exchange ON symbols(exchange);
CREATE INDEX IF NOT EXISTS idx_symbols_asset_class ON symbols(asset_class);

CREATE INDEX IF NOT EXISTS idx_candles_symbol_id ON candles(symbol_id);
CREATE INDEX IF NOT EXISTS idx_candles_timeframe ON candles(timeframe);
CREATE INDEX IF NOT EXISTS idx_candles_time ON candles(time);

CREATE INDEX IF NOT EXISTS idx_ticks_symbol_id ON ticks(symbol_id);
CREATE INDEX IF NOT EXISTS idx_ticks_time ON ticks(time);

CREATE INDEX IF NOT EXISTS idx_strategies_status ON strategies(status);

CREATE INDEX IF NOT EXISTS idx_triggers_strategy_id ON triggers(strategy_id);
CREATE INDEX IF NOT EXISTS idx_triggers_enabled ON triggers(enabled);

CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status);

CREATE INDEX IF NOT EXISTS idx_tasks_workflow_id ON tasks(workflow_id);
CREATE INDEX IF NOT EXISTS idx_tasks_strategy_id ON tasks(strategy_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

CREATE INDEX IF NOT EXISTS idx_sagas_status ON sagas(status);
CREATE INDEX IF NOT EXISTS idx_sagas_created_at ON sagas(created_at);

CREATE INDEX IF NOT EXISTS idx_saga_events_saga_id ON saga_events(saga_id);
CREATE INDEX IF NOT EXISTS idx_saga_events_timestamp ON saga_events(timestamp);

CREATE INDEX IF NOT EXISTS idx_event_store_type ON event_store(type);
CREATE INDEX IF NOT EXISTS idx_event_store_processed ON event_store(processed);
CREATE INDEX IF NOT EXISTS idx_event_store_timestamp ON event_store(timestamp);

CREATE INDEX IF NOT EXISTS idx_dlq_resolved ON dead_letter_queue(resolved);
CREATE INDEX IF NOT EXISTS idx_dlq_timestamp ON dead_letter_queue(timestamp);
