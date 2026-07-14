export interface AIDecision {
  id: string;
  traceId: string;
  type: "buy" | "sell" | "hold" | "adjust_position";
  symbolId: string;
  portfolioId: string;
  confidence: number;
  rationale: string;
  metadata: Record<string, unknown>;
  timestamp: Date;
  status: "pending_human_review" | "approved" | "rejected" | "executed";
}

export interface AIAnalysis {
  traceId: string;
  symbolId: string;
  timeframe: string;
  signals: Array<{
    type: string;
    strength: number;
    source: string;
  }>;
  summary: string;
  generatedAt: Date;
}

export interface AIPrediction {
  traceId: string;
  symbolId: string;
  horizon: string;
  predictedPrice: number;
  confidence: number;
  factors: Record<string, unknown>;
  generatedAt: Date;
}

export interface AIPlan {
  traceId: string;
  portfolioId: string;
  objective: string;
  actions: Array<{
    type: string;
    symbolId?: string;
    quantity?: number;
    limitPrice?: number;
    rationale: string;
  }>;
  riskAssessment: {
    approved: boolean;
    warnings: string[];
  };
  generatedAt: Date;
}

export interface AIReflection {
  traceId: string;
  decisionId: string;
  outcome: "success" | "failure" | "partial";
  pnlImpact?: number;
  lessons: string[];
  reflectedAt: Date;
}

export interface AISentiment {
  traceId: string;
  symbolId: string;
  score: number;
  magnitude: number;
  sources: string[];
  analyzedAt: Date;
}

export interface AIFundamentalAnalysis {
  traceId: string;
  symbolId: string;
  recommendation: "buy" | "sell" | "hold";
  confidence: number;
  factors: Array<{
    name: string;
    value: number;
    interpretation: string;
  }>;
  summary: string;
  generatedAt: Date;
}

export interface AINewsSummary {
  traceId: string;
  symbolId: string;
  summary: string;
  relevanceScore: number;
  sources: Array<{
    title: string;
    source: string;
    publishedAt: Date;
    sentiment: "positive" | "negative" | "neutral";
  }>;
  generatedAt: Date;
}

export interface AIStrategyOptimization {
  traceId: string;
  strategyId: string;
  currentPerformance: {
    winRate: number;
    avgProfit: number;
    avgLoss: number;
    sharpeRatio: number;
  };
  recommendations: Array<{
    parameter: string;
    currentValue: number;
    suggestedValue: number;
    rationale: string;
  }>;
  expectedImprovement: string;
  generatedAt: Date;
}

export interface AIRiskRecommendation {
  traceId: string;
  portfolioId: string;
  recommendations: Array<{
    type: string;
    symbolId?: string;
    action: string;
    rationale: string;
    priority: "high" | "medium" | "low";
  }>;
  summary: string;
  generatedAt: Date;
}

export type AIEventType =
  | "ai.analysis.completed"
  | "ai.prediction.completed"
  | "ai.plan.proposed"
  | "ai.plan.approved"
  | "ai.plan.rejected"
  | "ai.plan.executed"
  | "ai.reflection.completed"
  | "ai.sentiment.analyzed"
  | "ai.decision.override"
  | "ai.fundamental.analyzed"
  | "ai.news.summarized"
  | "ai.strategy.optimized"
  | "ai.risk.recommended";

export interface AIEvent {
  id: string;
  timestamp: Date;
  source: string;
  type: AIEventType;
  version: string;
  payload: Record<string, unknown>;
  metadata: {
    traceId: string;
    correlationId?: string;
    decisionId?: string;
    userId?: string;
    sessionId?: string;
    initiatedBy?: string;
  };
}
