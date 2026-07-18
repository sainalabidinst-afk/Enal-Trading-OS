/**
 * Enal Trading OS — OpenAPI Contract
 *
 * Defines all REST API endpoints for the platform.
 */

export const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "Enal Trading OS API",
    version: "1.0.0",
    description: "Enterprise AI Operating System for Financial Intelligence",
    contact: {
      name: "Enal Trading OS Team",
    },
    license: {
      name: "Proprietary",
    },
  },
  servers: [
    {
      url: "http://localhost:3001",
      description: "API Gateway",
    },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Health check",
        operationId: "getHealth",
        responses: {
          "200": {
            description: "Service is healthy",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "healthy" },
                    service: { type: "string", example: "api-gateway" },
                    version: { type: "string", example: "1.0.0" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/ready": {
      get: {
        tags: ["System"],
        summary: "Readiness check",
        operationId: "getReady",
        responses: {
          "200": {
            description: "Service is ready",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "ready" },
                    checks: { type: "object" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
          "503": {
            description: "Service not ready",
          },
        },
      },
    },
    "/live": {
      get: {
        tags: ["System"],
        summary: "Liveness check",
        operationId: "getLive",
        responses: {
          "200": {
            description: "Service is alive",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "alive" },
                    service: { type: "string" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/market/symbols": {
      get: {
        tags: ["Market Engine"],
        summary: "List symbols",
        operationId: "listSymbols",
        parameters: [
          {
            name: "exchange",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "assetClass",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "pageSize",
            in: "query",
            schema: { type: "integer", default: 20 },
          },
        ],
        responses: {
          "200": {
            description: "Symbols retrieved",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/PaginatedSymbols",
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Market Engine"],
        summary: "Create symbol",
        operationId: "createSymbol",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateSymbolInput",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Symbol created",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Symbol",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/market/symbols/{symbolId}": {
      get: {
        tags: ["Market Engine"],
        summary: "Get symbol",
        operationId: "getSymbol",
        parameters: [
          {
            name: "symbolId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Symbol retrieved",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Symbol",
                },
              },
            },
          },
          "404": {
            description: "Symbol not found",
          },
        },
      },
    },
    "/api/v1/engines/market/symbols/{symbolId}/ohlc": {
      get: {
        tags: ["Market Engine"],
        summary: "Get OHLC data",
        operationId: "getOHLC",
        parameters: [
          {
            name: "symbolId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "timeframe",
            in: "query",
            schema: { type: "string", default: "1h" },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 100 },
          },
        ],
        responses: {
          "200": {
            description: "OHLC data retrieved",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/OHLC",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/risk/validate-order": {
      post: {
        tags: ["Risk Engine"],
        summary: "Validate order against risk limits",
        operationId: "validateOrder",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/OrderValidationRequest",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Order validation result",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/OrderValidationResult",
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/portfolio/positions": {
      get: {
        tags: ["Portfolio Engine"],
        summary: "List positions",
        operationId: "listPositions",
        parameters: [
          {
            name: "portfolioId",
            in: "query",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Positions retrieved",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Position",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/execution/orders": {
      post: {
        tags: ["Execution Engine"],
        summary: "Place order",
        operationId: "placeOrder",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateOrderRequest",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Order placed",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Order",
                },
              },
            },
          },
        },
      },
      get: {
        tags: ["Execution Engine"],
        summary: "List orders",
        operationId: "listOrders",
        responses: {
          "200": {
            description: "Orders retrieved",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Order",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/engines/ai/analyze": {
      post: {
        tags: ["AI Engine"],
        summary: "Analyze market with AI",
        operationId: "aiAnalyze",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/AIAnalysisRequest",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "AI analysis complete",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AIAnalysis",
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Symbol: {
        type: "object",
        required: ["id", "ticker", "name", "exchange", "assetClass", "currency"],
        properties: {
          id: { type: "string" },
          ticker: { type: "string" },
          name: { type: "string" },
          exchange: { type: "string" },
          assetClass: { type: "string", enum: ["equity", "etf", "future", "option", "crypto", "forex"] },
          currency: { type: "string" },
          lotSize: { type: "number", default: 1 },
          tickSize: { type: "number", default: 0.01 },
          isActive: { type: "boolean", default: true },
          metadata: { type: "object" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateSymbolInput: {
        type: "object",
        required: ["ticker", "name", "exchange", "assetClass", "currency"],
        properties: {
          ticker: { type: "string" },
          name: { type: "string" },
          exchange: { type: "string" },
          assetClass: { type: "string" },
          currency: { type: "string" },
          lotSize: { type: "number" },
          tickSize: { type: "number" },
          metadata: { type: "object" },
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
      PaginatedSymbols: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Symbol" } },
          total: { type: "integer" },
          page: { type: "integer" },
          pageSize: { type: "integer" },
          totalPages: { type: "integer" },
        },
      },
      OrderValidationRequest: {
        type: "object",
        required: ["symbolId", "side", "quantity", "estimatedPrice"],
        properties: {
          portfolioId: { type: "string" },
          symbolId: { type: "string" },
          side: { type: "string", enum: ["buy", "sell"] },
          quantity: { type: "number" },
          estimatedPrice: { type: "number" },
        },
      },
      OrderValidationResult: {
        type: "object",
        properties: {
          approved: { type: "boolean" },
          warnings: { type: "array", items: { type: "string" } },
          newExposure: { type: "number" },
          riskScore: { type: "number" },
          reason: { type: "string" },
          limit: {
            type: "object",
            properties: {
              type: { type: "string" },
              current: { type: "number" },
              maxAllowed: { type: "number" },
              requested: { type: "number" },
            },
          },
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
      CreateOrderRequest: {
        type: "object",
        required: ["portfolioId", "symbolId", "side", "quantity", "orderType"],
        properties: {
          portfolioId: { type: "string" },
          symbolId: { type: "string" },
          side: { type: "string", enum: ["buy", "sell"] },
          quantity: { type: "number" },
          orderType: { type: "string", enum: ["market", "limit", "stop", "stop_limit", "trailing_stop"] },
          price: { type: "number" },
          stopPrice: { type: "number" },
          timeInForce: { type: "string", enum: ["day", "gtc", "ioc", "fok"] },
          metadata: { type: "object" },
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
      AIAnalysisRequest: {
        type: "object",
        required: ["symbolId"],
        properties: {
          symbolId: { type: "string" },
          timeframe: { type: "string", default: "1h" },
        },
      },
      AIAnalysis: {
        type: "object",
        properties: {
          traceId: { type: "string" },
          symbolId: { type: "string" },
          timeframe: { type: "string" },
          signals: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: { type: "string" },
                strength: { type: "number" },
                source: { type: "string" },
              },
            },
          },
          summary: { type: "string" },
          generatedAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
  tags: [
    { name: "System", description: "System health and status" },
    { name: "Market Engine", description: "Market data and symbols" },
    { name: "Risk Engine", description: "Risk validation and limits" },
    { name: "Portfolio Engine", description: "Portfolio and positions" },
    { name: "Execution Engine", description: "Order execution" },
    { name: "AI Engine", description: "AI analysis and decisions" },
  ],
};
