import { Database } from "../index";
import { orders, fills, auditTrail, Order, NewOrder, NewFill, NewAuditTrailEntry } from "../schemas/execution";
import { eq, desc, sql, and } from "drizzle-orm";

export class ExecutionRepository {
  constructor(private db: Database) {}

  async createOrder(order: NewOrder): Promise<Order> {
    const [result] = await (this.db as any).insert(orders).values(order).returning();
    return result as Order;
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const [result] = await (this.db as any).select().from(orders).where(eq(orders.id, id)).limit(1);
    return result as Order | undefined;
  }

  async getOrderByClientOrderId(clientOrderId: string): Promise<Order | undefined> {
    const [result] = await (this.db as any).select().from(orders).where(eq(orders.clientOrderId, clientOrderId)).limit(1);
    return result as Order | undefined;
  }

  async getOrderByIdempotencyKey(idempotencyKey: string): Promise<Order | undefined> {
    const [result] = await (this.db as any).select().from(orders).where(eq(orders.idempotencyKey, idempotencyKey)).limit(1);
    return result as Order | undefined;
  }

  async updateOrder(id: string, data: Partial<Order>): Promise<Order | undefined> {
    const [result] = await (this.db as any).update(orders).set({ ...data, updatedAt: new Date() }).where(eq(orders.id, id)).returning();
    return result as Order | undefined;
  }

  async listOrders(portfolioId?: string, symbolId?: string, status?: string): Promise<Order[]> {
    let query = (this.db as any).select().from(orders);
    const conditions = [];
    if (portfolioId) conditions.push(eq(orders.portfolioId, portfolioId));
    if (symbolId) conditions.push(eq(orders.symbolId, symbolId));
    if (status) conditions.push(eq(orders.status, status as any));
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    return query.orderBy(desc(orders.createdAt)) as Promise<Order[]>;
  }

  async createFill(fill: NewFill): Promise<any> {
    const [result] = await (this.db as any).insert(fills).values(fill).returning();
    return result;
  }

  async getFills(orderId: string): Promise<any[]> {
    return (this.db as any).select().from(fills).where(eq(fills.orderId, orderId)).orderBy(desc(fills.timestamp));
  }

  async createAuditTrail(entry: NewAuditTrailEntry): Promise<any> {
    const [result] = await (this.db as any).insert(auditTrail).values(entry).returning();
    return result;
  }

  async getAuditTrail(orderId: string): Promise<any[]> {
    return (this.db as any).select().from(auditTrail).where(eq(auditTrail.orderId, orderId)).orderBy(desc(auditTrail.timestamp));
  }

  async countOrders(portfolioId?: string): Promise<number> {
    let query = (this.db as any).select({ count: sql<number>`count(*)` }).from(orders);
    if (portfolioId) {
      query = query.where(eq(orders.portfolioId, portfolioId));
    }
    const [result] = await query;
    return Number((result as any)?.count || 0);
  }
}
