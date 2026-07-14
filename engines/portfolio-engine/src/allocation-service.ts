import { Position, Allocation } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "portfolio-engine:allocation-service" });

export class AllocationService {
  getAllocation(positions: Position[]): Allocation[] {
    if (positions.length === 0) return [];

    const totalValue = positions.reduce((sum, p) => sum + p.currentPrice * p.quantity, 0);
    const map = new Map<string, number>();

    for (const p of positions) {
      const value = p.currentPrice * p.quantity;
      map.set(p.symbolId, (map.get(p.symbolId) || 0) + value);
    }

    return Array.from(map.entries()).map(([symbol, value]) => ({
      symbol,
      value,
      percent: totalValue > 0 ? (value / totalValue) * 100 : 0,
    }));
  }
}
