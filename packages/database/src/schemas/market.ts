import { pgTable, text, timestamp, jsonb, numeric, index } from "drizzle-orm/pg-core";

export const symbols = pgTable("symbols", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  exchange: text("exchange").notNull(),
  assetClass: text("asset_class", { enum: ["equity", "crypto", "fx", "commodity", "bond", "index"] }).notNull(),
  currency: text("currency").notNull(),
  tickSize: numeric("tick_size", { precision: 18, scale: 8 }).notNull(),
  lotSize: numeric("lot_size", { precision: 18, scale: 8 }).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  exchangeIdx: index("idx_symbols_exchange").on(table.exchange),
  assetClassIdx: index("idx_symbols_asset_class").on(table.assetClass),
}));

export const candles = pgTable("candles", {
  id: text("id").primaryKey(),
  symbolId: text("symbol_id").notNull().references(() => symbols.id, { onDelete: "cascade" }),
  timeframe: text("timeframe", { enum: ["1m", "5m", "15m", "1h", "4h", "1d", "1w"] }).notNull(),
  time: timestamp("time", { withTimezone: true }).notNull(),
  open: numeric("open", { precision: 18, scale: 8 }).notNull(),
  high: numeric("high", { precision: 18, scale: 8 }).notNull(),
  low: numeric("low", { precision: 18, scale: 8 }).notNull(),
  close: numeric("close", { precision: 18, scale: 8 }).notNull(),
  volume: numeric("volume", { precision: 18, scale: 8 }).notNull().default("0"),
  adjustedClose: numeric("adjusted_close", { precision: 18, scale: 8 }),
}, (table) => ({
  symbolIdIdx: index("idx_candles_symbol_id").on(table.symbolId),
  timeframeIdx: index("idx_candles_timeframe").on(table.timeframe),
  timeIdx: index("idx_candles_time").on(table.time),
  symbolTimeIdx: index("idx_candles_symbol_time").on(table.symbolId, table.time),
}));

export const ticks = pgTable("ticks", {
  id: text("id").primaryKey(),
  symbolId: text("symbol_id").notNull().references(() => symbols.id, { onDelete: "cascade" }),
  time: timestamp("time", { withTimezone: true }).notNull(),
  price: numeric("price", { precision: 18, scale: 8 }).notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 8 }).notNull(),
  side: text("side", { enum: ["buy", "sell", "unknown"] }).notNull().default("unknown"),
  exchange: text("exchange"),
  conditions: jsonb("conditions").default([]).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
}, (table) => ({
  symbolIdIdx: index("idx_ticks_symbol_id").on(table.symbolId),
  timeIdx: index("idx_ticks_time").on(table.time),
}));

export type Symbol = typeof symbols.$inferSelect;
export type NewSymbol = typeof symbols.$inferInsert;
export type Candle = typeof candles.$inferSelect;
export type NewCandle = typeof candles.$inferInsert;
export type Tick = typeof ticks.$inferSelect;
export type NewTick = typeof ticks.$inferInsert;
