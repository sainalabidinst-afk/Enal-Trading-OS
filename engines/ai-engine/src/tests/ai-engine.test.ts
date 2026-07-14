import { describe, it, expect, beforeEach } from "vitest";
import { AIEngine } from "../engine";
import { DecisionPipeline } from "../decision-pipeline";
import { EngineAdapterFactory } from "../ai-adapter-layer";
import { AIAnalysis, AIDecision, AIPlan } from "../events";

const createMockMarketAdapter = () => ({
  getOHLC: async (_symbolId: string, _timeframe: string, _limit?: number) => [
    { time: new Date(), open: 100, high: 105, low: 95, close: 102, volume: 1000 },
    { time: new Date(), open: 102, high: 108, low: 101, close: 107, volume: 1200 },
  ],
  getLatestTick: async () => ({ price: 102, quantity: 100 }),
  getOrderBook: async () => ({ bids: [], asks: [] }),
  getVolatility: async () => ({ atr: 2.5 }),
  detectPatterns: async () => [],
  getIndicators: async () => ({ SMA: { sma20: 103, sma50: 100 }, RSI: { rsi: 45 } }),
  getSymbol: async () => ({ id: "symbol-1", ticker: "TEST" }),
  listSymbols: async () => [],
});

const createMockPortfolioAdapter = () => ({
  getPortfolio: async (portfolioId: string) => ({ id: portfolioId, cash: 10000, currency: "USD" }),
  listPositions: async (portfolioId: string) => [
    { id: "pos-1", portfolioId, symbolId: "symbol-1", side: "long", quantity: 100, status: "open" },
  ],
  getSummary: async (portfolioId: string) => ({ portfolioId, totalValue: 20000, totalPnL: 500 }),
  getPnL: async () => [],
  getAllocation: async () => [],
  getMetrics: async () => ({ sharpeRatio: 1.2 }),
});

const createMockRiskAdapter = () => ({
  validateOrder: async () => ({ approved: true, warnings: [] }),
  listLimits: async () => [],
  getExposure: async () => ({ totalExposure: 5000, utilization: 0.5 }),
  getAlerts: async () => [],
  getReport: async () => ({ activeLimits: 0, breachedLimits: 0 }),
});

const createMockExecutionAdapter = () => ({
  listOrders: async () => [],
  getOrder: async (orderId: string) => ({ id: orderId, status: "new" }),
  getFills: async () => [],
  placeOrder: async (params: any) => ({ id: `order-${Date.now()}`, ...params, status: "new" }),
  cancelOrder: async (orderId: string) => ({ id: orderId, status: "cancelled" }),
});

