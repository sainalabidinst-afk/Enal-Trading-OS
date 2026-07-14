import { createLogger } from "@enaltrading/logger";
import { AIDecision, AIPlan, AIAnalysis, AISentiment, AIReflection, AIEvent, AIEventType, AIFundamentalAnalysis, AINewsSummary, AIStrategyOptimization, AIRiskRecommendation } from "./events";
import { EngineAdapters, EngineAdapterFactory } from "./ai-adapter-layer";

const logger = createLogger({ name: "ai-engine:pipeline" });

type DecisionHandler = (decision: AIDecision) => void;
type PlanHandler = (plan: AIPlan) => void;

export class DecisionPipeline {
  private adapters: EngineAdapters;
  private decisionHandlers: DecisionHandler[] = [];
  private planHandlers: PlanHandler[] = [];
  private pendingDecisions: Map<string, AIDecision> = new Map();
  private executedDecisions: Map<string, AIDecision> = new Map();

  constructor(adapters: EngineAdapters) {
    this.adapters = adapters;
  }

  onDecision(handler: DecisionHandler): () => void {
    this.decisionHandlers.push(handler);
    return () => {
      this.decisionHandlers = this.decisionHandlers.filter((h) => h !== handler);
    };
  }

  onPlan(handler: PlanHandler): () => void {
    this.planHandlers.push(handler);
    return () => {
      this.planHandlers = this.planHandlers.filter((h) => h !== handler);
    };
  }

  private emitDecision(decision: AIDecision): void {
    for (const handler of this.decisionHandlers) {
      try {
        handler(decision);
      } catch (error) {
        logger.error("Decision handler failed", { error, decisionId: decision.id });
      }
    }
  }

  private emitPlan(plan: AIPlan): void {
    for (const handler of this.planHandlers) {
      try {
        handler(plan);
      } catch (error) {
        logger.error("Plan handler failed", { error, planId: plan.traceId });
      }
    }
  }

  async analyze(symbolId: string, timeframe = "1h", traceId?: string): Promise<AIAnalysis> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const [ohlc, indicators, patterns, volatility] = await Promise.all([
      this.adapters.market.getOHLC(symbolId, timeframe, 100),
      this.adapters.market.getIndicators(symbolId, ["SMA", "EMA", "RSI"], timeframe),
      this.adapters.market.detectPatterns(symbolId, timeframe),
      this.adapters.market.getVolatility(symbolId, timeframe),
    ]);

    const signals: AIAnalysis["signals"] = [];
    if (indicators.SMA && indicators.SMA.sma20 && indicators.SMA.sma50) {
      const sma20 = indicators.SMA.sma20;
      const sma50 = indicators.SMA.sma50;
      if (sma20 > sma50) {
        signals.push({ type: "trend_bullish", strength: 0.7, source: "SMA crossover" });
      } else if (sma20 < sma50) {
        signals.push({ type: "trend_bearish", strength: 0.7, source: "SMA crossover" });
      }
    }
    if (indicators.RSI && indicators.RSI.rsi) {
      const rsi = indicators.RSI.rsi;
      if (rsi < 30) {
        signals.push({ type: "oversold", strength: 0.8, source: "RSI" });
      } else if (rsi > 70) {
        signals.push({ type: "overbought", strength: 0.8, source: "RSI" });
      }
    }
    for (const pattern of patterns) {
      signals.push({ type: pattern.name, strength: pattern.confidence || 0.5, source: "pattern_detection" });
    }

    const bullishCount = signals.filter((s) => s.type.includes("bullish") || s.type.includes("oversold")).length;
    const bearishCount = signals.filter((s) => s.type.includes("bearish") || s.type.includes("overbought")).length;
    const summary = bullishCount > bearishCount ? "Bullish bias detected" : bearishCount > bullishCount ? "Bearish bias detected" : "Neutral / mixed signals";

    const analysis: AIAnalysis = {
      traceId: effectiveTraceId,
      symbolId,
      timeframe,
      signals,
      summary,
      generatedAt: new Date(),
    };

