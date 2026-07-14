import { Portfolio, CreatePortfolioInput } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "portfolio-engine:portfolio-service" });

export class PortfolioService {
  private portfolios: Map<string, Portfolio> = new Map();
  private ownerIndex: Map<string, Set<string>> = new Map();
  private nameIndex: Map<string, Set<string>> = new Map();

  constructor(private eventBus: EventBus) {}

  async createPortfolio(input: CreatePortfolioInput): Promise<Portfolio> {
    const existingOwnerSet = this.nameIndex.get(input.name);
    if (existingOwnerSet && existingOwnerSet.has(input.ownerId)) {
      throw new Error(`Portfolio ${input.name} already exists for owner`);
    }

    const now = new Date();
    const portfolio: Portfolio = {
      id: crypto.randomUUID(),
      name: input.name,
      ownerId: input.ownerId,
      cash: input.cash ?? 0,
      currency: input.currency ?? "USD",
      createdAt: now,
      updatedAt: now,
      metadata: input.metadata ?? {},
    };

    this.portfolios.set(portfolio.id, portfolio);

    const ownerSet = this.ownerIndex.get(input.ownerId) || new Set();
    ownerSet.add(portfolio.id);
    this.ownerIndex.set(input.ownerId, ownerSet);

    const nameSet = this.nameIndex.get(input.name) || new Set();
    nameSet.add(input.ownerId);
    this.nameIndex.set(input.name, nameSet);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "portfolio-engine",
      type: "portfolio.created",
      version: "1",
      payload: { portfolio },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Portfolio created", { portfolioId: portfolio.id, name: portfolio.name });
    return portfolio;
  }

  async getPortfolio(portfolioId: string): Promise<Portfolio> {
    const portfolio = this.portfolios.get(portfolioId);
    if (!portfolio) throw new Error("Portfolio not found");
    return portfolio;
  }

  async deletePortfolio(portfolioId: string): Promise<void> {
    const portfolio = await this.getPortfolio(portfolioId);
    this.portfolios.delete(portfolioId);

    const ownerSet = this.ownerIndex.get(portfolio.ownerId);
    if (ownerSet) {
      ownerSet.delete(portfolioId);
      if (ownerSet.size === 0) this.ownerIndex.delete(portfolio.ownerId);
    }

    const nameSet = this.nameIndex.get(portfolio.name);
    if (nameSet) {
      nameSet.delete(portfolio.ownerId);
      if (nameSet.size === 0) this.nameIndex.delete(portfolio.name);
    }
  }

  async listPortfolios(ownerId: string): Promise<Portfolio[]> {
    const ids = this.ownerIndex.get(ownerId);
    if (!ids) return [];
    return Array.from(ids).map((id) => this.portfolios.get(id)!).filter(Boolean);
  }

  async updateCash(portfolioId: string, amount: number): Promise<Portfolio> {
    const portfolio = await this.getPortfolio(portfolioId);
    portfolio.cash += amount;
    portfolio.updatedAt = new Date();
    this.portfolios.set(portfolioId, portfolio);
    return portfolio;
  }
}
