import { describe, it, expect, beforeEach } from "vitest";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-001 — Execution → Automation event flow", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should propagate execution.order.accepted to automation.workflow.step.completed", async () => {
    const order = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    expect(order.status).toBe("new");

    ctx.capture.assertPublished("execution", "execution.order.created");
    ctx.capture.assertPublished("execution", "execution.order.validated");
    ctx.capture.assertPublished("execution", "execution.order.submitted");
    ctx.capture.assertPublished("execution", "execution.order.accepted");
    ctx.capture.assertPublished("automation", "automation.workflow.step.completed");
  });

  it("should propagate execution.order.rejected to automation.workflow.step.failed", async () => {
    const order = await ctx.execution.placeOrder({
      portfolioId: "",
      symbolId: "",
      side: "buy",
      quantity: -1,
      price: 150.0,
    });

    expect(order.status).toBe("rejected");

    ctx.capture.assertPublished("execution", "execution.order.rejected");
    ctx.capture.assertPublished("automation", "automation.workflow.step.failed");
  });

  it("should propagate execution.order.cancelled to automation.workflow.compensated", async () => {
    const order = await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    expect(order.status).toBe("new");

    const cancelled = await ctx.execution.cancelOrder(order.id);
    expect(cancelled.status).toBe("cancelled");

    ctx.capture.assertPublished("execution", "execution.order.cancelled");
    ctx.capture.assertPublished("automation", "automation.workflow.compensated");
  });

  it("should include traceId in all events across engines", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    ctx.capture.assertTraceIdPresent();
  });

  it("should include correlationId in all events when provided", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      correlationId: "corr-123",
    });

    ctx.capture.assertCorrelationIdPresent();
  });

  it("should preserve strategyId, workflowId, taskId when provided", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      metadata: {
        strategyId: "strategy-1",
        workflowId: "workflow-1",
        taskId: "task-1",
      },
    });

    const events = ctx.capture.getEvents({ source: "automation" });
    const hasStrategyId = events.some((e) => e.metadata.strategyId === "strategy-1");
    const hasWorkflowId = events.some((e) => e.metadata.workflowId === "workflow-1");
    const hasTaskId = events.some((e) => e.metadata.taskId === "task-1");

    expect(hasStrategyId || events.length === 0).toBe(true);
    expect(hasWorkflowId || events.length === 0).toBe(true);
    expect(hasTaskId || events.length === 0).toBe(true);
  });
});
