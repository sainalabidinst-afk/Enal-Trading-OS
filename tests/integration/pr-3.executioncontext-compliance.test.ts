import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { createEngineContext } from "./harness/engine-lifecycle";

const REQUIRED_CONTEXT_FIELDS = [
  "traceId",
  "correlationId",
  "idempotencyKey",
  "strategyId",
  "workflowId",
  "taskId",
  "userId",
  "sessionId",
  "initiatedBy",
] as const;

function assertContextFields(event: { metadata: Record<string, unknown> }, source: string, type: string): void {
  for (const field of REQUIRED_CONTEXT_FIELDS) {
    expect(event.metadata[field], `Missing ${field} in ${source}:${type}`).toBeDefined();
  }
}

describe("PR-3 — ExecutionContext Compliance", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  describe("execution-engine", () => {
    it("should include all ExecutionContext fields in execution.order.created", async () => {
      await ctx.execution.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
        correlationId: "corr-1",
        idempotencyKey: "idem-1",
        metadata: {
          strategyId: "strategy-1",
          workflowId: "workflow-1",
          taskId: "task-1",
          userId: "user-1",
          sessionId: "session-1",
          initiatedBy: "system",
        },
      });

      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.created" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "execution", "execution.order.created");
    });

    it("should include all ExecutionContext fields in execution.order.accepted", async () => {
      await ctx.execution.placeOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        price: 150.0,
        correlationId: "corr-2",
        idempotencyKey: "idem-2",
        metadata: {
          strategyId: "strategy-2",
          workflowId: "workflow-2",
          taskId: "task-2",
          userId: "user-2",
          sessionId: "session-2",
          initiatedBy: "system",
        },
      });

      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.accepted" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "execution", "execution.order.accepted");
    });
  });

  describe("automation-engine", () => {
    it("should include all ExecutionContext fields in automation.strategy.created", async () => {
      await ctx.automation.createStrategy({
        name: "Test Strategy",
        metadata: {
          traceId: "trace-1",
          correlationId: "corr-1",
          idempotencyKey: "idem-1",
          strategyId: "strategy-1",
          workflowId: "workflow-1",
          taskId: "task-1",
          userId: "user-1",
          sessionId: "session-1",
          initiatedBy: "system",
        },
      });

      const events = ctx.capture.getEvents({ source: "automation", type: "automation.strategy.created" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "automation", "automation.strategy.created");
    });

    it("should include all ExecutionContext fields in automation.workflow.created", async () => {
      await ctx.automation.createWorkflow({
        name: "Test Workflow",
        context: {
          id: "ctx-1",
          traceId: "trace-1",
          correlationId: "corr-1",
          idempotencyKey: "idem-1",
          strategyId: "strategy-1",
          workflowId: "workflow-1",
          taskId: "task-1",
          userId: "user-1",
          sessionId: "session-1",
          initiatedBy: "system",
          timestamp: new Date(),
          metadata: {},
        },
      });

      const events = ctx.capture.getEvents({ source: "automation", type: "automation.workflow.created" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "automation", "automation.workflow.created");
    });
  });

  describe("orchestrator-engine", () => {
    it("should include all ExecutionContext fields in orchestrator.saga.started", async () => {
      await ctx.orchestrator.startSaga({
        name: "Test Saga",
        context: {
          id: "ctx-1",
          traceId: "trace-1",
          correlationId: "corr-1",
          idempotencyKey: "idem-1",
          strategyId: "strategy-1",
          workflowId: "workflow-1",
          taskId: "task-1",
          userId: "user-1",
          sessionId: "session-1",
          initiatedBy: "system",
          timestamp: new Date(),
          metadata: {},
        },
        steps: [],
      });

      const events = ctx.capture.getEvents({ source: "orchestrator", type: "orchestrator.saga.started" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.saga.started");
    });

    it("should include all ExecutionContext fields in orchestrator.workflow.started", async () => {
      await ctx.orchestrator.orchestrateWorkflow({
        name: "Test Workflow",
        context: {
          id: "ctx-1",
          traceId: "trace-1",
          correlationId: "corr-1",
          idempotencyKey: "idem-1",
          strategyId: "strategy-1",
          workflowId: "workflow-1",
          taskId: "task-1",
          userId: "user-1",
          sessionId: "session-1",
          initiatedBy: "system",
          timestamp: new Date(),
          metadata: {},
        },
      });

      const events = ctx.capture.getEvents({ source: "orchestrator", type: "orchestrator.workflow.started" });
      expect(events.length).toBe(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.workflow.started");
    });
  });
});
