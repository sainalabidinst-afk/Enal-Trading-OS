import { Database } from "../index";
import { portfolios, positions, pnlHistory, allocations, NewPortfolio, NewPosition, NewPnLHistory, NewAllocation } from "../schemas/portfolio";
import { eq, desc } from "drizzle-orm";

export class PortfolioRepository {
  constructor(private db: Database) {}

  async createPortfolio(portfolio: NewPortfolio): Promise<any> {
    const [result] = await (this.db as any).insert(portfolios).values(portfolio).returning();
    return result;
  }

  async getPortfolio(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(portfolios).where(eq(portfolios.id, id)).limit(1);
    return result;
  }

  async listPortfolios(ownerId?: string): Promise<any[]> {
    let query = (this.db as any).select().from(portfolios);
    if (ownerId) query = query.where(eq(portfolios.ownerId, ownerId));
    return query.orderBy(desc(portfolios.createdAt));
  }

  async updatePortfolio(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(portfolios).set({ ...data, updatedAt: new Date() }).where(eq(portfolios.id, id)).returning();
    return result;
  }

  async createPosition(position: NewPosition): Promise<any> {
    const [result] = await (this.db as any).insert(positions).values(position).returning();
    return result;
  }

  async getPosition(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(positions).where(eq(positions.id, id)).limit(1);
    return result;
  }

  async getPositionsByPortfolio(portfolioId: string): Promise<any[]> {
    return (this.db as any).select().from(positions).where(eq(positions.portfolioId, portfolioId));
  }

  async updatePosition(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(positions).set({ ...data, updatedAt: new Date() }).where(eq(positions.id, id)).returning();
    return result;
  }

  async createPnLHistory(entry: NewPnLHistory): Promise<any> {
    const [result] = await (this.db as any).insert(pnlHistory).values(entry).returning();
    return result;
  }

  async getPnLHistory(portfolioId: string, limit = 100): Promise<any[]> {
    return (this.db as any).select().from(pnlHistory).where(eq(pnlHistory.portfolioId, portfolioId)).orderBy(desc(pnlHistory.timestamp)).limit(limit);
  }

  async createAllocation(allocation: NewAllocation): Promise<any> {
    const [result] = await (this.db as any).insert(allocations).values(allocation).returning();
    return result;
  }

  async getAllocations(portfolioId: string): Promise<any[]> {
    return (this.db as any).select().from(allocations).where(eq(allocations.portfolioId, portfolioId));
  }
}
