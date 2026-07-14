import { pgTable, text, timestamp, jsonb, integer, index, boolean } from "drizzle-orm/pg-core";

export const sagas = pgTable("sagas", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status", { enum: ["pending", "running", "completed", "failed", "compensating", "compensated"] }).notNull().default("pending"),
  steps: jsonb("steps").default([]).notNull(),
  currentStepIndex: integer("current_step_index").notNull().default(0),
  context: jsonb("context").default({}).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  error: text("error"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("idx_sagas_status").on(table.status),
  createdAtIdx: index("idx_sagas_created_at").on(table.createdAt),
}));

export const sagaEvents = pgTable("saga_events", {
  id: text("id").primaryKey(),
  sagaId: text("saga_id").notNull().references(() => sagas.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  payload: jsonb("payload").default({}).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sagaIdIdx: index("idx_saga_events_saga_id").on(table.sagaId),
  timestampIdx: index("idx_saga_events_timestamp").on(table.timestamp),
}));

export const eventStore = pgTable("event_store", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  source: text("source").notNull(),
  payload: jsonb("payload").default({}).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  processed: boolean("processed").notNull().default(false),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  retryCount: integer("retry_count").notNull().default(0),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  typeIdx: index("idx_event_store_type").on(table.type),
  processedIdx: index("idx_event_store_processed").on(table.processed),
  timestampIdx: index("idx_event_store_timestamp").on(table.timestamp),
}));

export const deadLetterQueue = pgTable("dead_letter_queue", {
  id: text("id").primaryKey(),
  originalEventId: text("original_event_id"),
  type: text("type").notNull(),
  source: text("source").notNull(),
  payload: jsonb("payload").default({}).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  error: text("error").notNull(),
  retryCount: integer("retry_count").notNull().default(0),
  resolved: boolean("resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  resolvedIdx: index("idx_dlq_resolved").on(table.resolved),
  timestampIdx: index("idx_dlq_timestamp").on(table.timestamp),
}));

export type Saga = typeof sagas.$inferSelect;
export type NewSaga = typeof sagas.$inferInsert;
export type SagaEvent = typeof sagaEvents.$inferSelect;
export type NewSagaEvent = typeof sagaEvents.$inferInsert;
export type EventStoreEntry = typeof eventStore.$inferSelect;
export type NewEventStoreEntry = typeof eventStore.$inferInsert;
export type DeadLetterQueueEntry = typeof deadLetterQueue.$inferSelect;
export type NewDeadLetterQueueEntry = typeof deadLetterQueue.$inferInsert;
