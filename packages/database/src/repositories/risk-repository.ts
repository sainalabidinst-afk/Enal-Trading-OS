import { Database } from "../index";
import { riskLimits, riskAlerts, exposures, NewRiskLimit, NewRiskAlert, NewExposure } from "../schemas/risk";
import { eq, desc } from "drizzle-orm";

export class RiskRepository {
  constructor(private db: Database) {}

  async createLimit(limit: NewRiskLimit): Promise<any> {
    const [result] = await (this.db as any).insert(riskLimits).values(limit).returning();
    return result;
  }

  async getLimit(id: string): Promise<any> {
    const [result] = await (this.db as any).select().from(riskLimits).where(eq(riskLimits.id, id)).limit(1);
    return result;
  }

  async listLimits(portfolioId?: string): Promise<any[]> {
    let query = (this.db as any).select().from(riskLimits);
    if (portfolioId) query = query.where(eq(riskLimits.portfolioId, portfolioId));
    return query.orderBy(desc(riskLimits.createdAt));
  }

  async updateLimit(id: string, data: any): Promise<any> {
    const [result] = await (this.db as any).update(riskLimits).set({ ...data, updatedAt: new Date() }).where(eq(riskLimits.id, id)).returning();
    return result;
  }

  async createAlert(alert: NewRiskAlert): Promise<any> {
    const [result] = await (this.db as any).insert(riskAlerts).values(alert).returning();
    return result;
  }

  async getAlerts(portfolioId?: string): Promise<any[]> {
    let query = (this.db as any).select().from(riskAlerts);
    if (portfolioId) query = query.where(eq(riskAlerts.portfolioId, portfolioId));
    return query.orderBy(desc(riskAlerts.timestamp));
  }

  async acknowledgeAlert(id: string, userId: string): Promise<any> {
    const [result] = await (this.db as any).update(riskAlerts).set({ acknowledged: "true", acknowledgedBy: userId, acknowledgedAt: new Date() }).where(eq(riskAlerts.id, id)).returning();
    return result;
  }

  async recordExposure(portfolioId: string, exposureList: NewExposure[]): Promise<void> {
    await (this.db as any).delete(exposures).where(eq(exposures.portfolioId, portfolioId));
    await (this.db as any).insert(exposures).values(exposureList);
  }

  async getExposures(portfolioId: string): Promise<any[]> {
    return (this.db as any).select().from(exposures).where(eq(exposures.portfolioId, portfolioId));
  }
}
