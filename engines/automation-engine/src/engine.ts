import { createLogger } from "@enaltrading/logger";
import { Strategy, StrategyStatus, Workflow, WorkflowStatus, Task, TaskStatus, AutomationEvent, AutomationEventType, Trigger, Rule, ExecutionContext } from "@enaltrading/types";
import { evaluateTrigger } from "./domain/trigger";
import { evaluateStrategy, executeAction } from "./domain/strategy";
import { executeWorkflow } from "./domain/workflow";
import { Scheduler } from "./scheduler";
import { createExecutionConsumer, createAutomationEventFromExecution } from "./consumer/execution-consumer";

const logger = createLogger({ name: "automation-engine" });

type EventHandler = (event: AutomationEvent) => void;

function toMetadata(context: Partial<ExecutionContext> = {}): Record<string, unknown> {
  return {
    traceId: context.traceId || `automation-${Date.now()}`,
    correlationId: context.correlationId,
    idempotencyKey: context.idempotencyKey,
    strategyId: context.strategyId,
    workflowId: context.workflowId,
    taskId: context.taskId,
    userId: context.userId,
    sessionId: context.sessionId,
    initiatedBy: context.initiatedBy,
  };
}

export class AutomationEngine {
  private name = "automation";
  private version = "1.0.0";
  private strategies: Map<string, Strategy> = new Map();
  private workflows: Map<string, Workflow> = new Map();
  private tasks: Map<string, Task> = new Map();
  private triggers: Map<string, Trigger> = new Map();
  private eventHandlers: EventHandler[] = [];
  private scheduler: Scheduler;
  private executionConsumer: ReturnType<typeof createExecutionConsumer>;

  constructor() {
    this.scheduler = new Scheduler();
    this.executionConsumer = createExecutionConsumer();
    this.executionConsumer.onExecutionEvent((event) => {
      const automationEvent = createAutomationEventFromExecution(event);
      if (automationEvent) {
        this.emit(automationEvent.type, automationEvent.source, automationEvent.payload, automationEvent.metadata);
      }
    });
  }

  onEvent(handler: EventHandler): () => void {
    this.eventHandlers.push(handler);
    return () => {
      this.eventHandlers = this.eventHandlers.filter((h) => h !== handler);
    };
  }

  onExecutionEvent(handler: (event: import("@enaltrading/types").ExecutionEvent) => void): () => void {
    return this.executionConsumer.onExecutionEvent(handler);
  }

  receiveExecutionEvent(event: import("@enaltrading/types").ExecutionEvent): void {
    this.executionConsumer.consume(event);
  }

