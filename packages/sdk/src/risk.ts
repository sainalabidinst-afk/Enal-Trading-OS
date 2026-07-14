import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface RiskLimit {
  id: string;
  type: string;
  value: number;
  current: number;
  maxAllowed: number;
}

export interface RiskAlert {
  id: string;
  type: string;
  message: string;
  timestamp: string;
}

export class RiskApi {
  constructor(private client: ApiClient) {}

  async getLimits(): Promise<ApiResponse<RiskLimit[]>> {
    return this.client.get<RiskLimit[]>("/api/v1/risk/limits");
  }

  async getAlerts(): Promise<ApiResponse<RiskAlert[]>> {
    return this.client.get<RiskAlert[]>("/api/v1/risk/alerts");
  }
}
