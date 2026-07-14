import { PnLHistory, PortfolioMetrics } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "portfolio-engine:metrics-service" });

export class MetricsService {
  calculateMetrics(history: PnLHistory[]): PortfolioMetrics {
    if (history.length < 2) {
      return {};
    }

    const returns = history.slice(1).map((h, i) => {
      const prev = history[i].totalPnL;
      return prev !== 0 ? (h.totalPnL - prev) / Math.abs(prev) : 0;
    });

    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + (r - avgReturn) ** 2, 0) / returns.length;
    const stdDev = Math.sqrt(variance);

    const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;

    const negativeReturns = returns.filter((r) => r < 0);
    const downsideVariance = negativeReturns.reduce((sum, r) => sum + r ** 2, 0) / returns.length;
    const downsideDev = Math.sqrt(downsideVariance);
    const sortinoRatio = downsideDev > 0 ? (avgReturn / downsideDev) * Math.sqrt(252) : 0;

    let max = history[0].totalPnL;
    let maxDrawdown = 0;
    for (const h of history) {
      if (h.totalPnL > max) max = h.totalPnL;
      const drawdown = max - h.totalPnL;
      if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    }

    const wins = returns.filter((r) => r > 0).length;
    const winRate = returns.length > 0 ? wins / returns.length : 0;

    const grossProfit = returns.filter((r) => r > 0).reduce((sum, r) => sum + r, 0);
    const grossLoss = Math.abs(returns.filter((r) => r < 0).reduce((sum, r) => sum + r, 0));
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

    return {
      sharpeRatio: Math.round(sharpeRatio * 100) / 100,
      sortinoRatio: Math.round(sortinoRatio * 100) / 100,
      maxDrawdown: Math.round(maxDrawdown * 100) / 100,
      winRate: Math.round(winRate * 100) / 100,
      profitFactor: Math.round(profitFactor * 100) / 100,
    };
  }
}
