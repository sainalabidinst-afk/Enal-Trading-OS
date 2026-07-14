import { describe, it, expect, beforeEach } from "vitest";
import { OrchestratorEngine } from "../../engines/orchestrator-engine/src/engine";
import { OrchestratorEvent } from "@enaltrading/types";
import { createEngineContext } from "./harness/engine-lifecycle";

describe("IR-002 — Execution failure → saga compensation", () => {
  let ctx: ReturnType<typeof createEngineContext>;

  beforeEach(() => {
    ctx = createEngineContext();
  });

  it("should start saga and emit orchestrator.saga.started", async () => {
    const saga = await ctx.orchestrator.startSaga({
      name: "Test Saga",
      steps: [
        {
          id: "step-1",
          engine: "execution",
          action: "place_order",
          params: { symbol: "TEST", quantity: 100 },
        },
      ],
    });

    expect(["completed", "failed", "compensated"]).toContain(saga.status);
    ctx.capture.assertPublished("orchestrator", "orchestrator.saga.started");
  });

  it("should compensate saga and emit orchestrator.saga.compensated", async () => {
    const saga = await ctx.orchestrator.startSaga({
      name: "Test Saga",
      steps: [
        {
          id: "step-1",
          engine: "execution",
          action: "place_order",
          params: { symbol: "TEST", quantity: 100 },
          compensation: {
            action: "cancel_order",
            params: { orderId: "order-1" },
          },
        },
      ],
    });

    const compensated = await ctx.orchestrator.compensateSaga(saga.id);
    expect(compensated.status).toBe("compensated");
    ctx.capture.assertPublished("orchestrator", "orchestrator.saga.compensated");
  });

  it("should include traceId in saga events", async () => {
    const saga = await ctx.orchestrator.startSaga({
      name: "Test Saga",
      context: {
        id: `ctx-${Date.now()}`,
        traceId: `saga-${Date.now()}`,
        timestamp: new Date(),
        metadata: {},
      },
      steps: [
        {
          id: "step-1",
          engine: "execution",
          action: "place_order",
          params: { symbol: "TEST", quantity: 100 },
        },
      ],
    });

    const events = ctx.capture.getEvents({ source: "orchestrator" });
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event.metadata.traceId, `traceId missing in ${event.type}`).toBeDefined();
    }
  });
});
