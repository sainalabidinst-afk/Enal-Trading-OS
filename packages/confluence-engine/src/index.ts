/**
 * Enal Trading OS — Confluence Engine
 *
 * Combines multiple strategy signals into a unified confluence score.
 *
 * Output:
 * - Confluence Score
 * - Supporting Evidence
 * - Conflict Analysis
 * - Voting
 * - Weighted Confidence
 * - Historical Similarity
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "confluence-engine" });

// ============================================================================
// Types
// ============================================================================

export interface StrategySignal {
  strategyId: string;
  strategyName: string;
  type: "buy" | "sell" | "hold" | "exit";
  confidence: number;
  reason: string;
  evidence: Record<string, unknown>;
  timestamp: Date;
}

export interface ConfluenceInput {
  symbolId: string;
  timeframe: string;
  signals: StrategySignal[];
  marketIntelligence?: unknown;
}

export interface ConfluenceResult {
  symbolId: string;
  timeframe: string;
  score: number;
  direction: "buy" | "sell" | "hold" | "conflict";
  confidence: number;
  supportingStrategies: string[];
  conflictingStrategies: string[];
  evidence: Record<string, unknown>;
  voteBreakdown: Record<string, { vote: string; weight: number }>;
  historicalSimilarity?: number;
  timestamp: Date;
}

// ============================================================================
// Confluence Engine
// ============================================================================

export class ConfluenceEngine {
  private readonly logger = createLogger({ name: "confluence-engine:engine" });
  private readonly eventBus: EventBus;
  private readonly strategyWeights = new Map<string, number>();

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  setStrategyWeight(strategyId: string, weight: number): void {
    this.strategyWeights.set(strategyId, weight);
    this.logger.debug("Strategy weight updated", { strategyId, weight });
  }

  async evaluate(input: ConfluenceInput): Promise<ConfluenceResult> {
    this.logger.info("Evaluating confluence", {
      symbolId: input.symbolId,
      timeframe: input.timeframe,
      signalCount: input.signals.length,
    });

    if (input.signals.length === 0) {
      return {
        symbolId: input.symbolId,
        timeframe: input.timeframe,
        score: 0,
        direction: "hold",
        confidence: 0,
        supportingStrategies: [],
        conflictingStrategies: [],
        evidence: {},
        voteBreakdown: {},
        timestamp: new Date(),
      };
    }

    const voteBreakdown: Record<string, { vote: string; weight: number }> = {};
    let buyWeight = 0;
    let sellWeight = 0;
    let holdWeight = 0;

    for (const signal of input.signals) {
      const weight = this.strategyWeights.get(signal.strategyId) || 1;
      const adjustedConfidence = signal.confidence * weight;

      voteBreakdown[signal.strategyId] = {
        vote: signal.type,
        weight: adjustedConfidence,
      };

      switch (signal.type) {
        case "buy":
          buyWeight += adjustedConfidence;
          break;
        case "sell":
          sellWeight += adjustedConfidence;
          break;
        case "hold":
        case "exit":
          holdWeight += adjustedConfidence;
          break;
      }
    }

    const totalWeight = buyWeight + sellWeight + holdWeight;
    const buyRatio = totalWeight > 0 ? buyWeight / totalWeight : 0;
    const sellRatio = totalWeight > 0 ? sellWeight / totalWeight : 0;

    let direction: ConfluenceResult["direction"] = "hold";
    let score = 0;
    let confidence = 0;

    if (buyRatio > 0.6) {
      direction = "buy";
      score = buyRatio;
      confidence = Math.min(buyRatio, 1);
    } else if (sellRatio > 0.6) {
      direction = "sell";
      score = sellRatio;
      confidence = Math.min(sellRatio, 1);
    } else if (buyRatio > 0.4 && sellRatio > 0.4) {
      direction = "conflict";
      score = 0;
      confidence = 0;
    }

    const supportingStrategies = input.signals
      .filter((s) => s.type === direction)
      .map((s) => s.strategyId);

    const conflictingStrategies = input.signals
      .filter((s) => s.type !== direction && s.type !== "hold")
      .map((s) => s.strategyId);

    const evidence = input.signals.reduce<Record<string, unknown>>((acc, signal) => {
      acc[signal.strategyId] = {
        reason: signal.reason,
        confidence: signal.confidence,
        evidence: signal.evidence,
      };
      return acc;
    }, {});

    const result: ConfluenceResult = {
      symbolId: input.symbolId,
      timeframe: input.timeframe,
      score,
      direction,
      confidence,
      supportingStrategies,
      conflictingStrategies,
      evidence,
      voteBreakdown,
      timestamp: new Date(),
    };

    await this.eventBus.publish(
      "strategy.confluence.evaluated",
      "confluence-engine",
      result,
      { priority: "high" }
    );

    return result;
  }
}
