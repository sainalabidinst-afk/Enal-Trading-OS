import { pgTable, text, timestamp, jsonb, numeric, index } from "drizzle-orm/pg-core";

export const portfolios = pgTable("portfolios", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id").notNull(),
  cash: numeric("cash", { precision: 18, scale: 8 }).notNull().default("0"),
  currency: text("currency").notNull().default("USD"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  ownerIdIdx: index("idx_portfolios_owner_id").on(table.ownerId),
}));

export const positions = pgTable("positions", {
  id: text("id").primaryKey(),
  portfolioId: text("portfolio_id").notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  symbolId: text("symbol_id").notNull(),
  side: text("side", { enum: ["long", "short"] }).notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 8 }).notNull(),
  avgPrice: numeric("avg_price", { precision: 18, scale: 8 }).notNull(),
  unrealizedPnl: numeric("unrealized_pnl", { precision: 18, scale: 8 }).notNull().default("0"),
  realizedPnl: numeric("realized_pnl", { precision: 18, scale: 8 }).notNull().default("0"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_positions_portfolio_id").on(table.portfolioId),
  symbolIdIdx: index("idx_positions_symbol_id").on(table.symbolId),
  portfolioSymbolIdx: index("idx_positions_portfolio_symbol").on(table.portfolioId, table.symbolId),
}));

export const pnlHistory = pgTable("pnl_history", {
  id: text("id").primaryKey(),
  portfolioId: text("portfolio_id").notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  realizedPnl: numeric("realized_pnl", { precision: 18, scale: 8 }).notNull().default("0"),
  unrealizedPnl: numeric("unrealized_pnl", { precision: 18, scale: 8 }).notNull().default("0"),
  totalPnl: numeric("total_pnl", { precision: 18, scale: 8 }).notNull().default("0"),
  metadata: jsonb("metadata").default({}).notNull(),
}, (table) => ({
  portfolioIdIdx: index("idx_pnl_history_portfolio_id").on(table.portfolioId),
  timestampIdx: index("idx_pnl_history_timestamp").on(table.timestamp),
}));

export const allocations = pgTable("allocations", {
  id: text("id").primaryKey(),
  portfolioId: text("portfolio_id").notNull().references(() => portfolios.id, { onDelete: "cascade" }),
  symbolId: text("symbol_id").notNull(),
  sector: text("sector"),
  assetClass: text("asset_class"),
  weight: numeric("weight", { precision: 5, scale: 4 }).notNull(),
  value: numeric("value", { precision: 18, scale: 8 }).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  portfolioIdIdx: index("idx_allocations_portfolio_id").on(table.portfolioId),
}));

export type Portfolio = typeof portfolios.$inferSelect;
export type NewPortfolio = typeof portfolios.$inferInsert;
export type Position = typeof positions.$inferSelect;
export type NewPosition = typeof positions.$inferInsert;
export type PnLHistory = typeof pnlHistory.$inferSelect;
export type NewPnLHistory = typeof pnlHistory.$inferInsert;
export type Allocation = typeof allocations.$inferSelect;
export type NewAllocation = typeof allocations.$inferInsert;
