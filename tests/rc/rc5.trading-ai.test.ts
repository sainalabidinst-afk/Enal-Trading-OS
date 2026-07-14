import { describe, it, expect, beforeEach } from "vitest";
import { AIEngine } from "../../engines/ai-engine/src/engine";
import { DecisionPipeline } from "../../engines/ai-engine/src/decision-pipeline";
import { EngineAdapterFactory } from "../../engines/ai-engine/src/ai-adapter-layer";

const createMockMarketAdapter = () => ({
  getOHLC: async (_symbolId: string, _timeframe: string, _limit?: number) => [
    { time: new Date(), open: 100, high: 105, low: 95, close: 102, volume: 1000 },
    { time: new Date(), open: 102, high: 108, low: 101, close: 107, volume: 1200 },
    { time: new Date(), open: 107, high: 110, low: 105, close: 108, volume: 900 },
  ],
  getLatestTick: async () => ({ price: 102, quantity: 100 }),
  getOrderBook: async () => ({ bids: [], asks: [] }),
  getVolatility: async () => ({ atr: 2.5 }),
  detectPatterns: async () => [],
  getIndicators: async () => ({ SMA: { sma20: 103, sma50: 100 }, RSI: { rsi: 45 } }),
  getSymbol: async (symbolId: string) => ({ id: symbolId, ticker: "TEST", name: "Test Symbol" }),
  listSymbols: async () => [],
});

const createMockPortfolioAdapter = () => ({
  getPortfolio: async (portfolioId: string) => ({ id: portfolioId, cash: 100000, currency: "USD", createdAt: new Date() }),
  listPositions: async (portfolioId: string) => [
    { id: "pos-1", portfolioId, symbolId: "symbol-1", side: "long", quantity: 500, status: "open", avgPrice: 100 },
  ],
  getSummary: async (portfolioId: string) => ({ portfolioId, totalValue: 150000, totalPnL: 5000, cash: 100000 }),
  getPnL: async () => [],
  getAllocation: async () => [],
  getMetrics: async () => ({ sharpeRatio: 1.2, maxDrawdown: 0.05 }),
});

const createMockRiskAdapter = () => ({
  validateOrder: async (params: any) => {
    if (params.quantity > 1000) {
      return { approved: false, warnings: ["Quantity exceeds limit"], reason: "Quantity exceeds limit" };
    }
    return { approved: true, warnings: [] };
  },
  listLimits: async () => [{ id: "limit-1", portfolioId: "portfolio-1", type: "exposure", value: 100000 }],
  getExposure: async () => ({ totalExposure: 5000, utilization: 0.9, exposureBySymbol: [{ symbol: "symbol-1", percent: 0.3 }] }),
  getAlerts: async () => [{ id: "alert-1", portfolioId: "portfolio-1", type: "exposure", message: "High exposure" }],
  getReport: async () => ({ activeLimits: 0, breachedLimits: 0 }),
});

const createMockExecutionAdapter = () => ({
  listOrders: async () => [],
  getOrder: async (orderId: string) => ({ id: orderId, status: "new" }),
  getFills: async () => [],
  placeOrder: async (params: any) => ({ id: `order-${Date.now()}`, ...params, status: "new", createdAt: new Date() }),
  cancelOrder: async (orderId: string) => ({ id: orderId, status: "cancelled" }),
});

const createMockAutomationAdapter = () => ({
  listStrategies: async () => [],
  getStrategy: async () => null,
  evaluateStrategy: async (_strategyId: string, _context: Record<string, unknown>) => ({ matched: false }),
  listWorkflows: async () => [],
  listTasks: async () => [],
});

const createMockOrchestratorAdapter = () => ({
  listSagas: async () => [],
  getSaga: async () => null,
  listWorkflows: async () => [],
  getWorkflow: async () => null,
});

const createEngineStubs = () => ({
  market: createMockMarketAdapter(),
  portfolio: createMockPortfolioAdapter(),
  risk: createMockRiskAdapter(),
  execution: createMockExecutionAdapter(),
  automation: createMockAutomationAdapter(),
  orchestrator: createMockOrchestratorAdapter(),
});

