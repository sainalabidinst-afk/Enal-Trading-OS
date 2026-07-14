import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface DashboardSummary {
  totalValue: number;
  totalPnL: number;
  totalPnLPercent: number;
  dayPnL: number;
  dayPnLPercent: number;
  positions: number;
  cash: number;
  exposure: number;
}

export class DashboardApi {
  constructor(private client: ApiClient) {}

  async getSummary(): Promise<ApiResponse<DashboardSummary>> {
    return this.client.get<DashboardSummary>("/api/v1/dashboard/summary");
  }
}
