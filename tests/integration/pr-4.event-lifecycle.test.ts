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

describe("PR-4 — Event Lifecycle Completion", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  describe("execution-engine", () => {
    it("should emit execution.order.created", async () => {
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
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.created");
    });

    it("should emit execution.order.validated", async () => {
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
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.validated" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.validated");
    });

    it("should emit execution.order.submitted", async () => {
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
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.submitted" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.submitted");
    });

    it("should emit execution.order.accepted", async () => {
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
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.accepted" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.accepted");
    });

    it("should emit execution.order.rejected", async () => {
      await ctx.execution.placeOrder({
        portfolioId: "",
        symbolId: "",
        side: "buy",
        quantity: -1,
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
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.rejected" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.rejected");
    });

    it("should emit execution.order.cancelled", async () => {
      const order = await ctx.execution.placeOrder({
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
      await ctx.execution.cancelOrder(order.id);
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.cancelled" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.cancelled");
    });

    it("should emit execution.order.partially_filled", async () => {
      const order = await ctx.execution.placeOrder({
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
      await ctx.execution.applyFill(order.id, { quantity: 50, price: 150.0 });
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.partially_filled" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.partially_filled");
    });

    it("should emit execution.order.filled", async () => {
      const order = await ctx.execution.placeOrder({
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
      await ctx.execution.applyFill(order.id, { quantity: 100, price: 150.0 });
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.filled" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.filled");
    });

    it("should emit execution.order.expired", async () => {
      const order = await ctx.execution.placeOrder({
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
      await ctx.execution.expireOrder(order.id);
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.order.expired" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.order.expired");
    });

    it("should emit execution.fill.received", async () => {
      const order = await ctx.execution.placeOrder({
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
      await ctx.execution.receiveFill({
        orderId: order.id,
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
      const events = ctx.capture.getEvents({ source: "execution", type: "execution.fill.received" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "execution", "execution.fill.received");
    });
  });

  describe("automation-engine", () => {
    it("should emit automation.strategy.created", async () => {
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
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.strategy.created");
    });

    it("should emit automation.strategy.started", async () => {
      const strategy = await ctx.automation.createStrategy({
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
      await ctx.automation.startStrategy(strategy.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.strategy.started" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.strategy.started");
    });

    it("should emit automation.strategy.stopped", async () => {
      const strategy = await ctx.automation.createStrategy({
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
      await ctx.automation.stopStrategy(strategy.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.strategy.stopped" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.strategy.stopped");
    });

    it("should emit automation.strategy.completed", async () => {
      const strategy = await ctx.automation.createStrategy({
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
      await ctx.automation.completeStrategy(strategy.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.strategy.completed" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.strategy.completed");
    });

    it("should emit automation.strategy.failed", async () => {
      const strategy = await ctx.automation.createStrategy({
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
      await ctx.automation.failStrategy(strategy.id, "Test error");
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.strategy.failed" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.strategy.failed");
    });

    it("should emit automation.trigger.fired", async () => {
      await ctx.automation.registerTrigger({
        id: "trigger-1",
        name: "Test Trigger",
        type: "manual",
        enabled: true,
        config: {},
        createdAt: new Date(),
        updatedAt: new Date(),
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
      await ctx.automation.evaluateTrigger("trigger-1", {});
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.trigger.fired" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.trigger.fired");
    });

    it("should emit automation.workflow.created", async () => {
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
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.workflow.created");
    });

    it("should emit automation.workflow.started", async () => {
      const workflow = await ctx.automation.createWorkflow({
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
      await ctx.automation.startWorkflow(workflow.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.workflow.started" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.workflow.started");
    });

    it("should emit automation.workflow.step.completed", async () => {
      const workflow = await ctx.automation.createWorkflow({
        name: "Test Workflow",
        steps: [{ id: "step-1", name: "Step 1", type: "action", config: { actionType: "test" } }],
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
      await ctx.automation.startWorkflow(workflow.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.workflow.step.completed" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.workflow.step.completed");
    });

    it("should emit automation.workflow.completed", async () => {
      const workflow = await ctx.automation.createWorkflow({
        name: "Test Workflow",
        steps: [{ id: "step-1", name: "Step 1", type: "action", config: { actionType: "test" } }],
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
      await ctx.automation.startWorkflow(workflow.id);
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.workflow.completed" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.workflow.completed");
    });

    it("should emit automation.task.scheduled", async () => {
      await ctx.automation.createTask({
        workflowId: "workflow-1",
        strategyId: "strategy-1",
        name: "Test Task",
        payload: { type: "execute_order", params: { symbol: "TEST", quantity: 100 } },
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
      const events = ctx.capture.getEvents({ source: "automation", type: "automation.task.scheduled" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "automation", "automation.task.scheduled");
    });
  });

  describe("orchestrator-engine", () => {
    it("should emit orchestrator.saga.started", async () => {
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
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.saga.started");
    });

    it("should emit orchestrator.saga.compensated", async () => {
      const saga = await ctx.orchestrator.startSaga({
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
        steps: [
          {
            id: "step-1",
            name: "Step 1",
            engine: "execution",
            action: "place_order",
            params: { symbol: "TEST", quantity: 100 },
            compensation: {
              engine: "execution",
              action: "cancel_order",
              params: { orderId: "order-1" },
            },
          },
        ],
      });
      await ctx.orchestrator.compensateSaga(saga.id);
      const events = ctx.capture.getEvents({ source: "orchestrator", type: "orchestrator.saga.compensated" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.saga.compensated");
    });

    it("should emit orchestrator.workflow.started", async () => {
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
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.workflow.started");
    });

    it("should emit orchestrator.workflow.completed", async () => {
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
      const events = ctx.capture.getEvents({ source: "orchestrator", type: "orchestrator.workflow.completed" });
      expect(events.length).toBeGreaterThanOrEqual(1);
      assertContextFields(events[0], "orchestrator", "orchestrator.workflow.completed");
    });
  });
});
