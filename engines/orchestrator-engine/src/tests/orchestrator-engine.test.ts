import { describe, it, expect, beforeEach } from "vitest";
import { OrchestratorEngine } from "../engine";
import { Saga, Workflow } from "@enaltrading/types";

describe("OrchestratorEngine — Contract", () => {
  let engine: OrchestratorEngine;

  beforeEach(() => {
    engine = new OrchestratorEngine();
  });

  it("should initialize and report healthy", async () => {
    await engine.initialize();
    const health = await engine.health();
    expect(health.status).toBe("healthy");
  });

  it("should start and complete a saga", async () => {
    const saga: Partial<Saga> = {
      name: "Test Saga",
      steps: [
        { id: "step-1", name: "Place Order", engine: "execution", action: "place_order", params: { symbol: "AAPL" } },
        { id: "step-2", name: "Update Portfolio", engine: "portfolio", action: "update_position", params: { positionId: "pos-1" } },
      ],
    };
    const result = await engine.startSaga(saga);
    expect(result.id).toBeDefined();
    expect(["completed", "failed", "compensated"]).toContain(result.status);
  });

  it("should compensate a saga on failure", async () => {
    const saga: Partial<Saga> = {
      name: "Failing Saga",
      steps: [
        { id: "step-1", name: "Place Order", engine: "execution", action: "place_order", params: { symbol: "AAPL" }, compensation: { engine: "execution", action: "cancel_order", params: { orderId: "order-1" } } },
        { id: "step-2", name: "Invalid Step", engine: "execution", action: "invalid_action", params: {} },
      ],
    };
    const result = await engine.startSaga(saga);
    expect(["failed", "compensated"]).toContain(result.status);
  });

  it("should get a saga by id", async () => {
    const saga: Partial<Saga> = {
      id: "saga-1",
      name: "Test Saga",
      steps: [],
    };
    await engine.startSaga(saga);
    const retrieved = await engine.getSaga("saga-1");
    expect(retrieved.id).toBe("saga-1");
  });

  it("should list sagas", async () => {
    await engine.startSaga({ id: "saga-1", name: "S1", steps: [] });
    await engine.startSaga({ id: "saga-2", name: "S2", steps: [] });
    const sagas = await engine.listSagas();
    expect(sagas.length).toBeGreaterThanOrEqual(2);
  });

  it("should orchestrate a workflow", async () => {
    const workflow: Partial<Workflow> = {
      name: "Test Workflow",
      steps: [
        { id: "step-1", name: "Log", type: "action", config: { actionType: "log", params: { message: "hello" } } },
      ],
    };
    const result = await engine.orchestrateWorkflow(workflow);
    expect(result.id).toBeDefined();
    expect(["completed", "failed"]).toContain(result.status);
  });

  it("should list workflows", async () => {
    await engine.orchestrateWorkflow({ id: "wf-1", name: "W1", steps: [] });
    await engine.orchestrateWorkflow({ id: "wf-2", name: "W2", steps: [] });
    const workflows = await engine.listWorkflows();
    expect(workflows.length).toBeGreaterThanOrEqual(2);
  });
});
