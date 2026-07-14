import { pgTable, text, timestamp, jsonb, numeric, integer, index } from "drizzle-orm/pg-core";

export const orders = pgTable("orders", {
  id: text("id").primaryKey(),
  clientOrderId: text("client_order_id").notNull(),
  portfolioId: text("portfolio_id").notNull(),
  symbolId: text("symbol_id").notNull(),
  side: text("side", { enum: ["buy", "sell", "unknown"] }).notNull().default("buy"),
  orderType: text("order_type", { enum: ["market", "limit", "stop", "stop_limit", "twap", "vwap", "iceberg"] }).notNull().default("limit"),
  quantity: numeric("quantity", { precision: 18, scale: 8 }).notNull(),
  price: numeric("price", { precision: 18, scale: 8 }),
  stopPrice: numeric("stop_price", { precision: 18, scale: 8 }),
  timeInForce: text("time_in_force", { enum: ["day", "gtc", "ioc", "fok", "gtd"] }).notNull().default("day"),
  status: text("status", { enum: ["pending_new", "new", "partially_filled", "filled", "cancelled", "rejected", "expired"] }).notNull().default("pending_new"),
  filledQuantity: numeric("filled_quantity", { precision: 18, scale: 8 }).notNull().default("0"),
  avgFillPrice: numeric("avg_fill_price", { precision: 18, scale: 8 }).notNull().default("0"),
  leavesQuantity: numeric("leaves_quantity", { precision: 18, scale: 8 }).notNull(),
  brokerOrderId: text("broker_order_id"),
  error: text("error"),
  idempotencyKey: text("idempotency_key"),
  correlationId: text("correlation_id"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_orders_portfolio_id").on(table.portfolioId),
  symbolIdIdx: index("idx_orders_symbol_id").on(table.symbolId),
  statusIdx: index("idx_orders_status").on(table.status),
  idempotencyKeyIdx: index("idx_orders_idempotency_key").on(table.idempotencyKey),
  correlationIdIdx: index("idx_orders_correlation_id").on(table.correlationId),
  createdAtIdx: index("idx_orders_created_at").on(table.createdAt),
}));

export const fills = pgTable("fills", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  symbolId: text("symbol_id").notNull(),
  side: text("side", { enum: ["buy", "sell", "unknown"] }).notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 8 }).notNull(),
  price: numeric("price", { precision: 18, scale: 8 }).notNull(),
  commission: numeric("commission", { precision: 18, scale: 8 }).notNull().default("0"),
  fees: numeric("fees", { precision: 18, scale: 8 }).notNull().default("0"),
  metadata: jsonb("metadata").default({}).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  orderIdIdx: index("idx_fills_order_id").on(table.orderId),
  timestampIdx: index("idx_fills_timestamp").on(table.timestamp),
}));

export const auditTrail = pgTable("audit_trail", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  fromStatus: text("from_status").notNull(),
  toStatus: text("to_status").notNull(),
  reason: text("reason"),
  metadata: jsonb("metadata").default({}).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  orderIdIdx: index("idx_audit_trail_order_id").on(table.orderId),
  timestampIdx: index("idx_audit_trail_timestamp").on(table.timestamp),
}));

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type Fill = typeof fills.$inferSelect;
export type NewFill = typeof fills.$inferInsert;
export type AuditTrailEntry = typeof auditTrail.$inferSelect;
export type NewAuditTrailEntry = typeof auditTrail.$inferInsert;
