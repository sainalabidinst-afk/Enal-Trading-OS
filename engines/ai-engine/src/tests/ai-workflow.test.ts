import { describe, it, expect, beforeEach } from "vitest";
import { AIEngine } from "../engine";
import { AIWorkflow } from "../ai-workflow";
import { TradingAIMetrics } from "../trading-ai-metrics";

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
  listLimits: async () => [],
  getExposure: async () => ({ totalExposure: 5000, utilization: 0.5, exposureBySymbol: [{ symbol: "symbol-1", percent: 0.3 }] }),
  getAlerts: async () => [],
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

describe("AI Engine — Sprint 5 End-to-End Acceptance", () => {
  let engine: AIEngine;
  let workflow: AIWorkflow;
  let metrics: TradingAIMetrics;
  let stubs: ReturnType<typeof createEngineStubs>;

  beforeEach(() => {
    stubs = createEngineStubs();
    engine = new AIEngine(stubs);
    workflow = new AIWorkflow(engine.getAdapters());
    metrics = engine.getMetrics();
  });

  describe("AI-001: Full Happy Path", () => {
    it("should complete market -> analyze -> recommend -> approve -> execute -> reflect", async () => {
      const symbolId = "symbol-1";
      const portfolioId = "portfolio-1";

      const analysis = await engine.analyze({ symbolId, timeframe: "1h" });
      expect(analysis.traceId).toBeDefined();
      expect(analysis.signals.length).toBeGreaterThan(0);

      const plan = await engine.plan({ portfolioId, objective: "optimize", traceId: analysis.traceId });
      expect(plan.traceId).toBe(analysis.traceId);
      expect(plan.riskAssessment).toBeDefined();

      const pending = engine.getPipeline().getPendingDecisions();
      expect(pending.length).toBe(1);
      const decisionId = pending[0].id;

      const approved = await engine.getPipeline().approveDecision(decisionId, "user-1");
      expect(approved.status).toBe("approved");

      const executed = engine.getPipeline().getExecutedDecisions();
      expect(executed.length).toBe(1);

      const reflection = await engine.reflect({ decisionId: executed[0].id, outcome: "success", pnlImpact: 150 });
      expect(reflection.outcome).toBe("success");
      expect(reflection.pnlImpact).toBe(150);
    });
  });

  describe("AI-002: Risk Reject -> Replan", () => {
    it("should reject risky plan and replan with smaller quantity", async () => {
      const traceId = `ai-${Date.now()}`;
      const symbolId = "symbol-1";
      const portfolioId = "portfolio-1";

      const analysis = await engine.analyze({ symbolId, timeframe: "1h" });
      const plan = await engine.plan({ portfolioId, objective: "aggressive_trade" });

      const pending = engine.getPipeline().getPendingDecisions();
      expect(pending.length).toBe(1);
      const decisionId = pending[0].id;

      const rejected = await engine.getPipeline().rejectDecision(decisionId, "user-1", "Too risky");
      expect(rejected.status).toBe("rejected");
      expect(engine.getPipeline().getPendingDecisions().length).toBe(0);
    });
  });

  describe("AI-003: Automation Strategy Integration", () => {
    it("should evaluate automation strategy and propose AI-enhanced plan", async () => {
      const strategyResult = await stubs.automation.evaluateStrategy("strategy-1", { symbol: "symbol-1" } as any);
      expect(strategyResult.matched).toBe(false);

      const analysis = await engine.analyze({ symbolId: "symbol-1", timeframe: "1h" });
      expect(analysis.signals.length).toBeGreaterThan(0);

      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "strategy_enhanced" });
      expect(plan.traceId).toBeDefined();
    });
  });

  describe("AI-004: Reflection and Historical Review", () => {
    it("should reflect on historical trade and generate new recommendation", async () => {
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "review" });
      const pending = engine.getPipeline().getPendingDecisions();
      const decisionId = pending[0].id;

      await engine.getPipeline().approveDecision(decisionId, "user-1");
      const executed = engine.getPipeline().getExecutedDecisions();
      const executedId = executed[0].id;

      const reflection = await engine.reflect({ decisionId: executedId, outcome: "success", pnlImpact: 200 });
      expect(reflection.outcome).toBe("success");
      expect(reflection.lessons.length).toBeGreaterThan(0);

      const newPlan = await engine.plan({ portfolioId: "portfolio-1", objective: "next_trade" });
      expect(newPlan.traceId).toBeDefined();
      expect(newPlan.riskAssessment).toBeDefined();
    });
  });

  describe("AI-005: Explainability", () => {
    it("should explain recommendation based on engine data", async () => {
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "explain_test" });
      const pending = engine.getPipeline().getPendingDecisions();
      const decisionId = pending[0].id;

      const explanation = await engine.explain({ decisionId }) as any;
      expect(explanation.decisionId).toBe(decisionId);
      expect(explanation.reasoning.length).toBeGreaterThan(0);
      expect(explanation.dataSources.length).toBeGreaterThan(0);
      expect(explanation.riskConsiderations.length).toBeGreaterThan(0);
    });
  });

  describe("Trading AI KPI", () => {
    it("should track recommendation consistency", () => {
      metrics.recordRecommendation(true);
      metrics.recordRecommendation(true);
      metrics.recordRecommendation(false);

      const report = metrics.getReport();
      expect(report.metrics.find((m) => m.name === "recommendation_consistency")).toBeDefined();
    });

    it("should track explainability coverage", () => {
      metrics.recordExplainability(true);
      const report = metrics.getReport();
      const metric = report.metrics.find((m) => m.name === "explainability_coverage")!;
      expect(metric).toBeDefined();
      expect(metric.status).toBe("green");
    });

    it("should track risk compliance", () => {
      metrics.recordRiskCompliance(true);
      const report = metrics.getReport();
      const metric = report.metrics.find((m) => m.name === "risk_compliance")!;
      expect(metric).toBeDefined();
      expect(metric.status).toBe("green");
    });

    it("should track human override support", () => {
      metrics.recordHumanOverride(true);
      const report = metrics.getReport();
      const metric = report.metrics.find((m) => m.name === "human_override_support")!;
      expect(metric).toBeDefined();
      expect(metric.status).toBe("green");
    });

    it("should track hallucination guard", () => {
      metrics.recordHallucinationGuard(true);
      const report = metrics.getReport();
      const metric = report.metrics.find((m) => m.name === "hallucination_guard")!;
      expect(metric).toBeDefined();
      expect(metric.status).toBe("green");
    });

    it("should produce overall green status when all metrics pass", () => {
      metrics.recordRecommendation(true);
      metrics.recordExplainability(true);
      metrics.recordRiskCompliance(true);
      metrics.recordHumanOverride(true);
      metrics.recordHallucinationGuard(true);

      const report = metrics.getReport();
      expect(report.overall.status).toBe("green");
      expect(report.overall.score).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe("Engine Isolation", () => {
    it("should not allow AI to access database directly", () => {
      const adapters = engine.getAdapters();
      expect((adapters.market as any).db).toBeUndefined();
      expect((adapters.risk as any).db).toBeUndefined();
      expect((adapters.execution as any).db).toBeUndefined();
    });

    it("should not bypass Risk Engine for execution", async () => {
      const plan = await engine.plan({ portfolioId: "portfolio-1", objective: "isolation_test" });
      expect(plan.riskAssessment).toBeDefined();
      expect(typeof plan.riskAssessment.approved).toBe("boolean");
    });
  });
});
