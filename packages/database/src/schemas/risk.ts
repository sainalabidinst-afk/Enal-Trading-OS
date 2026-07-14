import { pgTable, text, timestamp, jsonb, numeric, index } from "drizzle-orm/pg-core";

export const riskLimits = pgTable("risk_limits", {
  id: text("id").primaryKey(),
  type: text("type", { enum: ["MAX_POSITION_SIZE", "MAX_DRAWDOWN", "DAILY_LOSS", "MAX_EXPOSURE"] }).notNull(),
  scope: text("scope", { enum: ["global", "symbol", "sector", "assetClass", "portfolio"] }).notNull().default("global"),
  symbol: text("symbol"),
  sector: text("sector"),
  assetClass: text("asset_class"),
  portfolioId: text("portfolio_id"),
  value: numeric("value", { precision: 18, scale: 8 }).notNull(),
  current: numeric("current", { precision: 18, scale: 8 }).notNull().default("0"),
  effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull(),
  effectiveTo: timestamp("effective_to", { withTimezone: true }),
  isActive: text("is_active", { enum: ["true", "false"] }).notNull().default("true"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_risk_limits_portfolio_id").on(table.portfolioId),
  typeIdx: index("idx_risk_limits_type").on(table.type),
  isActiveIdx: index("idx_risk_limits_is_active").on(table.isActive),
}));

export const riskAlerts = pgTable("risk_alerts", {
  id: text("id").primaryKey(),
  type: text("type", { enum: ["approached", "breached"] }).notNull(),
  limitType: text("limit_type").notNull(),
  message: text("message").notNull(),
  acknowledged: text("acknowledged", { enum: ["true", "false"] }).notNull().default("false"),
  acknowledgedBy: text("acknowledged_by"),
  acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
  portfolioId: text("portfolio_id"),
  metadata: jsonb("metadata").default({}).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_risk_alerts_portfolio_id").on(table.portfolioId),
  typeIdx: index("idx_risk_alerts_type").on(table.type),
  timestampIdx: index("idx_risk_alerts_timestamp").on(table.timestamp),
}));

export const exposures = pgTable("exposures", {
  id: text("id").primaryKey(),
  portfolioId: text("portfolio_id").notNull(),
  symbol: text("symbol").notNull(),
  value: numeric("value", { precision: 18, scale: 8 }).notNull(),
  side: text("side", { enum: ["long", "short", "net"] }).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_exposures_portfolio_id").on(table.portfolioId),
  symbolIdx: index("idx_exposures_symbol").on(table.symbol),
}));

export type RiskLimit = typeof riskLimits.$inferSelect;
export type NewRiskLimit = typeof riskLimits.$inferInsert;
export type RiskAlert = typeof riskAlerts.$inferSelect;
export type NewRiskAlert = typeof riskAlerts.$inferInsert;
export type Exposure = typeof exposures.$inferSelect;
export type NewExposure = typeof exposures.$inferInsert;
