import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-004 — traceId propagation", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should propagate traceId from execution to automation events", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    const executionEvents = ctx.capture.getEvents({ source: "execution" });
    const automationEvents = ctx.capture.getEvents({ source: "automation" });

    expect(executionEvents.length).toBeGreaterThan(0);
    expect(automationEvents.length).toBeGreaterThan(0);

    const executionTraceId = executionEvents[0].metadata.traceId;
    const automationTraceIds = automationEvents.map((e) => e.metadata.traceId);

    expect(automationTraceIds.every((id) => id === executionTraceId)).toBe(true);
  });

  it("should include traceId in all execution events", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
    });

    ctx.capture.assertTraceIdPresent();
  });
});
