import { describe, it, expect, beforeEach } from "vitest";
import { ExecutionEngine } from "../../engines/execution-engine/src/engine";
import { AutomationEngine } from "../../engines/automation-engine/src/engine";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-005 — correlationId propagation", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should propagate correlationId from execution to automation events", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      correlationId: "corr-123",
    });

    const executionEvents = ctx.capture.getEvents({ source: "execution" });
    const automationEvents = ctx.capture.getEvents({ source: "automation" });

    expect(executionEvents.length).toBeGreaterThan(0);
    expect(automationEvents.length).toBeGreaterThan(0);

    const executionCorrelationId = executionEvents[0].metadata.correlationId;
    expect(executionCorrelationId).toBe("corr-123");

    const automationCorrelationIds = automationEvents.map((e) => e.metadata.correlationId);
    expect(automationCorrelationIds.every((id) => id === "corr-123")).toBe(true);
  });

  it("should include correlationId in all events when provided", async () => {
    await ctx.execution.placeOrder({
      portfolioId: "portfolio-1",
      symbolId: "symbol-1",
      side: "buy",
      quantity: 100,
      price: 150.0,
      correlationId: "corr-456",
    });

    ctx.capture.assertCorrelationIdPresent();
  });
});
