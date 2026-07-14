import { createLogger } from "@enaltrading/logger";
import { Saga, SagaStatus, Workflow, WorkflowStatus, OrchestratorEvent, OrchestratorEventType, ExecutionContext } from "@enaltrading/types";
import { DatabaseConnection, SagaStore } from "@enaltrading/persistence";
import { orchestrateWorkflow } from "./domain/workflow";
import { createSagaManager, SagaManager } from "./saga/orchestrator";

const logger = createLogger({ name: "orchestrator-engine" });

type EventHandler = (event: OrchestratorEvent) => void;

function toMetadata(context: ExecutionContext): Record<string, unknown> {
  return {
    traceId: context.traceId,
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

export class OrchestratorEngine {
  private name = "orchestrator";
  private version = "1.0.0";
  private sagas: Map<string, Saga> = new Map();
  private workflows: Map<string, Workflow> = new Map();
  private eventHandlers: EventHandler[] = [];
  private sagaManager: SagaManager;
  private sagaStore?: SagaStore;

  constructor(db?: DatabaseConnection) {
    this.sagaManager = createSagaManager();
    if (db) {
      this.sagaStore = new SagaStore(db);
    }
  }

  onEvent(handler: EventHandler): () => void {
    this.eventHandlers.push(handler);
    return () => {
      this.eventHandlers = this.eventHandlers.filter((h) => h !== handler);
    };
  }

  private emit(type: OrchestratorEventType, source: string, payload: Record<string, unknown> = {}, metadata?: Record<string, unknown>): void {
    const eventMetadata = metadata ? { ...metadata } : {};
    const event: OrchestratorEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      source,
      type,
      version: this.version,
      payload,
      metadata: {
        ...eventMetadata,
        traceId: (eventMetadata.traceId as string | undefined) || `orchestrator-${Date.now()}`,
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
    logger.info("Initializing Orchestrator Engine", { version: this.version });
    if (this.sagaStore) {
      const runningSagas = await this.sagaStore.listRunningSagas();
      const pendingSagas = await this.sagaStore.listPendingSagas();
      for (const saga of [...runningSagas, ...pendingSagas]) {
        this.sagas.set(saga.id, saga);
      }
      logger.info("Loaded persisted sagas", { count: this.sagas.size });
    }
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async startSaga(params: Partial<Saga>): Promise<Saga> {
    const now = new Date();
    const context: ExecutionContext = params.context || {
      id: `ctx-${Date.now()}`,
      traceId: `saga-${Date.now()}`,
      timestamp: now,
      metadata: {},
    };
    const saga: Saga = {
      id: params.id || `saga-${Date.now()}`,
      name: params.name || "Untitled Saga",
      description: params.description,
      status: "pending",
      steps: params.steps || [],
      currentStepIndex: 0,
      context,
      createdAt: now,
      updatedAt: now,
      metadata: params.metadata || {},
    };
    this.sagas.set(saga.id, saga);
    this.emit("orchestrator.saga.started", this.name, { sagaId: saga.id, sagaName: saga.name, stepCount: saga.steps.length }, toMetadata(saga.context));

    if (this.sagaStore) {
      await this.sagaStore.saveSaga(saga);
      await this.sagaStore.appendSagaEvent(saga.id, {
        type: "orchestrator.saga.started",
        payload: { sagaId: saga.id, sagaName: saga.name, stepCount: saga.steps.length },
        metadata: toMetadata(saga.context),
      });
    }

    const result = await this.sagaManager.startSaga(saga);
    this.sagas.set(saga.id, result);

    if (this.sagaStore) {
      await this.sagaStore.saveSaga(result);
    }

    return result;
  }

  async getSaga(sagaId: string): Promise<Saga> {
    const saga = this.sagas.get(sagaId);
    if (!saga && this.sagaStore) {
      const persisted = await this.sagaStore.getSaga(sagaId);
      if (persisted) {
        this.sagas.set(sagaId, persisted);
        return persisted;
      }
    }
    if (!saga) {
      throw new Error(`Saga not found: ${sagaId}`);
    }
    const managerSaga = this.sagaManager.getSaga(sagaId);
    return managerSaga || saga;
  }

  async retrySagaStep(sagaId: string, stepIndex: number): Promise<Saga> {
    const saga = await this.sagaManager.retrySagaStep(sagaId, stepIndex);
    this.sagas.set(sagaId, saga);
    this.emit("orchestrator.saga.step.completed", this.name, { sagaId, stepIndex }, toMetadata(saga.context));

    if (this.sagaStore) {
      await this.sagaStore.saveSaga(saga);
      await this.sagaStore.appendSagaEvent(sagaId, {
        type: "orchestrator.saga.step.completed",
        payload: { sagaId, stepIndex },
        metadata: toMetadata(saga.context),
      });
    }

    return saga;
  }

  async compensateSaga(sagaId: string): Promise<Saga> {
    const saga = await this.sagaManager.compensateSaga(sagaId);
    this.sagas.set(sagaId, saga);
    this.emit("orchestrator.saga.compensated", this.name, { sagaId }, toMetadata(saga.context));

    if (this.sagaStore) {
      await this.sagaStore.saveSaga(saga);
      await this.sagaStore.appendSagaEvent(sagaId, {
        type: "orchestrator.saga.compensated",
        payload: { sagaId },
        metadata: toMetadata(saga.context),
      });
    }

    return saga;
  }

  async listSagas(): Promise<Saga[]> {
    return Array.from(this.sagas.values());
  }

  async orchestrateWorkflow(params: Partial<Workflow>): Promise<Workflow> {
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
    this.emit("orchestrator.workflow.started", this.name, { workflowId: workflow.id, workflowName: workflow.name }, toMetadata(workflow.context));

    const result = await orchestrateWorkflow(workflow);
    const finalStatus: WorkflowStatus = result.status === "completed" ? "completed" : "failed";
    const finalWorkflow: Workflow = { ...workflow, status: finalStatus, updatedAt: new Date() };
    this.workflows.set(workflow.id, finalWorkflow);
    this.emit("orchestrator.workflow.completed", this.name, { workflowId: workflow.id, status: finalStatus, error: result.error }, toMetadata(finalWorkflow.context));

    return finalWorkflow;
  }

  async getWorkflow(workflowId: string): Promise<Workflow> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow not found: ${workflowId}`);
    }
    return workflow;
  }

  async listWorkflows(): Promise<Workflow[]> {
    return Array.from(this.workflows.values());
  }
}
