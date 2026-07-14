import { pgTable, text, timestamp, jsonb, integer, index } from "drizzle-orm/pg-core";

export const strategies = pgTable("strategies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status", { enum: ["draft", "active", "stopped", "completed", "error"] }).notNull().default("draft"),
  rules: jsonb("rules").default([]).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("idx_strategies_status").on(table.status),
}));

export const triggers = pgTable("triggers", {
  id: text("id").primaryKey(),
  strategyId: text("strategy_id").references(() => strategies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type", { enum: ["cron", "manual", "market_event", "risk_event", "webhook"] }).notNull(),
  enabled: text("enabled", { enum: ["true", "false"] }).notNull().default("true"),
  config: jsonb("config").default({}).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  strategyIdIdx: index("idx_triggers_strategy_id").on(table.strategyId),
  enabledIdx: index("idx_triggers_enabled").on(table.enabled),
}));

export const workflows = pgTable("workflows", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status", { enum: ["draft", "running", "completed", "failed"] }).notNull().default("draft"),
  steps: jsonb("steps").default([]).notNull(),
  context: jsonb("context").default({}).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("idx_workflows_status").on(table.status),
}));

export const tasks = pgTable("tasks", {
  id: text("id").primaryKey(),
  workflowId: text("workflow_id").references(() => workflows.id, { onDelete: "cascade" }),
  strategyId: text("strategy_id").references(() => strategies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  status: text("status", { enum: ["pending", "scheduled", "running", "completed", "failed", "retrying", "timeout", "cancelled"] }).notNull().default("pending"),
  payload: jsonb("payload").default({}).notNull(),
  context: jsonb("context").default({}).notNull(),
  attempt: integer("attempt").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  error: text("error"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  workflowIdIdx: index("idx_tasks_workflow_id").on(table.workflowId),
  strategyIdIdx: index("idx_tasks_strategy_id").on(table.strategyId),
  statusIdx: index("idx_tasks_status").on(table.status),
}));

export type Strategy = typeof strategies.$inferSelect;
export type NewStrategy = typeof strategies.$inferInsert;
export type Trigger = typeof triggers.$inferSelect;
export type NewTrigger = typeof triggers.$inferInsert;
export type Workflow = typeof workflows.$inferSelect;
export type NewWorkflow = typeof workflows.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
