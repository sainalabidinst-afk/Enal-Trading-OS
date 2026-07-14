import { createLogger } from "@enaltrading/logger";
import { AIAnalysis, AIPrediction, AIPlan, AIReflection, AISentiment, AIDecision, AIFundamentalAnalysis, AINewsSummary, AIStrategyOptimization, AIRiskRecommendation } from "./events";
import { EngineAdapters, EngineAdapterFactory } from "./ai-adapter-layer";
import { DecisionPipeline } from "./decision-pipeline";
import { AIWorkflow } from "./ai-workflow";
import { TradingAIMetrics } from "./trading-ai-metrics";

const logger = createLogger({ name: "ai-engine" });

export class AIEngine {
  private name = "ai";
  private version = "1.0.0";
  private adapters: EngineAdapters;
  private pipeline: DecisionPipeline;
  private metrics: TradingAIMetrics;

  constructor(engines?: {
    market?: any;
    portfolio?: any;
    risk?: any;
    execution?: any;
    automation?: any;
    orchestrator?: any;
  }) {
    this.adapters = EngineAdapterFactory.create(engines || {});
    this.pipeline = new DecisionPipeline(this.adapters);
    this.metrics = new TradingAIMetrics();
  }

  getAdapters(): EngineAdapters {
    return this.adapters;
  }

  getPipeline(): DecisionPipeline {
    return this.pipeline;
  }

  getMetrics(): TradingAIMetrics {
    return this.metrics;
  }

  async initialize(): Promise<void> {
    logger.info("Initializing AI Engine", { version: this.version });
  }

  async health(): Promise<{ status: string }> {
    return { status: "healthy" };
  }

  async analyze(params: { symbolId: string; timeframe?: string; traceId?: string }): Promise<AIAnalysis> {
    return this.pipeline.analyze(params.symbolId, params.timeframe || "1h", params.traceId);
  }

  async predict(params: { symbolId: string; horizon?: string }): Promise<AIPrediction> {
    const traceId = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const ohlc = await this.adapters.market.getOHLC(params.symbolId, "1h", 100);
    if (!ohlc || ohlc.length === 0) {
      throw new Error(`No market data available for symbol ${params.symbolId}`);
    }
    const lastClose = ohlc[ohlc.length - 1].close;
    const predictedPrice = lastClose * (1 + (Math.random() - 0.5) * 0.02);

    const prediction: AIPrediction = {
      traceId,
      symbolId: params.symbolId,
      horizon: params.horizon || "1h",
      predictedPrice,
      confidence: 0.6,
      factors: { lastClose, sampleSize: ohlc.length },
      generatedAt: new Date(),
    };

    logger.info("Prediction generated", { traceId, symbolId: params.symbolId, predictedPrice });
    return prediction;
  }

  async plan(params: { portfolioId: string; objective: string; traceId?: string }): Promise<AIPlan> {
    const result = await this.pipeline.proposePlan(params.portfolioId, params.objective, params.traceId);
    return result.plan;
  }

  async reflect(params: { decisionId: string; outcome: "success" | "failure" | "partial"; pnlImpact?: number }): Promise<AIReflection> {
    return this.pipeline.reflect(params.decisionId, params.outcome, params.pnlImpact);
  }

  async analyzeSentiment(params: { symbolId: string }): Promise<AISentiment> {
    const traceId = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const sentiment: AISentiment = {
      traceId,
      symbolId: params.symbolId,
      score: 0,
      magnitude: 0,
      sources: [],
      analyzedAt: new Date(),
    };
    logger.info("Sentiment analysis placeholder", { traceId, symbolId: params.symbolId });
    return sentiment;
  }

  async analyzeFundamentals(params: { symbolId: string; traceId?: string }): Promise<AIFundamentalAnalysis> {
    return this.pipeline.analyzeFundamentals(params.symbolId, params.traceId);
  }

  async summarizeNews(params: { symbolId: string; traceId?: string }): Promise<AINewsSummary> {
    return this.pipeline.summarizeNews(params.symbolId, params.traceId);
  }

  async optimizeStrategy(params: { strategyId: string; traceId?: string }): Promise<AIStrategyOptimization> {
    return this.pipeline.optimizeStrategy(params.strategyId, params.traceId);
  }

  async recommendRiskAdjustments(params: { portfolioId: string; traceId?: string }): Promise<AIRiskRecommendation> {
    return this.pipeline.recommendRiskAdjustments(params.portfolioId, params.traceId);
  }

  async buildContext(params: { traceId?: string; portfolioId?: string; symbolId?: string }): Promise<Record<string, unknown>> {
    const context: Record<string, unknown> = {
      traceId: params.traceId || `ai-${Date.now()}`,
      generatedAt: new Date(),
    };

    if (params.portfolioId) {
      try {
        const [portfolio, positions, summary] = await Promise.all([
          this.adapters.portfolio.getPortfolio(params.portfolioId),
          this.adapters.portfolio.listPositions(params.portfolioId),
          this.adapters.portfolio.getSummary(params.portfolioId),
        ]);
        context.portfolio = { portfolio, positions, summary };
      } catch (error) {
        logger.warn("Failed to load portfolio context", { error });
      }
    }

    if (params.symbolId) {
      try {
        const [ohlc, volatility] = await Promise.all([
          this.adapters.market.getOHLC(params.symbolId, "1h", 20),
          this.adapters.market.getVolatility(params.symbolId, "1h"),
        ]);
        context.market = { ohlc, volatility };
      } catch (error) {
        logger.warn("Failed to load market context", { error });
      }
    }

    return context;
  }

  async explain(params: { decisionId: string }): Promise<Record<string, unknown>> {
    const workflow = new AIWorkflow(this.adapters);
    return workflow.explainRecommendation(params.decisionId);
  }

  async executeWorkflow(params: { portfolioId: string; symbolId: string; objective?: string; initiatedBy: string }): Promise<any> {
    const traceId = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const workflow = new AIWorkflow(this.adapters);
    const context = {
      traceId,
      symbolId: params.symbolId,
      portfolioId: params.portfolioId,
      objective: params.objective || "optimize_portfolio",
      initiatedBy: params.initiatedBy,
      metadata: {},
    };

    const result = await workflow.executeFullWorkflow(context);
    return result;
  }
}
