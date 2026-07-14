import { RiskLimit, CreateRiskLimitInput } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "risk-engine:limit-service" });

export class RiskLimitService {
  private limits: Map<string, RiskLimit> = new Map();
  private counter = 0;

  constructor(private eventBus: EventBus) {}

  async setLimit(input: CreateRiskLimitInput): Promise<RiskLimit> {
    const now = new Date();
    const effectiveFrom = input.effectiveFrom || now;
    const limit: RiskLimit = {
      id: `limit-${++this.counter}`,
      type: input.type,
      scope: input.scope,
      symbol: input.symbol,
      sector: input.sector,
      assetClass: input.assetClass,
      portfolioId: input.portfolioId,
      value: input.value,
      current: 0,
      effectiveFrom,
      effectiveTo: input.effectiveTo,
      isActive: true,
      metadata: {},
    };

    this.limits.set(limit.id, limit);
    logger.info("Risk limit set", { limitId: limit.id, type: limit.type, value: limit.value });
    return limit;
  }

  async getLimit(limitId: string): Promise<RiskLimit> {
    const limit = this.limits.get(limitId);
    if (!limit) throw new Error("Risk limit not found");
    return limit;
  }

  async listLimits(portfolioId?: string): Promise<RiskLimit[]> {
    return Array.from(this.limits.values()).filter((l) => {
      if (portfolioId) return l.portfolioId === portfolioId;
      return true;
    });
  }

  async updateCurrent(type: string, value: number): Promise<void> {
    for (const limit of this.limits.values()) {
      if (limit.type === type && limit.isActive) {
        limit.current = value;
      }
    }
  }

  getLimits(): RiskLimit[] {
    return Array.from(this.limits.values());
  }
}
