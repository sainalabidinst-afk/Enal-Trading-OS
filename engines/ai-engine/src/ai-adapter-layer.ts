import { createLogger } from "@enaltrading/logger";
import { AIEvent, AIEventType } from "./events";

const logger = createLogger({ name: "ai-engine:adapter" });

export interface EngineAdapters {
  market: MarketEngineAdapter;
  portfolio: PortfolioEngineAdapter;
  risk: RiskEngineAdapter;
  execution: ExecutionEngineAdapter;
  automation: AutomationEngineAdapter;
  orchestrator: OrchestratorEngineAdapter;
}

export interface MarketEngineAdapter {
  getOHLC(symbolId: string, timeframe: string, limit?: number): Promise<any[]>;
  getLatestTick(symbolId: string): Promise<any>;
  getOrderBook(symbolId: string, depth?: number): Promise<any>;
  getVolatility(symbolId: string, timeframe: string): Promise<any>;
  detectPatterns(symbolId: string, timeframe: string): Promise<any[]>;
  getIndicators(symbolId: string, indicators: string[], timeframe: string): Promise<Record<string, Record<string, number>>>;
  getSymbol(symbolId: string): Promise<any>;
  listSymbols(filter?: any): Promise<any[]>;
}

export interface PortfolioEngineAdapter {
  getPortfolio(portfolioId: string): Promise<any>;
  listPositions(portfolioId: string): Promise<any[]>;
  getSummary(portfolioId: string): Promise<any>;
  getPnL(portfolioId: string, period?: string): Promise<any>;
  getAllocation(portfolioId: string): Promise<any>;
  getMetrics(portfolioId: string, period?: string): Promise<any>;
}

export interface RiskEngineAdapter {
  validateOrder(params: { portfolioId: string; symbolId: string; side: string; quantity: number; estimatedPrice: number }): Promise<{ approved: boolean; warnings: string[]; reason?: string }>;
  getLimits(portfolioId?: string): Promise<any[]>;
  getExposure(portfolioId: string): Promise<any>;
  getAlerts(portfolioId?: string): Promise<any[]>;
  getReport(portfolioId?: string): Promise<any>;
}

export interface ExecutionEngineAdapter {
  listOrders(portfolioId?: string): Promise<any[]>;
  getOrder(orderId: string): Promise<any>;
  getFills(orderId: string): Promise<any[]>;
  placeOrder(params: { portfolioId: string; symbolId: string; side: string; quantity: number; price?: number; idempotencyKey?: string; metadata?: Record<string, unknown> }): Promise<any>;
  cancelOrder(orderId: string): Promise<any>;
}

export interface AutomationEngineAdapter {
  listStrategies(): Promise<any[]>;
  getStrategy(strategyId: string): Promise<any>;
  evaluateStrategy(strategyId: string, context: Record<string, unknown>): Promise<{ matched: boolean; rule?: any; actions?: any[] }>;
  listWorkflows(): Promise<any[]>;
  listTasks(): Promise<any[]>;
}

export interface OrchestratorEngineAdapter {
  listSagas(): Promise<any[]>;
  getSaga(sagaId: string): Promise<any>;
  listWorkflows(): Promise<any[]>;
  getWorkflow(workflowId: string): Promise<any>;
}

export class EngineAdapterFactory {
  static create(engines: {
    market?: any;
    portfolio?: any;
    risk?: any;
    execution?: any;
    automation?: any;
    orchestrator?: any;
  }): EngineAdapters {
    return {
      market: {
        getOHLC: (symbolId, timeframe, limit) => engines.market?.getOHLC({ symbolId, timeframe, limit }),
        getLatestTick: (symbolId) => engines.market?.getLatestTick(symbolId),
        getOrderBook: (symbolId, depth) => engines.market?.getOrderBook(symbolId, depth),
        getVolatility: (symbolId, timeframe) => engines.market?.getVolatility(symbolId, timeframe),
        detectPatterns: (symbolId, timeframe) => engines.market?.detectPatterns(symbolId, timeframe),
        getIndicators: (symbolId, indicators, timeframe) => engines.market?.getIndicators(symbolId, indicators, timeframe),
        getSymbol: (symbolId) => engines.market?.getSymbol(symbolId),
        listSymbols: (filter) => engines.market?.listSymbols(filter),
      } as MarketEngineAdapter,
      portfolio: {
        getPortfolio: (portfolioId) => engines.portfolio?.getPortfolio(portfolioId),
        listPositions: (portfolioId) => engines.portfolio?.listPositions(portfolioId),
        getSummary: (portfolioId) => engines.portfolio?.getSummary(portfolioId),
        getPnL: (portfolioId, period) => engines.portfolio?.getPnL({ portfolioId, period }),
        getAllocation: (portfolioId) => engines.portfolio?.getAllocation(portfolioId),
        getMetrics: (portfolioId, period) => engines.portfolio?.getMetrics({ portfolioId, period }),
      } as PortfolioEngineAdapter,
      risk: {
        validateOrder: (params) => engines.risk?.validateOrder(params),
        getLimits: (portfolioId) => engines.risk?.listLimits(portfolioId),
        getExposure: (portfolioId) => engines.risk?.getExposure({ portfolioId }),
        getAlerts: (portfolioId) => engines.risk?.getAlerts(portfolioId),
        getReport: (portfolioId) => engines.risk?.getReport(portfolioId),
      } as RiskEngineAdapter,
      execution: {
        listOrders: (portfolioId) => engines.execution?.listOrders(),
        getOrder: (orderId) => engines.execution?.getOrder(orderId),
        getFills: (orderId) => engines.execution?.getFills(orderId),
        placeOrder: (params) => engines.execution?.placeOrder(params),
        cancelOrder: (orderId) => engines.execution?.cancelOrder(orderId),
      } as ExecutionEngineAdapter,
      automation: {
        listStrategies: () => engines.automation?.listStrategies(),
        getStrategy: (strategyId) => engines.automation?.getStrategy(strategyId),
        evaluateStrategy: (strategyId, context) => engines.automation?.evaluateStrategy(strategyId, context),
        listWorkflows: () => engines.automation?.listWorkflows(),
        listTasks: () => engines.automation?.listTasks(),
      } as AutomationEngineAdapter,
      orchestrator: {
        listSagas: () => engines.orchestrator?.listSagas(),
        getSaga: (sagaId) => engines.orchestrator?.getSaga(sagaId),
        listWorkflows: () => engines.orchestrator?.listWorkflows(),
        getWorkflow: (workflowId) => engines.orchestrator?.getWorkflow(workflowId),
      } as OrchestratorEngineAdapter,
    };
  }
}
