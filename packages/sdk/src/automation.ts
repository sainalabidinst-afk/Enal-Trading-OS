import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface Strategy {
  id: string;
  name: string;
  status: string;
  symbols: string[];
}

export class AutomationApi {
  constructor(private client: ApiClient) {}

  async getStrategies(): Promise<ApiResponse<Strategy[]>> {
    return this.client.get<Strategy[]>("/api/v1/automation/strategies");
  }
}
