/**
 * Enal Trading OS — Decision Engine
 *
 * Central decision authority.
 *
 * Pipeline:
 * Market Intelligence → Confluence → Probability → Risk → Portfolio → Decision
 *
 * Output:
 * - BUY / SELL / WAIT / EXIT / NO TRADE
 * - Confidence
 * - Probability
 * - Reason
 * - Evidence
 * - Alternative
 * - Impact
 * - Historical Similarity
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";
import { ConfluenceEngine, ConfluenceResult } from "@enaltrading/confluence-engine";

const logger = createLogger({ name: "decision-engine" });

// ============================================================================
// Decision Types
// ============================================================================

export type DecisionType = "BUY" | "SELL" | "WAIT" | "EXIT" | "NO_TRADE";

export interface DecisionEvidence {
  source: string;
  type: string;
  confidence: number;
  data: Record<string, unknown>;
}

export interface DecisionAlternative {
  type: DecisionType;
  confidence: number;
  reason: string;
}

export interface Decision {
  id: string;
  traceId: string;
  symbolId: string;
  portfolioId?: string;
  type: DecisionType;
  confidence: number;
  probability: number;
  reason: string;
  evidence: DecisionEvidence[];
  alternatives: DecisionAlternative[];
  impact: {
    estimatedPnl: number;
    riskReward: number;
    maxLoss: number;
  };
  historicalSimilarity?: number;
  riskScore: number;
  status: "pending" | "approved" | "rejected" | "executed" | "expired";
  timestamp: Date;
  decidedAt?: Date;
  decidedBy?: string;
  metadata: Record<string, unknown>;
}

export interface DecisionContext {
  symbolId: string;
  portfolioId?: string;
  timeframe: string;
  marketIntelligence?: unknown;
  confluence?: ConfluenceResult;
  riskAssessment?: unknown;
  portfolioState?: unknown;
  traceId: string;
}

// ============================================================================
// Decision Engine
// ============================================================================

export class DecisionEngine {
  private readonly logger = createLogger({ name: "decision-engine:engine" });
  private readonly eventBus: EventBus;
  private readonly confluenceEngine: ConfluenceEngine;
  private readonly pendingDecisions = new Map<string, Decision>();
  private readonly decisionHistory: Decision[] = [];

  constructor(eventBus: EventBus, confluenceEngine: ConfluenceEngine) {
    this.eventBus = eventBus;
    this.confluenceEngine = confluenceEngine;
  }

  async evaluate(context: DecisionContext): Promise<Decision> {
    this.logger.info("Evaluating decision", { symbolId: context.symbolId, traceId: context.traceId });

    const confluence = context.confluence || (await this.confluenceEngine.evaluate({
      symbolId: context.symbolId,
      timeframe: context.timeframe,
      signals: [],
    }));

    const decision = await this.buildDecision(context, confluence);

    this.pendingDecisions.set(decision.id, decision);
    this.decisionHistory.push(decision);

    await this.eventBus.publish(
      "decision.created",
      "decision-engine",
      decision,
      { priority: "critical" }
    );

    return decision;
  }

  private async buildDecision(context: DecisionContext, confluence: ConfluenceResult): Promise<Decision> {
    const id = `decision-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    let type: DecisionType = "NO_TRADE";
    let confidence = 0;
    let probability = 0;

    if (confluence.direction === "buy" && confluence.score > 0.6) {
      type = "BUY";
      confidence = confluence.confidence;
      probability = confluence.score;
    } else if (confluence.direction === "sell" && confluence.score > 0.6) {
      type = "SELL";
      confidence = confluence.confidence;
      probability = confluence.score;
    } else if (confluence.direction === "conflict") {
      type = "WAIT";
      confidence = 0.3;
      probability = 0.3;
    } else {
      type = "NO_TRADE";
      confidence = confluence.confidence * 0.5;
      probability = confluence.score * 0.5;
    }

    const evidence: DecisionEvidence[] = Object.entries(confluence.evidence).map(([strategyId, data]) => ({
      source: strategyId,
      type: "strategy_signal",
      confidence: (data as any).confidence || 0,
      data: data as Record<string, unknown>,
    }));

    const alternatives: DecisionAlternative[] = [
      {
        type: type === "BUY" ? "WAIT" : "BUY",
        confidence: type === "BUY" ? 0.3 : confidence * 0.8,
        reason: type === "BUY" ? "Wait for stronger signal" : "Alternative bullish scenario",
      },
      {
        type: type === "SELL" ? "WAIT" : "SELL",
        confidence: type === "SELL" ? 0.3 : confidence * 0.8,
        reason: type === "SELL" ? "Wait for stronger signal" : "Alternative bearish scenario",
      },
    ];

    const decision: Decision = {
      id,
      traceId: context.traceId,
      symbolId: context.symbolId,
      portfolioId: context.portfolioId,
      type,
      confidence,
      probability,
      reason: this.buildReason(confluence),
      evidence,
      alternatives,
      impact: {
        estimatedPnl: 0,
        riskReward: 0,
        maxLoss: 0,
      },
      historicalSimilarity: 0,
      riskScore: 0,
      status: "pending",
      timestamp: new Date(),
      metadata: {
        confluenceScore: confluence.score,
        supportingStrategies: confluence.supportingStrategies,
        conflictingStrategies: confluence.conflictingStrategies,
      },
    };

    return decision;
  }

  private buildReason(confluence: ConfluenceResult): string {
    const parts: string[] = [];

    if (confluence.direction === "buy") {
      parts.push("Bullish confluence detected");
    } else if (confluence.direction === "sell") {
      parts.push("Bearish confluence detected");
    } else if (confluence.direction === "conflict") {
      parts.push("Conflicting signals detected");
    } else {
      parts.push("No clear signal");
    }

    parts.push(`Score: ${(confluence.score * 100).toFixed(1)}%`);
    parts.push(`Confidence: ${(confluence.confidence * 100).toFixed(1)}%`);
    parts.push(`Supporting strategies: ${confluence.supportingStrategies.join(", ") || "none"}`);

    if (confluence.conflictingStrategies.length > 0) {
      parts.push(`Conflicts: ${confluence.conflictingStrategies.join(", ")}`);
    }

    return parts.join(". ");
  }

  getPendingDecisions(): Decision[] {
    return Array.from(this.pendingDecisions.values());
  }

  getDecisionHistory(): Decision[] {
    return [...this.decisionHistory];
  }

  getDecision(id: string): Decision | undefined {
    return this.pendingDecisions.get(id) || this.decisionHistory.find((d) => d.id === id);
  }
}
