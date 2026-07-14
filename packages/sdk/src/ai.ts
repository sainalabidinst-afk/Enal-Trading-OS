import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface AIAnalysis {
  traceId: string;
  symbolId: string;
  summary: string;
  signals: Array<{ type: string; strength: number; source: string }>;
}

export interface AIPlan {
  traceId: string;
  objective: string;
  actions: Array<{ type: string; symbolId?: string; rationale: string }>;
  riskAssessment: { approved: boolean; warnings: string[] };
}

export interface AIExplanation {
  decisionId: string;
  reasoning: string[];
  dataSources: string[];
  riskConsiderations: string[];
}

export class AIApi {
  constructor(private client: ApiClient) {}

  async analyze(symbolId: string): Promise<ApiResponse<AIAnalysis>> {
    return this.client.post<AIAnalysis>("/api/v1/ai/analyze", { symbolId });
  }

  async plan(portfolioId: string, objective: string): Promise<ApiResponse<AIPlan>> {
    return this.client.post<AIPlan>("/api/v1/ai/plan", { portfolioId, objective });
  }

  async explain(decisionId: string): Promise<ApiResponse<AIExplanation>> {
    return this.client.post<AIExplanation>("/api/v1/ai/explain", { decisionId });
  }
}
