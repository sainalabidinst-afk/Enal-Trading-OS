import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface Position {
  id: string;
  portfolioId: string;
  symbolId: string;
  side: string;
  quantity: number;
  status: string;
  avgPrice: number;
}

export interface PortfolioSummary {
  totalValue: number;
  totalPnL: number;
  totalPnLPercent: number;
  dayPnL: number;
  dayPnLPercent: number;
  positions: number;
  cash: number;
  exposure: number;
}

export class PortfolioApi {
  constructor(private client: ApiClient) {}

  async getSummary(): Promise<ApiResponse<PortfolioSummary>> {
    return this.client.get<PortfolioSummary>("/api/v1/portfolio/summary");
  }

  async getPositions(): Promise<ApiResponse<Position[]>> {
    return this.client.get<Position[]>("/api/v1/portfolio/positions");
  }
}