  private emit(
    type: AutomationEventType,
    source: string,
    payload: Record<string, unknown> = {},
    metadata?: Record<string, unknown>
  ): void {
    const event: AutomationEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      source,
      type,
      version: this.version,
      payload,
      metadata: {
        traceId: `automation-${Date.now()}`,
        ...metadata,
      },
    };
    for (const handler of this.eventHandlers) {
      try {
        handler(event);
      } catch (error) {
        logger.error("Event handler failed", { error, eventId: event.id });
      }
    }
  }

  async initialize(): Promise<void> {
    logger.info("Initializing Automation Engine", { version: this.version });
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async createStrategy(params: Partial<Strategy>): Promise<Strategy> {
    const now = new Date();
    const strategy: Strategy = {
      id: params.id || `strategy-${Date.now()}`,
      name: params.name || "Untitled Strategy",
      description: params.description,
      status: "draft",
      rules: params.rules || [],
      createdAt: now,
      updatedAt: now,
      metadata: params.metadata || {},
    };
    this.strategies.set(strategy.id, strategy);
    this.emit("automation.strategy.created", this.name, { strategyId: strategy.id, strategyName: strategy.name }, toMetadata(strategy.metadata));
    return strategy;
  }

  async startStrategy(strategyId: string): Promise<Strategy> {
    const strategy = this.strategies.get(strategyId);
    if (!strategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }
    if (strategy.status === "active") {
      return strategy;
    }
    const updated: Strategy = { ...strategy, status: "active", updatedAt: new Date() };
    this.strategies.set(strategyId, updated);
    this.emit("automation.strategy.started", this.name, { strategyId, strategyName: updated.name }, toMetadata(updated.metadata));
    return updated;
  }

  async stopStrategy(strategyId: string): Promise<Strategy> {
    const strategy = this.strategies.get(strategyId);
    if (!strategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }
    const updated: Strategy = { ...strategy, status: "stopped", updatedAt: new Date() };
    this.strategies.set(strategyId, updated);
    this.emit("automation.strategy.stopped", this.name, { strategyId, strategyName: updated.name }, toMetadata(updated.metadata));
    return updated;
  }

  async completeStrategy(strategyId: string): Promise<Strategy> {
    const strategy = this.strategies.get(strategyId);
    if (!strategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }
    const updated: Strategy = { ...strategy, status: "completed", updatedAt: new Date() };
    this.strategies.set(strategyId, updated);
    this.emit("automation.strategy.completed", this.name, { strategyId, strategyName: updated.name }, toMetadata(updated.metadata));
    return updated;
  }

  async failStrategy(strategyId: string, error?: string): Promise<Strategy> {
    const strategy = this.strategies.get(strategyId);
    if (!strategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }
    const updated: Strategy = { ...strategy, status: "error", updatedAt: new Date() };
    this.strategies.set(strategyId, updated);
    this.emit("automation.strategy.failed", this.name, { strategyId, strategyName: updated.name, error }, toMetadata(updated.metadata));
    return updated;
  }

  async listStrategies(): Promise<Strategy[]> {
    return Array.from(this.strategies.values());
  }

  async evaluateStrategy(strategyId: string, context: Record<string, unknown>): Promise<{ matched: boolean; rule?: Rule; actions?: ReturnType<typeof executeAction>[] }> {
    const strategy = this.strategies.get(strategyId);
    if (!strategy) {
      throw new Error(`Strategy not found: ${strategyId}`);
    }
    const result = evaluateStrategy(strategy, context);
    return {
      matched: result.matched,
      rule: result.matchedRule,
      actions: result.actions.map((action) => executeAction(action, context)),
    };
  }

  async registerTrigger(trigger: Trigger): Promise<Trigger> {
    this.triggers.set(trigger.id, trigger);
    return trigger;
  }

  async evaluateTrigger(triggerId: string, context: Record<string, unknown>): Promise<{ fired: boolean; reason?: string }> {
    const trigger = this.triggers.get(triggerId);
    if (!trigger) {
      throw new Error(`Trigger not found: ${triggerId}`);
    }
    const result = evaluateTrigger(trigger, context);
      if (result.fired && result.event) {
        this.emit("automation.trigger.fired", this.name, { triggerId, triggerType: trigger.type, triggerName: trigger.name }, toMetadata(trigger.metadata));
      }
    return { fired: result.fired, reason: result.reason };
  }

  async createWorkflow(params: Partial<Workflow>): Promise<Workflow> {
    const now = new Date();
    const context: ExecutionContext = params.context || {
      id: `ctx-${Date.now()}`,
      traceId: `workflow-${Date.now()}`,
      timestamp: now,
      metadata: {},
    };
    const workflow: Workflow = {
      id: params.id || `workflow-${Date.now()}`,
      name: params.name || "Untitled Workflow",
      description: params.description,
      status: "draft",
      steps: params.steps || [],
      context,
      createdAt: now,
      updatedAt: now,
      metadata: params.metadata || {},
    };
    this.workflows.set(workflow.id, workflow);
    this.emit("automation.workflow.created", this.name, { workflowId: workflow.id, workflowName: workflow.name }, toMetadata(workflow.context));
    return workflow;
  }

  async startWorkflow(workflowId: string): Promise<Workflow> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow not found: ${workflowId}`);
    }
    if (workflow.status === "running") {
      return workflow;
    }
    const updated: Workflow = { ...workflow, status: "running", updatedAt: new Date() };
    this.workflows.set(workflowId, updated);
    this.emit("automation.workflow.started", this.name, { workflowId, workflowName: updated.name }, toMetadata(updated.context));

    const result = await executeWorkflow(updated);
    const finalStatus: WorkflowStatus = result.status === "completed" ? "completed" : "failed";
    const finalWorkflow: Workflow = { ...updated, status: finalStatus, updatedAt: new Date() };
    this.workflows.set(workflowId, finalWorkflow);

    for (const stepEvent of result.stepEvents || []) {
      this.emit(stepEvent.type, this.name, stepEvent.payload, toMetadata(finalWorkflow.context));
    }

    this.emit("automation.workflow.completed", this.name, { workflowId, status: finalStatus, error: result.error }, toMetadata(finalWorkflow.context));

    return finalWorkflow;
  }

  async listWorkflows(): Promise<Workflow[]> {
    return Array.from(this.workflows.values());
  }

  async createTask(params: Partial<Task>): Promise<Task> {
    const now = new Date();
    const task: Task = {
      id: params.id || `task-${Date.now()}`,
      workflowId: params.workflowId,
      strategyId: params.strategyId,
      name: params.name || "Untitled Task",
      status: "pending",
      payload: params.payload || {},
      context: params.context || {
        id: `ctx-${Date.now()}`,
        traceId: `task-${Date.now()}`,
        timestamp: now,
        metadata: {},
      },
      attempt: 0,
      maxAttempts: params.maxAttempts || 3,
      createdAt: now,
      updatedAt: now,
      metadata: params.metadata || {},
    };
    this.tasks.set(task.id, task);
    this.emit("automation.task.scheduled", this.name, { taskId: task.id, taskName: task.name }, toMetadata(task.context));
    return task;
  }

  async runTask(taskId: string): Promise<Task> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }
    await this.scheduler.executeTask(task);
    const updated = this.tasks.get(taskId) || task;
    return updated;
  }

  async listTasks(): Promise<Task[]> {
    return Array.from(this.tasks.values());
  }
}