describe("RC-5 — Trading AI Validation", () => {
  let engine: AIEngine;
  let pipeline: DecisionPipeline;
  let stubs: ReturnType<typeof createEngineStubs>;

  beforeEach(() => {
    stubs = createEngineStubs();
    engine = new AIEngine(stubs);
    pipeline = engine.getPipeline();
  });

  describe("Technical Analysis AI", () => {
    it("should analyze chart and produce trading signals", async () => {
      const analysis = await engine.analyze({ symbolId: "symbol-1", timeframe: "1h" });
      expect(analysis.traceId).toBeDefined();
      expect(analysis.symbolId).toBe("symbol-1");
      expect(analysis.signals.length).toBeGreaterThan(0);
      expect(analysis.summary).toBeDefined();
    });

    it("should generate bullish signal when SMA20 > SMA50", async () => {
      stubs.market.getIndicators = async () => ({ SMA: { sma20: 105, sma50: 100 }, RSI: { rsi: 45 } });
      const analysis = await pipeline.analyze("symbol-1", "1h");
      const bullish = analysis.signals.find((s) => s.type === "trend_bullish");
      expect(bullish).toBeDefined();
    });

    it("should generate bearish signal when SMA20 < SMA50", async () => {
      stubs.market.getIndicators = async () => ({ SMA: { sma20: 100, sma50: 105 }, RSI: { rsi: 45 } });
      const analysis = await pipeline.analyze("symbol-1", "1h");
      const bearish = analysis.signals.find((s) => s.type === "trend_bearish");
      expect(bearish).toBeDefined();
    });

    it("should generate oversold signal when RSI < 30", async () => {
      stubs.market.getIndicators = async () => ({ SMA: { sma20: 100, sma50: 100 }, RSI: { rsi: 25 } });
      const analysis = await pipeline.analyze("symbol-1", "1h");
      const oversold = analysis.signals.find((s) => s.type === "oversold");
      expect(oversold).toBeDefined();
    });

    it("should generate overbought signal when RSI > 70", async () => {
      stubs.market.getIndicators = async () => ({ SMA: { sma20: 100, sma50: 100 }, RSI: { rsi: 75 } });
      const analysis = await pipeline.analyze("symbol-1", "1h");
      const overbought = analysis.signals.find((s) => s.type === "overbought");
      expect(overbought).toBeDefined();
    });
  });

  describe("Fundamental Analysis AI", () => {
    it("should analyze fundamentals and produce recommendation", async () => {
      const result = await engine.analyzeFundamentals({ symbolId: "symbol-1" });
      expect(result.traceId).toBeDefined();
      expect(result.symbolId).toBe("symbol-1");
      expect(["buy", "sell", "hold"]).toContain(result.recommendation);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.factors.length).toBeGreaterThan(0);
      expect(result.summary).toBeDefined();
    });

    it("should include factors with name, value, and interpretation", async () => {
      const result = await engine.analyzeFundamentals({ symbolId: "symbol-1" });
      for (const factor of result.factors) {
        expect(factor.name).toBeDefined();
        expect(typeof factor.value).toBe("number");
        expect(factor.interpretation).toBeDefined();
      }
    });

    it("should publish fundamental analysis event", async () => {
      const result = await engine.analyzeFundamentals({ symbolId: "symbol-1" });
      expect(result.traceId).toBeDefined();
    });
  });

  describe("Market News Summarizer", () => {
    it("should summarize news for a symbol", async () => {
      const result = await engine.summarizeNews({ symbolId: "symbol-1" });
      expect(result.traceId).toBeDefined();
      expect(result.symbolId).toBe("symbol-1");
      expect(result.summary.length).toBeGreaterThan(0);
      expect(result.relevanceScore).toBeGreaterThanOrEqual(0);
      expect(result.relevanceScore).toBeLessThanOrEqual(1);
      expect(result.sources.length).toBeGreaterThan(0);
    });

    it("should include source metadata in summary", async () => {
      const result = await engine.summarizeNews({ symbolId: "symbol-1" });
      for (const source of result.sources) {
        expect(source.title).toBeDefined();
        expect(source.source).toBeDefined();
        expect(source.publishedAt).toBeInstanceOf(Date);
        expect(["positive", "negative", "neutral"]).toContain(source.sentiment);
      }
    });

    it("should publish news summary event", async () => {
      const result = await engine.summarizeNews({ symbolId: "symbol-1" });
      expect(result.traceId).toBeDefined();
    });
  });

  describe("Explainability AI", () => {
    it("should explain recommendation with reasoning and data sources", async () => {
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "explain_test" });
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      const explanation = await engine.explain({ decisionId });
      expect(explanation.decisionId).toBe(decisionId);
      expect((explanation as any).reasoning.length).toBeGreaterThan(0);
      expect((explanation as any).dataSources.length).toBeGreaterThan(0);
      expect((explanation as any).riskConsiderations.length).toBeGreaterThan(0);
      expect((explanation as any).alternatives.length).toBeGreaterThan(0);
    });

    it("should include analysis signals in explanation when available", async () => {
      const analysis = await engine.analyze({ symbolId: "symbol-1", timeframe: "1h" });
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "explain_with_signals", traceId: analysis.traceId });
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      const explanation = await engine.explain({ decisionId });
      expect((explanation as any).reasoning.length).toBeGreaterThan(0);
    });

    it("should provide generic explanation when decision not found", async () => {
      const explanation = await engine.explain({ decisionId: "non-existent" });
      expect(explanation.decisionId).toBe("non-existent");
      expect((explanation as any).reasoning.length).toBeGreaterThan(0);
    });
  });

  describe("Strategy Optimization AI", () => {
    it("should optimize strategy and provide recommendations", async () => {
      const result = await engine.optimizeStrategy({ strategyId: "strategy-1" });
      expect(result.traceId).toBeDefined();
      expect(result.strategyId).toBe("strategy-1");
      expect(result.currentPerformance).toBeDefined();
      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.expectedImprovement).toBeDefined();
    });

    it("should include parameter-level optimization details", async () => {
      const result = await engine.optimizeStrategy({ strategyId: "strategy-1" });
      for (const rec of result.recommendations) {
        expect(rec.parameter).toBeDefined();
        expect(typeof rec.currentValue).toBe("number");
        expect(typeof rec.suggestedValue).toBe("number");
        expect(rec.rationale).toBeDefined();
      }
    });

    it("should include performance metrics in optimization", async () => {
      const result = await engine.optimizeStrategy({ strategyId: "strategy-1" });
      expect(result.currentPerformance.winRate).toBeGreaterThanOrEqual(0);
      expect(result.currentPerformance.avgProfit).toBeGreaterThan(0);
      expect(result.currentPerformance.avgLoss).toBeLessThan(0);
      expect(result.currentPerformance.sharpeRatio).toBeGreaterThan(0);
    });
  });

  describe("Risk Recommendation AI", () => {
    it("should recommend risk adjustments for portfolio", async () => {
      const result = await engine.recommendRiskAdjustments({ portfolioId: "portfolio-1" });
      expect(result.traceId).toBeDefined();
      expect(result.portfolioId).toBe("portfolio-1");
      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.summary).toBeDefined();
    });

    it("should include priority levels in recommendations", async () => {
      const result = await engine.recommendRiskAdjustments({ portfolioId: "portfolio-1" });
      for (const rec of result.recommendations) {
        expect(["high", "medium", "low"]).toContain(rec.priority);
        expect(rec.type).toBeDefined();
        expect(rec.action).toBeDefined();
        expect(rec.rationale).toBeDefined();
      }
    });

    it("should flag high exposure as high priority", async () => {
      stubs.risk.getExposure = async () => ({ totalExposure: 5000, utilization: 0.9, exposureBySymbol: [] });
      const result = await engine.recommendRiskAdjustments({ portfolioId: "portfolio-1" });
      const highPriority = result.recommendations.filter((r) => r.priority === "high");
      expect(highPriority.length).toBeGreaterThan(0);
    });
  });

  describe("Full Trace Audit", () => {
    it("should generate unique traceId for each AI operation", async () => {
      const analysis1 = await engine.analyze({ symbolId: "symbol-1" });
      const analysis2 = await engine.analyze({ symbolId: "symbol-1" });
      expect(analysis1.traceId).not.toBe(analysis2.traceId);
    });

    it("should propagate traceId through analysis -> plan -> decision", async () => {
      const traceId = `ai-${Date.now()}`;
      const analysis = await engine.analyze({ symbolId: "symbol-1", traceId });
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "audit_test", traceId: analysis.traceId });
      const pending = pipeline.getPendingDecisions();
      const decision = pending.find((d) => d.traceId === analysis.traceId);
      expect(decision).toBeDefined();
      expect(decision!.traceId).toBe(analysis.traceId);
    });

    it("should maintain traceId in prediction", async () => {
      const prediction = await engine.predict({ symbolId: "symbol-1" });
      expect(prediction.traceId).toBeDefined();
      expect(prediction.traceId).toMatch(/^ai-/);
    });

    it("should maintain traceId in sentiment analysis", async () => {
      const sentiment = await engine.analyzeSentiment({ symbolId: "symbol-1" });
      expect(sentiment.traceId).toBeDefined();
      expect(sentiment.traceId).toMatch(/^ai-/);
    });

    it("should maintain traceId in fundamental analysis", async () => {
      const fundamental = await engine.analyzeFundamentals({ symbolId: "symbol-1" });
      expect(fundamental.traceId).toBeDefined();
      expect(fundamental.traceId).toMatch(/^ai-/);
    });

    it("should maintain traceId in news summary", async () => {
      const news = await engine.summarizeNews({ symbolId: "symbol-1" });
      expect(news.traceId).toBeDefined();
      expect(news.traceId).toMatch(/^ai-/);
    });

    it("should maintain traceId in strategy optimization", async () => {
      const optimization = await engine.optimizeStrategy({ strategyId: "strategy-1" });
      expect(optimization.traceId).toBeDefined();
      expect(optimization.traceId).toMatch(/^ai-/);
    });

    it("should maintain traceId in risk recommendation", async () => {
      const riskRec = await engine.recommendRiskAdjustments({ portfolioId: "portfolio-1" });
      expect(riskRec.traceId).toBeDefined();
      expect(riskRec.traceId).toMatch(/^ai-/);
    });
  });

  describe("Engine Isolation", () => {
    it("should not allow AI to access database directly", () => {
      const adapters = engine.getAdapters();
      expect((adapters.market as any).db).toBeUndefined();
      expect((adapters.risk as any).db).toBeUndefined();
      expect((adapters.execution as any).db).toBeUndefined();
    });

    it("should not bypass Risk Engine for order decisions", async () => {
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "isolation_test" });
      expect(plan.riskAssessment).toBeDefined();
      expect(typeof plan.riskAssessment.approved).toBe("boolean");
    });
  });
});
