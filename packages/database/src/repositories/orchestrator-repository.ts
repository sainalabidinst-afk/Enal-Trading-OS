import { Database } from "../index";
import { sagas, sagaEvents, eventStore, deadLetterQueue, NewSaga, NewSagaEvent, NewEventStoreEntry, NewDeadLetterQueueEntry } from "../schemas/orchestrator";
import { eq, desc, and } from "drizzle-orm";

export class OrchestratorRepository {
  constructor(private db: Database) {}

  async createSaga(saga: NewSaga): Promise<any> {
    const [result] = await (this.db as any).insert(sagas).values(saga).returning();
    return result;
  }

  async getSaga(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(sagas).where(eq(sagas.id, id)).limit(1);
    return result;
  }

  async listSagas(status?: string): Promise<any[]> {
    let query = (this.db as any).select().from(sagas);
    if (status) query = query.where(eq(sagas.status, status as any));
    return query.orderBy(desc(sagas.createdAt));
  }

  async updateSaga(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(sagas).set({ ...data, updatedAt: new Date() }).where(eq(sagas.id, id)).returning();
    return result;
  }

  async createSagaEvent(event: NewSagaEvent): Promise<any> {
    const [result] = await (this.db as any).insert(sagaEvents).values(event).returning();
    return result;
  }

  async getSagaEvents(sagaId: string): Promise<any[]> {
    return (this.db as any).select().from(sagaEvents).where(eq(sagaEvents.sagaId, sagaId)).orderBy(desc(sagaEvents.timestamp));
  }

  async appendEvent(event: NewEventStoreEntry): Promise<any> {
    const [result] = await (this.db as any).insert(eventStore).values(event).returning();
    return result;
  }

  async getUnprocessedEvents(limit = 100): Promise<any[]> {
    return (this.db as any).select().from(eventStore).where(eq(eventStore.processed, false)).orderBy(eventStore.timestamp).limit(limit);
  }

  async markEventProcessed(id: string): Promise<void> {
    await (this.db as any).update(eventStore).set({ processed: true, processedAt: new Date() }).where(eq(eventStore.id, id));
  }

  async getProcessedEvents(type?: string, source?: string, limit = 1000): Promise<any[]> {
    const conditions = [eq(eventStore.processed, true)];
    if (type) conditions.push(eq(eventStore.type, type));
    if (source) conditions.push(eq(eventStore.source, source));
    return (this.db as any).select().from(eventStore).where(and(...conditions)).orderBy(desc(eventStore.timestamp)).limit(limit);
  }

  async getEventById(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(eventStore).where(eq(eventStore.id, id)).limit(1);
    return result;
  }

  async addToDeadLetterQueue(entry: NewDeadLetterQueueEntry): Promise<any> {
    const [result] = await (this.db as any).insert(deadLetterQueue).values(entry).returning();
    return result;
  }

  async getDeadLetterQueue(resolved?: boolean): Promise<any[]> {
    let query = (this.db as any).select().from(deadLetterQueue);
    if (resolved !== undefined) {
      query = query.where(eq(deadLetterQueue.resolved, resolved));
    }
    return query.orderBy(desc(deadLetterQueue.timestamp));
  }

  async resolveDeadLetterEntry(id: string): Promise<any> {
    const [result] = await (this.db as any).update(deadLetterQueue).set({ resolved: true, resolvedAt: new Date() }).where(eq(deadLetterQueue.id, id)).returning();
    return result;
  }
}
