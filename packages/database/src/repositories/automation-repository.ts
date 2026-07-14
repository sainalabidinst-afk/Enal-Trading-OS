import { Database } from "../index";
import { strategies, triggers, workflows, tasks, NewStrategy, NewTrigger, NewWorkflow, NewTask } from "../schemas/automation";
import { eq, desc } from "drizzle-orm";

export class AutomationRepository {
  constructor(private db: Database) {}

  async createStrategy(strategy: NewStrategy): Promise<any> {
    const [result] = await (this.db as any).insert(strategies).values(strategy).returning();
    return result;
  }

  async getStrategy(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(strategies).where(eq(strategies.id, id)).limit(1);
    return result;
  }

  async listStrategies(status?: string): Promise<any[]> {
    let query = (this.db as any).select().from(strategies);
    if (status) query = query.where(eq(strategies.status, status as any));
    return query.orderBy(desc(strategies.createdAt));
  }

  async updateStrategy(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(strategies).set({ ...data, updatedAt: new Date() }).where(eq(strategies.id, id)).returning();
    return result;
  }

  async createTrigger(trigger: NewTrigger): Promise<any> {
    const [result] = await (this.db as any).insert(triggers).values(trigger).returning();
    return result;
  }

  async getTrigger(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(triggers).where(eq(triggers.id, id)).limit(1);
    return result;
  }

  async listTriggers(strategyId?: string, enabled?: boolean): Promise<any[]> {
    let query = (this.db as any).select().from(triggers);
    if (strategyId) query = query.where(eq(triggers.strategyId, strategyId));
    if (enabled !== undefined) query = query.where(eq(triggers.enabled, enabled ? "true" : "false"));
    return query.orderBy(desc(triggers.createdAt));
  }

  async createWorkflow(workflow: NewWorkflow): Promise<any> {
    const [result] = await (this.db as any).insert(workflows).values(workflow).returning();
    return result;
  }

  async getWorkflow(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(workflows).where(eq(workflows.id, id)).limit(1);
    return result;
  }

  async listWorkflows(status?: string): Promise<any[]> {
    let query = (this.db as any).select().from(workflows);
    if (status) query = query.where(eq(workflows.status, status as any));
    return query.orderBy(desc(workflows.createdAt));
  }

  async updateWorkflow(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(workflows).set({ ...data, updatedAt: new Date() }).where(eq(workflows.id, id)).returning();
    return result;
  }

  async createTask(task: NewTask): Promise<any> {
    const [result] = await (this.db as any).insert(tasks).values(task).returning();
    return result;
  }

  async getTask(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(tasks).where(eq(tasks.id, id)).limit(1);
    return result;
  }

  async listTasks(workflowId?: string, strategyId?: string, status?: string): Promise<any[]> {
    let query = (this.db as any).select().from(tasks);
    if (workflowId) query = query.where(eq(tasks.workflowId, workflowId));
    if (strategyId) query = query.where(eq(tasks.strategyId, strategyId));
    if (status) query = query.where(eq(tasks.status, status as any));
    return query.orderBy(desc(tasks.createdAt));
  }

  async updateTask(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(tasks).set({ ...data, updatedAt: new Date() }).where(eq(tasks.id, id)).returning();
    return result;
  }
}
