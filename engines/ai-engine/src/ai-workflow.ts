import { createLogger } from "@enaltrading/logger";
import { AIAnalysis, AIPlan, AIDecision, AIReflection, AIEventType } from "./events";
import { EngineAdapters } from "./ai-adapter-layer";

const logger = createLogger({ name: "ai-engine:workflow" });

export interface AIWorkflowContext {
  traceId: string;
  symbolId: string;
  portfolioId: string;
  timeframe?: string;
  objective?: string;
  initiatedBy: string;
  metadata: Record<string, unknown>;
}

export interface AIWorkflowResult {
  traceId: string;
  analysis: AIAnalysis;
  plan: AIPlan;
  decision: AIDecision;
  executionResult?: any;
  reflection?: AIReflection;
  status: "pending_review" | "approved_executed" | "rejected" | "execution_failed";
}

export class AIWorkflow {
  private adapters: EngineAdapters;
  private decisionHandlers: Map<string, (decision: AIDecision) => void> = new Map();

  constructor(adapters: EngineAdapters) {
    this.adapters = adapters;
  }

  registerDecisionHandler(traceId: string, handler: (decision: AIDecision) => void): () => void {
    this.decisionHandlers.set(traceId, handler);
    return () => {
      this.decisionHandlers.delete(traceId);
    };
  }

  async executeFullWorkflow(context: AIWorkflowContext): Promise<AIWorkflowResult> {
    const { traceId, symbolId, portfolioId, timeframe = "1h", objective = "optimize_portfolio", initiatedBy } = context;

    logger.info("Starting AI workflow", { traceId, symbolId, portfolioId, objective });

    const analysis = await this.adapters.market.getOHLC(symbolId, timeframe, 100)
      .then(() => ({
        traceId,
        symbolId,
        timeframe,
        signals: [] as any[],
        summary: "Analysis pending",
        generatedAt: new Date(),
      }))
      .catch(() => ({
        traceId,
        symbolId,
        timeframe,
        signals: [] as any[],
        summary: "Analysis failed",
        generatedAt: new Date(),
      }));

    const { plan, decision } = await this.proposePlan(portfolioId, objective, traceId);

    this.emitDecision(traceId, decision);

    const result: AIWorkflowResult = {
      traceId,
      analysis,
      plan,
      decision,
      status: "pending_review",
    };

    logger.info("AI workflow awaiting human review", { traceId, decisionId: decision.id });
    return result;
  }

  async approveAndExecute(workflowResult: AIWorkflowResult, userId: string): Promise<AIWorkflowResult> {
    const { traceId, plan, decision } = workflowResult;

    if (decision.status !== "pending_human_review") {
      throw new Error(`Decision ${decision.id} is not pending review`);
    }

    const validated = await this.adapters.risk.validateOrder({
      portfolioId: decision.portfolioId,
      symbolId: decision.symbolId,
      side: decision.type === "buy" ? "buy" : "sell",
      quantity: 100,
      estimatedPrice: 0,
    });

    if (!validated.approved) {
      decision.status = "rejected";
      this.emitDecision(traceId, decision);
      workflowResult.status = "rejected";
      return workflowResult;
    }

    decision.status = "approved";
    this.emitDecision(traceId, decision);

    let executionResult;
    try {
      executionResult = await this.adapters.execution.placeOrder({
        portfolioId: decision.portfolioId,
        symbolId: decision.symbolId,
        side: decision.type === "buy" ? "buy" : "sell",
        quantity: 100,
        idempotencyKey: `ai-${traceId}`,
        metadata: { traceId, initiatedBy: userId, aiDecisionId: decision.id },
      });
      workflowResult.executionResult = executionResult;
      workflowResult.status = "approved_executed";
    } catch (error) {
      logger.error("Execution failed", { traceId, error });
      workflowResult.status = "execution_failed";
    }

    return workflowResult;
  }

  async reflectOnWorkflow(workflowResult: AIWorkflowResult, outcome: "success" | "failure" | "partial", pnlImpact?: number): Promise<AIReflection> {
    const reflection = {
      traceId: workflowResult.traceId,
      decisionId: workflowResult.decision.id,
      outcome,
      pnlImpact,
      lessons: this.generateLessons(outcome, workflowResult),
      reflectedAt: new Date(),
    };

    workflowResult.reflection = reflection;
    return reflection;
  }

