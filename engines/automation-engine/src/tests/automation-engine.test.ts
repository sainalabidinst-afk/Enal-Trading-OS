import { describe, it, expect, vi, beforeEach } from "vitest";
import { AutomationEngine } from "../engine";
import { Strategy, Trigger, Workflow, Task } from "@enaltrading/types";

describe("AutomationEngine — Contract", () => {
  let engine: AutomationEngine;

  beforeEach(() => {
    engine = new AutomationEngine();
  });

  it("should initialize and report healthy", async () => {
    await engine.initialize();
    const health = await engine.health();
    expect(health.status).toBe("healthy");
  });

  it("should create and start a strategy", async () => {
    const strategy = await engine.createStrategy({
      name: "Test Strategy",
      description: "Test",
      rules: [],
    });
    expect(strategy.id).toBeDefined();
    expect(strategy.name).toBe("Test Strategy");
    expect(strategy.status).toBe("draft");

    const started = await engine.startStrategy(strategy.id);
    expect(started.status).toBe("active");
  });

  it("should stop a strategy", async () => {
    const strategy = await engine.createStrategy({ name: "Test", rules: [] });
    await engine.startStrategy(strategy.id);
    const stopped = await engine.stopStrategy(strategy.id);
    expect(stopped.status).toBe("stopped");
  });

  it("should list strategies", async () => {
    await engine.createStrategy({ id: "s1", name: "S1", rules: [] });
    await engine.createStrategy({ id: "s2", name: "S2", rules: [] });
    const strategies = await engine.listStrategies();
    expect(strategies).toHaveLength(2);
  });

  it("should register and evaluate a cron trigger", async () => {
    const trigger: Trigger = {
      id: "trigger-1",
      name: "Daily Trigger",
      type: "cron",
      enabled: true,
      config: { schedule: "0 9 * * *" },
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: {},
    };
    await engine.registerTrigger(trigger);
    const result = await engine.evaluateTrigger("trigger-1", {});
    expect(result.fired).toBe(true);
  });

  it("should not evaluate a disabled trigger", async () => {
    const trigger: Trigger = {
      id: "trigger-2",
      name: "Disabled",
      type: "cron",
      enabled: false,
      config: { schedule: "0 9 * * *" },
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: {},
    };
    await engine.registerTrigger(trigger);
    const result = await engine.evaluateTrigger("trigger-2", {});
    expect(result.fired).toBe(false);
    expect(result.reason).toBe("Trigger is disabled");
  });

  it("should create and start a workflow", async () => {
    const workflow = await engine.createWorkflow({
      name: "Test Workflow",
      steps: [
        { id: "step-1", name: "Log", type: "action", config: { actionType: "log", params: { message: "hello" } } },
      ],
    });
    expect(workflow.id).toBeDefined();
    expect(workflow.status).toBe("draft");

    const started = await engine.startWorkflow(workflow.id);
    expect(["completed", "failed"]).toContain(started.status);
  });

  it("should create and run a task", async () => {
    await engine.createTask({ id: "task-1", name: "Test Task", payload: { type: "execute_order", params: { symbol: "AAPL" } } });
    const runTask = await engine.createTask({ id: "task-2", name: "Run Task", payload: { type: "execute_order", params: { symbol: "AAPL" } } });
    await engine.runTask(runTask.id);
    const tasks = await engine.listTasks();
    expect(tasks.length).toBeGreaterThanOrEqual(2);
  });

  it("should emit events on strategy lifecycle", async () => {
    const handler = vi.fn();
    engine.onEvent(handler);

    const strategy = await engine.createStrategy({ name: "Event Test", rules: [] });
    await engine.startStrategy(strategy.id);
    await engine.stopStrategy(strategy.id);

    const eventTypes = handler.mock.calls.map((c) => c[0].type);
    expect(eventTypes).toContain("automation.strategy.created");
    expect(eventTypes).toContain("automation.strategy.started");
    expect(eventTypes).toContain("automation.strategy.stopped");
  });
});