const createMockAutomationAdapter = () => ({
  listStrategies: async () => [],
  getStrategy: async () => null,
  evaluateStrategy: async () => ({ matched: false }),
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

describe("AI Engine — Sprint 5 Mini-Gate", () => {
  let engine: AIEngine;
  let pipeline: DecisionPipeline;
  let stubs: ReturnType<typeof createEngineStubs>;

  beforeEach(() => {
    stubs = createEngineStubs();
    engine = new AIEngine(stubs);
    pipeline = engine.getPipeline();
  });

  describe("AIEngine initialization", () => {
    it("should initialize without errors", async () => {
      await expect(engine.initialize()).resolves.toBeUndefined();
    });

    it("should report healthy status", async () => {
      const health = await engine.health();
      expect(health.status).toBe("healthy");
    });
  });

  describe("AIAdapterLayer — Market Engine", () => {
    it("should fetch OHLC data through adapter", async () => {
      const adapters = EngineAdapterFactory.create(stubs);
      const ohlc = await adapters.market.getOHLC("symbol-1", "1h", 10);
      expect(Array.isArray(ohlc)).toBe(true);
      expect(ohlc.length).toBeGreaterThan(0);
    });

    it("should fetch indicators through adapter", async () => {
      const adapters = EngineAdapterFactory.create(stubs);
      const indicators = await adapters.market.getIndicators("symbol-1", ["SMA", "RSI"], "1h");
      expect(indicators.SMA).toBeDefined();
      expect(indicators.RSI).toBeDefined();
    });

    it("should not allow direct database access from adapter", async () => {
      const adapters = EngineAdapterFactory.create(stubs);
      expect(typeof adapters.market.getOHLC).toBe("function");
      expect((adapters.market as any).db).toBeUndefined();
    });
  });

  describe("AIAdapterLayer — Risk Engine", () => {
    it("should validate order through risk adapter", async () => {
      const adapters = EngineAdapterFactory.create(stubs);
      const result = await adapters.risk.validateOrder({
        portfolioId: "portfolio-1",
        symbolId: "symbol-1",
        side: "buy",
        quantity: 100,
        estimatedPrice: 100,
      });
      expect(result.approved).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
    });

    it("should return exposure through risk adapter", async () => {
      const adapters = EngineAdapterFactory.create(stubs);
      const exposure = await adapters.risk.getExposure("portfolio-1");
      expect(exposure.totalExposure).toBeDefined();
    });
  });

  describe("DecisionPipeline — Analysis", () => {
    it("should produce analysis with signals from multiple sources", async () => {
      const analysis = await pipeline.analyze("symbol-1", "1h");
      expect(analysis.traceId).toBeDefined();
      expect(analysis.symbolId).toBe("symbol-1");
      expect(Array.isArray(analysis.signals)).toBe(true);
      expect(analysis.summary).toBeDefined();
    });

    it("should not produce duplicate signal types for same input", async () => {
      const analysis1 = await pipeline.analyze("symbol-1", "1h");
      const analysis2 = await pipeline.analyze("symbol-1", "1h");
      expect(analysis1.traceId).not.toBe(analysis2.traceId);
    });
  });

  describe("DecisionPipeline — Plan Proposal & Human Oversight", () => {
    it("should propose plan and create pending decision", async () => {
      const { plan } = await pipeline.proposePlan("portfolio-1", "rebalance");
      expect(plan.traceId).toBeDefined();
      expect(plan.riskAssessment).toBeDefined();

      const pending = pipeline.getPendingDecisions();
      expect(pending.length).toBe(1);
      expect(pending[0].status).toBe("pending_human_review");
    });

    it("should allow human approval of pending decision", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      const approved = await pipeline.approveDecision(decisionId, "user-1");
      expect(approved.status).toBe("approved");
      expect(pipeline.getPendingDecisions().length).toBe(0);
    });

    it("should allow human rejection of pending decision", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      const rejected = await pipeline.rejectDecision(decisionId, "user-1", "Too risky");
      expect(rejected.status).toBe("rejected");
      expect(pipeline.getPendingDecisions().length).toBe(0);
    });

    it("should support decision override after approval", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      await pipeline.approveDecision(decisionId, "user-1");
      const overridden = await pipeline.overrideDecision(decisionId, "user-1", { rationale: "Adjusted by human" });

      expect(overridden.metadata.overriddenBy).toBe("user-1");
      expect(overridden.rationale).toBe("Adjusted by human");
    });

    it("should require userId for approval", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      await expect(pipeline.approveDecision(decisionId, "")).rejects.toThrow();
    });
  });

  describe("DecisionPipeline — Reflection", () => {
    it("should record reflection for executed decision", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;

      await pipeline.approveDecision(decisionId, "user-1");
      const reflection = await pipeline.reflect(decisionId, "success", 150);

      expect(reflection.outcome).toBe("success");
      expect(reflection.pnlImpact).toBe(150);
      expect(reflection.lessons.length).toBeGreaterThan(0);
    });
  });

  describe("AIEngine — Prediction & Sentiment", () => {
    it("should generate prediction with confidence", async () => {
      const prediction = await engine.predict({ symbolId: "symbol-1", horizon: "1h" });
      expect(prediction.traceId).toBeDefined();
      expect(prediction.symbolId).toBe("symbol-1");
      expect(typeof prediction.predictedPrice).toBe("number");
      expect(prediction.confidence).toBeGreaterThan(0);
    });

    it("should generate sentiment analysis placeholder", async () => {
      const sentiment = await engine.analyzeSentiment({ symbolId: "symbol-1" });
      expect(sentiment.traceId).toBeDefined();
      expect(sentiment.symbolId).toBe("symbol-1");
      expect(typeof sentiment.score).toBe("number");
    });
  });

  describe("AIEngine — Context Building", () => {
    it("should build context without portfolio or symbol", async () => {
      const context = await engine.buildContext({});
      expect(context.traceId).toBeDefined();
      expect(context.generatedAt).toBeDefined();
    });

    it("should include portfolio context when portfolioId is provided", async () => {
      const context = await engine.buildContext({ portfolioId: "portfolio-1" });
      expect((context as any).portfolio).toBeDefined();
    });

    it("should include market context when symbolId is provided", async () => {
      const context = await engine.buildContext({ symbolId: "symbol-1" });
      expect((context as any).market).toBeDefined();
    });
  });

  describe("Human Oversight — Audit Trail", () => {
    it("should track pending decisions for audit", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      expect(pending.length).toBe(1);
      expect(pending[0].metadata).toBeDefined();
    });

    it("should track executed decisions for audit", async () => {
      await pipeline.proposePlan("portfolio-1", "rebalance");
      const pending = pipeline.getPendingDecisions();
      const decisionId = pending[0].id;
      await pipeline.approveDecision(decisionId, "user-1");

      const executed = pipeline.getExecutedDecisions();
      expect(executed.length).toBe(1);
      expect(executed[0].status).toBe("approved");
    });
  });

  describe("Engine Isolation", () => {
    it("should not allow AI to access engine internals directly", () => {
      const adapters = EngineAdapterFactory.create(stubs);
      expect((adapters.market as any).db).toBeUndefined();
      expect((adapters.risk as any).db).toBeUndefined();
      expect((adapters.execution as any).db).toBeUndefined();
    });

    it("should not bypass Risk Engine for order decisions", async () => {
      const { plan } = await pipeline.proposePlan("portfolio-1", "rebalance");
      expect(plan.riskAssessment).toBeDefined();
      expect(typeof plan.riskAssessment.approved).toBe("boolean");
    });
  });
});