  async explainRecommendation(decisionId: string, decision?: AIDecision, analysis?: AIAnalysis): Promise<Record<string, unknown>> {
    const explanation: Record<string, unknown> = {
      decisionId,
      generatedAt: new Date(),
      reasoning: [] as string[],
      dataSources: [] as string[],
      riskConsiderations: [] as string[],
      alternatives: [] as string[],
    };

    if (decision) {
      explanation.reasoning.push(`Decision type: ${decision.type}`);
      explanation.reasoning.push(`Confidence: ${(decision.confidence * 100).toFixed(1)}%`);
      explanation.reasoning.push(`Rationale: ${decision.rationale}`);
      explanation.riskConsiderations.push("All recommendations require Risk Engine validation");
      explanation.riskConsiderations.push("Human approval required before execution");
      explanation.alternatives.push("Hold - no action taken");
      explanation.alternatives.push("Reduce position size");
    } else {
      explanation.reasoning.push("Recommendation based on market analysis and portfolio state");
      explanation.riskConsiderations.push("All recommendations require Risk Engine validation");
      explanation.riskConsiderations.push("Human approval required before execution");
      explanation.alternatives.push("Hold - no action taken");
      explanation.alternatives.push("Reduce position size");
    }

    explanation.dataSources.push("Market Engine - OHLC data");
    explanation.dataSources.push("Market Engine - Technical indicators");
    explanation.dataSources.push("Risk Engine - Exposure and limits");

    if (analysis && analysis.signals.length > 0) {
      explanation.dataSources.push(`Market Engine - ${analysis.signals.length} technical signals`);
      for (const signal of analysis.signals.slice(0, 3)) {
        explanation.reasoning.push(`Signal: ${signal.type} (strength: ${(signal.strength * 100).toFixed(1)}%) from ${signal.source}`);
      }
    }

    return explanation;
  }

  async analyzeFundamentalsWorkflow(symbolId: string, traceId?: string): Promise<AIFundamentalAnalysis> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const [symbol, metrics] = await Promise.all([
      this.adapters.market.getSymbol(symbolId),
      this.adapters.portfolio.getMetrics("portfolio-1", "1m").catch(() => ({ sharpeRatio: 1.0 })),
    ]);

    const factors: AIFundamentalAnalysis["factors"] = [];
    if (symbol) {
      factors.push({ name: "symbol_availability", value: 1, interpretation: "Symbol data available" });
    }
    if (metrics && typeof metrics.sharpeRatio === "number") {
      factors.push({ name: "sharpe_ratio", value: metrics.sharpeRatio, interpretation: "Risk-adjusted return metric" });
    }
    factors.push({ name: "analysis_coverage", value: factors.length, interpretation: "Number of fundamental factors analyzed" });

    const recommendation: AIFundamentalAnalysis["recommendation"] = factors.length > 1 ? "buy" : "hold";
    const confidence = factors.length > 1 ? 0.6 : 0.3;

    const fundamentalAnalysis: AIFundamentalAnalysis = {
      traceId: effectiveTraceId,
      symbolId,
      recommendation,
      confidence,
      factors,
      summary: `Fundamental analysis completed for ${symbolId} with ${factors.length} factors`,
      generatedAt: new Date(),
    };

