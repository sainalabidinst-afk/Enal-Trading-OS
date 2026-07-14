import { Exposure, ExposureSummary } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "risk-engine:exposure-service" });

export class ExposureService {
  private exposures: Map<string, { symbol: string; value: number; side: "long" | "short" | "net" }[]> = new Map();

  recordExposure(portfolioId: string, exposures: { symbol: string; value: number; side: "long" | "short" | "net" }[]): void {
    this.exposures.set(portfolioId, exposures);
  }

  getExposure(portfolioId: string): ExposureSummary {
    const list = this.exposures.get(portfolioId) || [];
    const total = list.reduce((sum, e) => sum + Math.abs(e.value), 0);

    const bySymbol = list.map((e) => ({
      symbol: e.symbol,
      value: Math.abs(e.value),
      percent: total > 0 ? (Math.abs(e.value) / total) * 100 : 0,
      side: e.side,
    }));

    const bySectorMap = new Map<string, number>();
    const byAssetClassMap = new Map<string, number>();
    for (const e of list) {
      const val = Math.abs(e.value);
      bySectorMap.set(e.symbol, (bySectorMap.get(e.symbol) || 0) + val);
      byAssetClassMap.set("default", (byAssetClassMap.get("default") || 0) + val);
    }

    const bySector = Array.from(bySectorMap.entries()).map(([sector, value]) => ({
      sector,
      value,
      percent: total > 0 ? (value / total) * 100 : 0,
    }));

    const byAssetClass = Array.from(byAssetClassMap.entries()).map(([assetClass, value]) => ({
      assetClass,
      value,
      percent: total > 0 ? (value / total) * 100 : 0,
    }));

    return {
      totalExposure: total,
      exposureBySymbol: bySymbol,
      exposureBySector: bySector,
      exposureByAssetClass: byAssetClass,
    };
  }
}
