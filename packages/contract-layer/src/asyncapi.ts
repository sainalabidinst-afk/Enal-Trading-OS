/**
 * Enal Trading OS — AsyncAPI Contract
 *
 * Defines all event-driven message contracts for the platform.
 */

export const ASYNCAPI_SPEC = {
  asyncapi: "2.6.0",
  info: {
    title: "Enal Trading OS Event API",
    version: "1.0.0",
    description: "Event-driven contracts for financial intelligence platform",
  },
  servers: {
    production: {
      url: "nats://localhost:4222",
      protocol: "nats",
    },
    development: {
      url: "nats://localhost:4222",
      protocol: "nats",
    },
  },
  channels: {
    "feature.computed": {
      publish: {
        summary: "Published when a feature is computed",
        message: {
          $ref: "#/components/messages/FeatureComputed",
        },
      },
    },
    "market.symbol.created": {
      publish: {
        summary: "Published when a new symbol is created",
        message: {
          $ref: "#/components/messages/MarketSymbolCreated",
        },
      },
    },
    "market.symbol.updated": {
      publish: {
        summary: "Published when a symbol is updated",
        message: {
          $ref: "#/components/messages/MarketSymbolUpdated",
        },
      },
    },
    "market.ohlc.updated": {
      publish: {
        summary: "Published when OHLC data is updated",
        message: {
          $ref: "#/components/messages/MarketOHLCUpdated",
        },
      },
    },
    "market.tick.received": {
      publish: {
        summary: "Published when a tick is received",
        message: {
          $ref: "#/components/messages/MarketTickReceived",
        },
      },
    },
    "market.orderbook.updated": {
      publish: {
        summary: "Published when order book is updated",
        message: {
          $ref: "#/components/messages/MarketOrderBookUpdated",
        },
      },
    },
    "market.pattern.detected": {
      publish: {
        summary: "Published when a pattern is detected",
        message: {
          $ref: "#/components/messages/MarketPatternDetected",
        },
      },
    },
    "ai.analysis.completed": {
      publish: {
        summary: "Published when AI analysis completes",
        message: {
          $ref: "#/components/messages/AIAnalysisCompleted",
        },
      },
    },
    "ai.plan.proposed": {
      publish: {
        summary: "Published when AI proposes a plan",
        message: {
          $ref: "#/components/messages/AIPlanProposed",
        },
      },
    },
    "ai.decision.approved": {
      publish: {
        summary: "Published when a decision is approved",
        message: {
          $ref: "#/components/messages/AIDecisionApproved",
        },
      },
    },
    "execution.order.created": {
      publish: {
        summary: "Published when an order is created",
        message: {
          $ref: "#/components/messages/ExecutionOrderCreated",
        },
      },
    },
    "execution.order.filled": {
      publish: {
        summary: "Published when an order is filled",
        message: {
          $ref: "#/components/messages/ExecutionOrderFilled",
        },
      },
    },
    "portfolio.position.opened": {
      publish: {
        summary: "Published when a position is opened",
        message: {
          $ref: "#/components/messages/PortfolioPositionOpened",
        },
      },
    },
    "portfolio.position.closed": {
      publish: {
        summary: "Published when a position is closed",
        message: {
          $ref: "#/components/messages/PortfolioPositionClosed",
        },
      },
    },
    "risk.limit.breached": {
      publish: {
        summary: "Published when a risk limit is breached",
        message: {
          $ref: "#/components/messages/RiskLimitBreached",
        },
      },
    },
    "automation.trigger.fired": {
      publish: {
        summary: "Published when an automation trigger fires",
        message: {
          $ref: "#/components/messages/AutomationTriggerFired",
        },
      },
    },
    "orchestrator.saga.started": {
      publish: {
        summary: "Published when a saga is started",
        message: {
          $ref: "#/components/messages/OrchestratorSagaStarted",
        },
      },
    },
  },
  components: {
    messages: {
      MarketSymbolCreated: {
        name: "MarketSymbolCreated",
        title: "Symbol Created",
        summary: "Published when a new symbol is created",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketSymbolCreatedPayload",
        },
      },
      FeatureComputed: {
        name: "FeatureComputed",
        title: "Feature Computed",
        summary: "Published when a feature value is computed",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/FeatureComputedPayload",
        },
      },
      MarketSymbolUpdated: {
        name: "MarketSymbolUpdated",
        title: "Symbol Updated",
        summary: "Published when a symbol is updated",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketSymbolUpdatedPayload",
        },
      },
      MarketOHLCUpdated: {
        name: "MarketOHLCUpdated",
        title: "OHLC Updated",
        summary: "Published when OHLC data is updated",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketOHLCUpdatedPayload",
        },
      },
      MarketTickReceived: {
        name: "MarketTickReceived",
        title: "Tick Received",
        summary: "Published when a tick is received",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketTickReceivedPayload",
        },
      },
      MarketOrderBookUpdated: {
        name: "MarketOrderBookUpdated",
        title: "Order Book Updated",
        summary: "Published when order book is updated",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketOrderBookUpdatedPayload",
        },
      },
      MarketPatternDetected: {
        name: "MarketPatternDetected",
        title: "Pattern Detected",
        summary: "Published when a pattern is detected",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/MarketPatternDetectedPayload",
        },
      },
      AIAnalysisCompleted: {
        name: "AIAnalysisCompleted",
        title: "AI Analysis Completed",
        summary: "Published when AI analysis completes",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/AIAnalysisCompletedPayload",
        },
      },
      AIPlanProposed: {
        name: "AIPlanProposed",
        title: "AI Plan Proposed",
        summary: "Published when AI proposes a plan",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/AIPlanProposedPayload",
        },
      },
      AIDecisionApproved: {
        name: "AIDecisionApproved",
        title: "AI Decision Approved",
        summary: "Published when a decision is approved",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/AIDecisionApprovedPayload",
        },
      },
      ExecutionOrderCreated: {
        name: "ExecutionOrderCreated",
        title: "Order Created",
        summary: "Published when an order is created",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/ExecutionOrderCreatedPayload",
        },
      },
      ExecutionOrderFilled: {
        name: "ExecutionOrderFilled",
        title: "Order Filled",
        summary: "Published when an order is filled",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/ExecutionOrderFilledPayload",
        },
      },
      PortfolioPositionOpened: {
        name: "PortfolioPositionOpened",
        title: "Position Opened",
        summary: "Published when a position is opened",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/PortfolioPositionOpenedPayload",
        },
      },
      PortfolioPositionClosed: {
        name: "PortfolioPositionClosed",
        title: "Position Closed",
        summary: "Published when a position is closed",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/PortfolioPositionClosedPayload",
        },
      },
      RiskLimitBreached: {
        name: "RiskLimitBreached",
        title: "Risk Limit Breached",
        summary: "Published when a risk limit is breached",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/RiskLimitBreachedPayload",
        },
      },
      AutomationTriggerFired: {
        name: "AutomationTriggerFired",
        title: "Automation Trigger Fired",
        summary: "Published when an automation trigger fires",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/AutomationTriggerFiredPayload",
        },
      },
      OrchestratorSagaStarted: {
        name: "OrchestratorSagaStarted",
        title: "Saga Started",
        summary: "Published when a saga is started",
        contentType: "application/json",
        payload: {
          $ref: "#/components/schemas/OrchestratorSagaStartedPayload",
        },
      },
    },
    schemas: {
      MarketSymbolCreatedPayload: {
        type: "object",
        required: ["symbol"],
        properties: {
          symbol: { $ref: "#/components/schemas/Symbol" },
        },
      },
      FeatureComputedPayload: {
        type: "object",
        required: ["featureId", "symbolId", "value", "quality"],
        properties: {
          featureId: { type: "string" },
          symbolId: { type: "string" },
          value: {
            oneOf: [
              { type: "number" },
              { type: "object", additionalProperties: { type: "number" } },
            ],
          },
          quality: { type: "number" },
          computedAt: { type: "string", format: "date-time" },
          metadata: { type: "object" },
        },
      },
      MarketSymbolUpdatedPayload: {
        type: "object",
        required: ["symbol"],
        properties: {
          symbol: { $ref: "#/components/schemas/Symbol" },
        },
      },
      MarketOHLCUpdatedPayload: {
        type: "object",
        required: ["candle"],
        properties: {
          symbolId: { type: "string" },
          timeframe: { type: "string" },
          candle: { $ref: "#/components/schemas/OHLC" },
        },
      },
      MarketTickReceivedPayload: {
        type: "object",
        required: ["tick"],
        properties: {
          tick: { $ref: "#/components/schemas/Tick" },
        },
      },
      MarketOrderBookUpdatedPayload: {
        type: "object",
        required: ["orderBook"],
        properties: {
          orderBook: { $ref: "#/components/schemas/OrderBook" },
        },
      },
      MarketPatternDetectedPayload: {
        type: "object",
        required: ["pattern"],
        properties: {
          pattern: { $ref: "#/components/schemas/PatternDetection" },
        },
      },
      AIAnalysisCompletedPayload: {
        type: "object",
        required: ["analysis"],
        properties: {
          analysis: { $ref: "#/components/schemas/AIAnalysis" },
        },
      },
      AIPlanProposedPayload: {
        type: "object",
        required: ["plan", "decision"],
        properties: {
          plan: { $ref: "#/components/schemas/AIPlan" },
          decision: { $ref: "#/components/schemas/AIDecision" },
        },
      },
      AIDecisionApprovedPayload: {
        type: "object",
        required: ["decision"],
        properties: {
          decision: { $ref: "#/components/schemas/AIDecision" },
          approvedBy: { type: "string" },
        },
      },
      ExecutionOrderCreatedPayload: {
        type: "object",
        required: ["order"],
        properties: {
          order: { $ref: "#/components/schemas/Order" },
        },
      },
      ExecutionOrderFilledPayload: {
        type: "object",
        required: ["order", "fill"],
        properties: {
          order: { $ref: "#/components/schemas/Order" },
          fill: { $ref: "#/components/schemas/Fill" },
        },
      },
      PortfolioPositionOpenedPayload: {
        type: "object",
        required: ["position"],
        properties: {
          position: { $ref: "#/components/schemas/Position" },
        },
      },
      PortfolioPositionClosedPayload: {
        type: "object",
        required: ["position"],
        properties: {
          position: { $ref: "#/components/schemas/Position" },
          realizedPnl: { type: "number" },
        },
      },
      RiskLimitBreachedPayload: {
        type: "object",
        required: ["alert"],
        properties: {
          alert: { $ref: "#/components/schemas/RiskAlert" },
        },
      },
      AutomationTriggerFiredPayload: {
        type: "object",
        required: ["triggerId", "triggerType"],
        properties: {
          triggerId: { type: "string" },
          triggerType: { type: "string" },
          triggerName: { type: "string" },
          context: { type: "object" },
        },
      },
      OrchestratorSagaStartedPayload: {
        type: "object",
        required: ["saga"],
        properties: {
          saga: { $ref: "#/components/schemas/Saga" },
        },
      },
      Symbol: {
        type: "object",
        required: ["id", "ticker", "name", "exchange", "assetClass", "currency"],
        properties: {
          id: { type: "string" },
          ticker: { type: "string" },
          name: { type: "string" },
          exchange: { type: "string" },
          assetClass: { type: "string" },
          currency: { type: "string" },
          lotSize: { type: "number" },
          tickSize: { type: "number" },
          isActive: { type: "boolean" },
          metadata: { type: "object" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      OHLC: {
        type: "object",
        required: ["id", "symbolId", "timeframe", "time", "open", "high", "low", "close", "volume"],
        properties: {
          id: { type: "string" },
          symbolId: { type: "string" },
          timeframe: { type: "string" },
          time: { type: "string", format: "date-time" },
          open: { type: "number" },
          high: { type: "number" },
          low: { type: "number" },
          close: { type: "number" },
          volume: { type: "number" },
          adjustedClose: { type: "number" },
          metadata: { type: "object" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Tick: {
        type: "object",
        required: ["id", "symbolId", "time", "price", "quantity", "side"],
        properties: {
          id: { type: "string" },
          symbolId: { type: "string" },
          time: { type: "string", format: "date-time" },
          price: { type: "number" },
          quantity: { type: "number" },
          side: { type: "string", enum: ["buy", "sell", "unknown"] },
          exchange: { type: "string" },
          conditions: { type: "array", items: { type: "string" } },
          metadata: { type: "object" },
        },
      },
      OrderBook: {
        type: "object",
        required: ["id", "symbolId", "time", "bids", "asks", "spread", "midPrice"],
        properties: {
          id: { type: "string" },
          symbolId: { type: "string" },
          time: { type: "string", format: "date-time" },
          bids: {
            type: "array",
            items: {
              type: "object",
              properties: {
                price: { type: "number" },
                quantity: { type: "number" },
                count: { type: "number" },
              },
            },
          },
          asks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                price: { type: "number" },
                quantity: { type: "number" },
                count: { type: "number" },
              },
            },
          },
          spread: { type: "number" },
          midPrice: { type: "number" },
          metadata: { type: "object" },
        },
      },
      PatternDetection: {
        type: "object",
        required: ["name", "confidence", "strength", "timestamp"],
        properties: {
          name: { type: "string" },
          confidence: { type: "number" },
          strength: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
          metadata: { type: "object" },
        },
      },
      AIAnalysis: {
        type: "object",
        properties: {
          traceId: { type: "string" },
          symbolId: { type: "string" },
          timeframe: { type: "string" },
          signals: { type: "array", items: { type: "object" } },
          summary: { type: "string" },
          generatedAt: { type: "string", format: "date-time" },
        },
      },
      AIPlan: {
        type: "object",
        properties: {
          traceId: { type: "string" },
          portfolioId: { type: "string" },
          objective: { type: "string" },
          actions: { type: "array", items: { type: "object" } },
          riskAssessment: { type: "object" },
          generatedAt: { type: "string", format: "date-time" },
        },
      },
      AIDecision: {
        type: "object",
        required: ["id", "traceId", "type", "symbolId", "portfolioId", "confidence", "rationale", "status"],
        properties: {
          id: { type: "string" },
          traceId: { type: "string" },
          type: { type: "string", enum: ["buy", "sell", "hold", "adjust_position"] },
          symbolId: { type: "string" },
          portfolioId: { type: "string" },
          confidence: { type: "number" },
          rationale: { type: "string" },
          metadata: { type: "object" },
          timestamp: { type: "string", format: "date-time" },
          status: { type: "string" },
        },
      },
      Order: {
        type: "object",
        required: ["id", "portfolioId", "symbolId", "side", "orderType", "quantity", "status"],
        properties: {
          id: { type: "string" },
          clientOrderId: { type: "string" },
          portfolioId: { type: "string" },
          symbolId: { type: "string" },
          side: { type: "string" },
          orderType: { type: "string" },
          quantity: { type: "number" },
          price: { type: "number" },
          stopPrice: { type: "number" },
          timeInForce: { type: "string" },
          status: { type: "string" },
          filledQuantity: { type: "number" },
          avgFillPrice: { type: "number" },
          leavesQuantity: { type: "number" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          metadata: { type: "object" },
        },
      },
      Fill: {
        type: "object",
        required: ["id", "orderId", "symbolId", "side", "quantity", "price", "commission", "fees", "timestamp"],
        properties: {
          id: { type: "string" },
          orderId: { type: "string" },
          symbolId: { type: "string" },
          side: { type: "string" },
          quantity: { type: "number" },
          price: { type: "number" },
          commission: { type: "number" },
          fees: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
          liquidity: { type: "string" },
          correlationId: { type: "string" },
          idempotencyKey: { type: "string" },
          metadata: { type: "object" },
        },
      },
      Position: {
        type: "object",
        required: ["id", "portfolioId", "symbolId", "side", "quantity", "avgPrice", "currentPrice", "status"],
        properties: {
          id: { type: "string" },
          portfolioId: { type: "string" },
          symbolId: { type: "string" },
          side: { type: "string", enum: ["long", "short"] },
          quantity: { type: "number" },
          avgPrice: { type: "number" },
          currentPrice: { type: "number" },
          unrealizedPnL: { type: "number" },
          realizedPnL: { type: "number" },
          status: { type: "string", enum: ["open", "closed", "partial"] },
          openedAt: { type: "string", format: "date-time" },
          closedAt: { type: "string", format: "date-time" },
          metadata: { type: "object" },
        },
      },
      RiskAlert: {
        type: "object",
        required: ["id", "type", "limitType", "message", "timestamp"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: ["approached", "breached"] },
          limitType: { type: "string" },
          message: { type: "string" },
          acknowledged: { type: "boolean" },
          acknowledgedBy: { type: "string" },
          acknowledgedAt: { type: "string", format: "date-time" },
          timestamp: { type: "string", format: "date-time" },
          metadata: { type: "object" },
        },
      },
      Saga: {
        type: "object",
        required: ["id", "name", "status", "steps", "currentStepIndex", "context"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          status: { type: "string" },
          steps: { type: "array", items: { type: "object" } },
          currentStepIndex: { type: "integer" },
          context: { type: "object" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          completedAt: { type: "string", format: "date-time" },
          error: { type: "string" },
          metadata: { type: "object" },
        },
      },
    },
  },
};