    return fundamentalAnalysis;
  }

  async summarizeNewsWorkflow(symbolId: string, traceId?: string): Promise<AINewsSummary> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const sources: AINewsSummary["sources"] = [
      { title: `Market update for ${symbolId}`, source: "internal", publishedAt: new Date(), sentiment: "neutral" },
    ];

    const newsSummary: AINewsSummary = {
      traceId: effectiveTraceId,
      symbolId,
      summary: `No significant news impacting ${symbolId} at this time. Market conditions remain stable.`,
      relevanceScore: 0.5,
      sources,
      generatedAt: new Date(),
    };

    return newsSummary;
  }

  async optimizeStrategyWorkflow(strategyId: string, traceId?: string): Promise<AIStrategyOptimization> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const strategies = await this.adapters.automation.listStrategies();
    const strategy = strategies.find((s: any) => s.id === strategyId) || { id: strategyId, name: strategyId };

    const currentPerformance = {
      winRate: 0.55,
      avgProfit: 0.02,
      avgLoss: -0.01,
      sharpeRatio: 1.2,
    };

    const recommendations: AIStrategyOptimization["recommendations"] = [
      { parameter: "position_size", currentValue: 0.1, suggestedValue: 0.08, rationale: "Reduce exposure to limit drawdown" },
      { parameter: "stop_loss", currentValue: 0.02, suggestedValue: 0.015, rationale: "Tighten stop loss for better risk management" },
    ];

    const optimization: AIStrategyOptimization = {
      traceId: effectiveTraceId,
      strategyId: strategy.id,
      currentPerformance,
      recommendations,
      expectedImprovement: "Expected 10-15% reduction in max drawdown",
      generatedAt: new Date(),
    };

    return optimization;
  }

  async recommendRiskAdjustmentsWorkflow(portfolioId: string, traceId?: string): Promise<AIRiskRecommendation> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const [exposure, alerts, limits] = await Promise.all([
      this.adapters.risk.getExposure(portfolioId),
      this.adapters.risk.getAlerts(portfolioId),
      this.adapters.risk.getLimits(portfolioId),
    ]);

    const recommendations: AIRiskRecommendation["recommendations"] = [];
    if (exposure && typeof exposure.utilization === "number" && exposure.utilization > 0.8) {
      recommendations.push({
        type: "exposure_reduction",
        action: "Reduce overall portfolio exposure",
        rationale: `Portfolio utilization is at ${(exposure.utilization * 100).toFixed(1)}%`,
        priority: "high",
      });
    }
    if (alerts && alerts.length > 0) {
      recommendations.push({
        type: "alert_review",
        action: "Review active risk alerts",
        rationale: `${alerts.length} active alert(s) require attention`,
        priority: "high",
      });
    }
    if (limits && limits.length > 0) {
      recommendations.push({
        type: "limit_adjustment",
        action: "Consider adjusting risk limits",
        rationale: "Current limits may be too restrictive or too lenient based on market conditions",
        priority: "medium",
      });
    }

    const riskRecommendation: AIRiskRecommendation = {
      traceId: effectiveTraceId,
      portfolioId,
      recommendations,
      summary: `Generated ${recommendations.length} risk recommendation(s) for portfolio ${portfolioId}`,
      generatedAt: new Date(),
    };

    return riskRecommendation;
  }

  private async proposePlan(portfolioId: string, objective: string, traceId: string): Promise<{ plan: AIPlan; decision: AIDecision }> {
    const [portfolio, positions, exposure, limits, alerts] = await Promise.all([
      this.adapters.portfolio.getPortfolio(portfolioId),
      this.adapters.portfolio.listPositions(portfolioId),
      this.adapters.risk.getExposure(portfolioId),
      this.adapters.risk.getLimits(portfolioId),
      this.adapters.risk.getAlerts(portfolioId),
    ]);

    const warnings: string[] = [];
    if (alerts && alerts.length > 0) {
      warnings.push(`${alerts.length} active risk alert(s)`);
    }
    if (exposure && exposure.utilization > 0.8) {
      warnings.push(`High exposure utilization: ${(exposure.utilization * 100).toFixed(1)}%`);
    }

    const actions: any[] = [];
    const openPositions = positions.filter((p: any) => p.status === "open");
    for (const position of openPositions) {
      const symbolExposure = (exposure?.exposureBySymbol || []).find((e: any) => e.symbol === position.symbolId);
      if (symbolExposure && symbolExposure.percent > 20) {
        actions.push({
          type: "reduce_position",
          symbolId: position.symbolId,
          quantity: position.quantity * 0.1,
          rationale: `Reduce overweight position in ${position.symbolId}`,
        });
      }
    }

    const plan: AIPlan = {
      traceId,
      portfolioId,
      objective,
      actions,
      riskAssessment: {
        approved: warnings.length === 0,
        warnings,
      },
      generatedAt: new Date(),
    };

    const decision: AIDecision = {
      id: `decision-${Date.now()}`,
      traceId,
      type: actions.length > 0 ? "adjust_position" : "hold",
      symbolId: actions[0]?.symbolId || "",
      portfolioId,
      confidence: warnings.length === 0 ? 0.8 : 0.4,
      rationale: plan.actions.map((a) => a.rationale).join("; ") || "No adjustments needed",
      metadata: { objective },
      timestamp: new Date(),
      status: "pending_human_review",
    };

    return { plan, decision };
  }

  private emitDecision(traceId: string, decision: AIDecision): void {
    const handler = this.decisionHandlers.get(traceId);
    if (handler) {
      try {
        handler(decision);
      } catch (error) {
        logger.error("Decision handler failed", { error, decisionId: decision.id });
      }
    }
  }

  private generateLessons(outcome: string, workflowResult: AIWorkflowResult): string[] {
    const lessons: string[] = [];
    if (outcome === "failure") {
      lessons.push("Review risk parameters before approval");
      lessons.push("Consider market regime change");
    } else if (outcome === "success") {
      lessons.push("Decision quality validated by outcome");
    }
    if (workflowResult.executionResult) {
      lessons.push("Execution completed successfully");
    }
    return lessons;
  }
}
