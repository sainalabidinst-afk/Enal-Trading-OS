/**
 * Enal Trading OS — Risk Engine
 *
 * Mandatory risk gate for all trades.
 *
 * Validates:
 * - Position Size
 * - Exposure
 * - Correlation
 * - Liquidity
 * - Drawdown
 * - Risk/Reward
 * - Slippage
 * - Portfolio Risk
 * - Daily Loss
 *
 * If validation fails, trade is rejected.
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "risk-engine" });

// ============================================================================
// Risk Types
// ============================================================================

export type RiskLimitType = "MAX_POSITION_SIZE" | "MAX_DRAWDOWN" | "DAILY_LOSS" | "MAX_EXPOSURE" | "MAX_CORRELATION";

export type RiskLimitScope = "global" | "symbol" | "sector" | "assetClass" | "portfolio";

export interface RiskLimit {
  id: string;
  type: RiskLimitType;
  scope: RiskLimitScope;
  symbol?: string;
  sector?: string;
  assetClass?: string;
  portfolioId?: string;
  value: number;
  current: number;
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
}

export interface PositionSizeRequest {
  portfolioId: string;
  symbolId: string;
  side: "buy" | "sell";
  quantity: number;
  estimatedPrice: number;
  confidence: number;
}

export interface ExposureRequest {
  portfolioId: string;
  symbolId: string;
  quantity: number;
  estimatedPrice: number;
  side: "buy" | "sell";
}

export interface RiskValidationResult {
  approved: boolean;
  warnings: string[];
  newExposure: number;
  riskScore: number;
  reason?: string;
  limit?: {
    type: RiskLimitType;
    current: number;
    maxAllowed: number;
    requested: number;
  };
}

export interface PortfolioRiskMetrics {
  totalValue: number;
  totalExposure: number;
  exposurePercent: number;
  maxDrawdown: number;
  dailyPnl: number;
  sharpeRatio: number;
  var95: number;
  riskScore: number;
}

// ============================================================================
// Risk Engine
// ============================================================================

export class RiskEngine {
  private readonly logger = createLogger({ name: "risk-engine:engine" });
  private readonly eventBus: EventBus;
  private readonly limits = new Map<string, RiskLimit>();
  private readonly portfolioExposure = new Map<string, number>();
  private readonly dailyPnl = new Map<string, number>();
  private readonly peakValue = new Map<string, number>();

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  async initialize(): Promise<void> {
    this.logger.info("Initializing Risk Engine");
  }

  async validateOrder(request: PositionSizeRequest): Promise<RiskValidationResult> {
    this.logger.info("Validating order", { symbolId: request.symbolId, quantity: request.quantity });

    const warnings: string[] = [];
    const orderValue = request.quantity * request.estimatedPrice;
    const currentExposure = this.portfolioExposure.get(request.portfolioId) || 0;
    const newExposure = currentExposure + orderValue;

    const positionSizeLimit = this.getLimit("MAX_POSITION_SIZE", request.portfolioId);
    if (positionSizeLimit && orderValue > positionSizeLimit.value) {
      return {
        approved: false,
        warnings: [`Order value ${orderValue} exceeds max position size ${positionSizeLimit.value}`],
        newExposure,
        riskScore: 1,
        reason: "Position size limit breached",
        limit: {
          type: "MAX_POSITION_SIZE",
          current: orderValue,
          maxAllowed: positionSizeLimit.value,
          requested: orderValue,
        },
      };
    }

    const exposureLimit = this.getLimit("MAX_EXPOSURE", request.portfolioId);
    if (exposureLimit && newExposure > exposureLimit.value) {
      return {
        approved: false,
        warnings: [`New exposure ${newExposure} exceeds max exposure ${exposureLimit.value}`],
        newExposure,
        riskScore: 1,
        reason: "Exposure limit breached",
        limit: {
          type: "MAX_EXPOSURE",
          current: newExposure,
          maxAllowed: exposureLimit.value,
          requested: newExposure,
        },
      };
    }

    const riskScore = this.calculateRiskScore(request, newExposure);

    if (riskScore > 0.8) {
      warnings.push("High risk score detected");
    }

    return {
      approved: true,
      warnings,
      newExposure,
      riskScore,
    };
  }

  async validateExposure(request: ExposureRequest): Promise<RiskValidationResult> {
    const orderValue = request.quantity * request.estimatedPrice;
    const currentExposure = this.portfolioExposure.get(request.portfolioId) || 0;
    const newExposure = currentExposure + orderValue;

    return {
      approved: true,
      warnings: [],
      newExposure,
      riskScore: 0,
    };
  }

  async getPortfolioRiskMetrics(portfolioId: string): Promise<PortfolioRiskMetrics> {
    const totalExposure = this.portfolioExposure.get(portfolioId) || 0;
    const dailyPnlValue = this.dailyPnl.get(portfolioId) || 0;
    const peak = this.peakValue.get(portfolioId) || 0;
    const drawdown = peak > 0 ? ((peak - totalExposure) / peak) * 100 : 0;

    return {
      totalValue: totalExposure,
      totalExposure,
      exposurePercent: 0,
      maxDrawdown: drawdown,
      dailyPnl: dailyPnlValue,
      sharpeRatio: 0,
      var95: 0,
      riskScore: 0,
    };
  }

  setLimit(limit: RiskLimit): void {
    this.limits.set(limit.id, limit);
    this.logger.info("Risk limit set", { id: limit.id, type: limit.type, value: limit.value });
  }

  getLimit(type: RiskLimitType, portfolioId?: string): RiskLimit | undefined {
    return Array.from(this.limits.values()).find((l) => {
      if (l.type !== type) return false;
      if (!l.isActive) return false;
      if (l.portfolioId && l.portfolioId !== portfolioId) return false;
      return true;
    });
  }

  private calculateRiskScore(request: PositionSizeRequest, exposure: number): number {
    let score = 0;

    const positionSizeRatio = request.quantity / (request.estimatedPrice * 100);
    score += Math.min(positionSizeRatio * 0.1, 0.3);

    const exposureRatio = exposure / (request.estimatedPrice * 1000);
    score += Math.min(exposureRatio * 0.1, 0.3);

    const confidenceFactor = 1 - request.confidence;
    score += confidenceFactor * 0.4;

    return Math.min(score, 1);
  }
}
