import { Position, PnLHistory, PortfolioSummary } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "portfolio-engine:pnl-service" });

export class PnLService {
  private history: Map<string, PnLHistory[]> = new Map();

  constructor(private eventBus: EventBus) {}

  recordPnL(portfolioId: string, positions: Position[]): PnLHistory {
    const now = new Date();
    const realized = positions.reduce((sum, p) => sum + p.realizedPnL, 0);
    const unrealized = positions.reduce((sum, p) => sum + p.unrealizedPnL, 0);
    const total = realized + unrealized;

    const entry: PnLHistory = {
      id: crypto.randomUUID(),
      portfolioId,
      time: now,
      realizedPnL: realized,
      unrealizedPnL: unrealized,
      totalPnL: total,
      metadata: {},
    };

    const list = this.history.get(portfolioId) || [];
    list.push(entry);
    this.history.set(portfolioId, list);

    this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "portfolio-engine",
      type: "portfolio.pnl.updated",
      version: "1",
      payload: { portfolioId, totalPnL: total },
      metadata: { traceId: crypto.randomUUID() },
    });

    return entry;
  }

  getHistory(portfolioId: string, period?: string): PnLHistory[] {
    const list = this.history.get(portfolioId) || [];
    if (!period) return list;
    const days = parseInt(period.replace("d", "")) || 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return list.filter((h) => h.time >= cutoff);
  }

  calculateSummary(portfolioId: string, positions: Position[], cash: number): PortfolioSummary {
    const totalValue = positions.reduce((sum, p) => sum + p.currentPrice * p.quantity, 0) + cash;
    const totalPnL = positions.reduce((sum, p) => sum + p.realizedPnL + p.unrealizedPnL, 0);
    const totalCost = positions.reduce((sum, p) => sum + p.avgPrice * p.quantity, 0);
    const totalPnLPercent = totalCost > 0 ? (totalPnL / totalCost) * 100 : 0;

    const largest = positions.reduce(
      (max, p) => (p.currentPrice * p.quantity > max.value ? { symbol: p.symbolId, value: p.currentPrice * p.quantity } : max),
      { symbol: "", value: 0 }
    );
    const largestPosition = largest.symbol
      ? {
          symbol: largest.symbol,
          value: largest.value,
          percent: totalValue > 0 ? (largest.value / totalValue) * 100 : 0,
        }
      : undefined;

    const exposure = totalValue > 0 ? (totalValue - cash) / totalValue : 0;

    return {
      totalValue,
      totalPnL,
      totalPnLPercent,
      dayPnL: totalPnL,
      dayPnLPercent: totalPnLPercent,
      positions: positions.length,
      cash,
      exposure,
      largestPosition: largestPosition || { symbol: "", value: 0, percent: 0 },
    };
  }
}