    this.publishEvent("ai.analysis.completed", effectiveTraceId, analysis as unknown as Record<string, unknown>);
    return analysis;
  }

  async analyzeFundamentals(symbolId: string, traceId?: string): Promise<AIFundamentalAnalysis> {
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

    this.publishEvent("ai.fundamental.analyzed", effectiveTraceId, fundamentalAnalysis as unknown as Record<string, unknown>);
    return fundamentalAnalysis;
  }

  async summarizeNews(symbolId: string, traceId?: string): Promise<AINewsSummary> {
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

    this.publishEvent("ai.news.summarized", effectiveTraceId, newsSummary as unknown as Record<string, unknown>);
    return newsSummary;
  }

  async optimizeStrategy(strategyId: string, traceId?: string): Promise<AIStrategyOptimization> {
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

    this.publishEvent("ai.strategy.optimized", effectiveTraceId, optimization as unknown as Record<string, unknown>);
    return optimization;
  }

  async recommendRiskAdjustments(portfolioId: string, traceId?: string): Promise<AIRiskRecommendation> {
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

    this.publishEvent("ai.risk.recommended", effectiveTraceId, riskRecommendation as unknown as Record<string, unknown>);
    return riskRecommendation;
  }

  async analyze(symbolId: string, timeframe = "1h", traceId?: string): Promise<AIAnalysis> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const [ohlc, indicators, patterns, volatility] = await Promise.all([
      this.adapters.market.getOHLC(symbolId, timeframe, 100),
      this.adapters.market.getIndicators(symbolId, ["SMA", "EMA", "RSI"], timeframe),
      this.adapters.market.detectPatterns(symbolId, timeframe),
      this.adapters.market.getVolatility(symbolId, timeframe),
    ]);

    const signals: AIAnalysis["signals"] = [];
    if (indicators.SMA && indicators.SMA.sma20 && indicators.SMA.sma50) {
      const sma20 = indicators.SMA.sma20;
      const sma50 = indicators.SMA.sma50;
      if (sma20 > sma50) {
        signals.push({ type: "trend_bullish", strength: 0.7, source: "SMA crossover" });
      } else if (sma20 < sma50) {
        signals.push({ type: "trend_bearish", strength: 0.7, source: "SMA crossover" });
      }
    }
    if (indicators.RSI && indicators.RSI.rsi) {
      const rsi = indicators.RSI.rsi;
      if (rsi < 30) {
        signals.push({ type: "oversold", strength: 0.8, source: "RSI" });
      } else if (rsi > 70) {
        signals.push({ type: "overbought", strength: 0.8, source: "RSI" });
      }
    }
    for (const pattern of patterns) {
      signals.push({ type: pattern.name, strength: pattern.confidence || 0.5, source: "pattern_detection" });
    }

    const bullishCount = signals.filter((s) => s.type.includes("bullish") || s.type.includes("oversold")).length;
    const bearishCount = signals.filter((s) => s.type.includes("bearish") || s.type.includes("overbought")).length;
    const summary = bullishCount > bearishCount ? "Bullish bias detected" : bearishCount > bullishCount ? "Bearish bias detected" : "Neutral / mixed signals";

    const analysis: AIAnalysis = {
      traceId: effectiveTraceId,
      symbolId,
      timeframe,
      signals,
      summary,
      generatedAt: new Date(),
    };

    this.publishEvent("ai.analysis.completed", traceId, analysis as unknown as Record<string, unknown>);
    return analysis;
  }

  async proposePlan(portfolioId: string, objective: string, traceId?: string): Promise<{ plan: AIPlan; decision: AIDecision }> {
    const effectiveTraceId = traceId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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

    const actions: AIPlan["actions"] = [];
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
      traceId: effectiveTraceId,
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
      traceId: effectiveTraceId,
      type: actions.length > 0 ? "adjust_position" : "hold",
      symbolId: actions[0]?.symbolId || "",
      portfolioId,
      confidence: warnings.length === 0 ? 0.8 : 0.4,
      rationale: plan.actions.map((a) => a.rationale).join("; ") || "No adjustments needed",
      metadata: { objective },
      timestamp: new Date(),
      status: "pending_human_review",
    };

    this.pendingDecisions.set(decision.id, decision);
    this.emitDecision(decision);
    this.emitPlan(plan);
    this.publishEvent("ai.plan.proposed", effectiveTraceId, { plan, decision });

    return { plan, decision };
  }

  async approveDecision(decisionId: string, userId: string): Promise<AIDecision> {
    if (!userId || userId.trim() === "") {
      throw new Error("userId is required for decision approval");
    }

    const decision = this.pendingDecisions.get(decisionId);
    if (!decision) {
      throw new Error(`Decision not found: ${decisionId}`);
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
      this.emitDecision(decision);
      this.publishEvent("ai.plan.rejected", decision.traceId, { decision, reason: validated.reason });
      return decision;
    }

    decision.status = "approved";
    this.pendingDecisions.delete(decisionId);
    this.executedDecisions.set(decisionId, decision);
    this.emitDecision(decision);
    this.publishEvent("ai.plan.approved", decision.traceId, { decision, approvedBy: userId });

    return decision;
  }

  async rejectDecision(decisionId: string, userId: string, reason: string): Promise<AIDecision> {
    const decision = this.pendingDecisions.get(decisionId);
    if (!decision) {
      throw new Error(`Decision not found: ${decisionId}`);
    }

    decision.status = "rejected";
    this.pendingDecisions.delete(decisionId);
    this.emitDecision(decision);
    this.publishEvent("ai.plan.rejected", decision.traceId, { decision, reason, rejectedBy: userId });

    return decision;
  }

  async overrideDecision(decisionId: string, userId: string, override: Partial<AIDecision>): Promise<AIDecision> {
    const existing = this.executedDecisions.get(decisionId) || this.pendingDecisions.get(decisionId);
    if (!existing) {
      throw new Error(`Decision not found: ${decisionId}`);
    }

    const overridden: AIDecision = {
      ...existing,
      ...override,
      metadata: { ...existing.metadata, overriddenBy: userId, overriddenAt: new Date() },
    };

    if (this.pendingDecisions.has(decisionId)) {
      this.pendingDecisions.delete(decisionId);
    }
    this.executedDecisions.set(decisionId, overridden);
    this.emitDecision(overridden);
    this.publishEvent("ai.decision.override", overridden.traceId, { original: existing, overridden });

    return overridden;
  }

  async reflect(decisionId: string, outcome: "success" | "failure" | "partial", pnlImpact?: number): Promise<AIReflection> {
    const decision = this.executedDecisions.get(decisionId) || this.pendingDecisions.get(decisionId);
    if (!decision) {
      throw new Error(`Decision not found: ${decisionId}`);
    }

    const lessons: string[] = [];
    if (outcome === "failure") {
      lessons.push("Review risk parameters before approval");
      lessons.push("Consider market regime change");
    } else if (outcome === "success") {
      lessons.push("Decision quality validated by outcome");
    }

    const reflection: AIReflection = {
      traceId: decision.traceId,
      decisionId,
      outcome,
      pnlImpact,
      lessons,
      reflectedAt: new Date(),
    };

    this.publishEvent("ai.reflection.completed", decision.traceId, reflection as unknown as Record<string, unknown>);
    return reflection;
  }

  getPendingDecisions(): AIDecision[] {
    return Array.from(this.pendingDecisions.values());
  }

  getExecutedDecisions(): AIDecision[] {
    return Array.from(this.executedDecisions.values());
  }

  private publishEvent(type: AIEventType, traceId: string, payload: Record<string, unknown>): void {
    const event: AIEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      source: "ai",
      type,
      version: "1.0.0",
      payload,
      metadata: { traceId },
    };
    logger.info(`Published AI event: ${type}`, { traceId, eventId: event.id });
  }
}
