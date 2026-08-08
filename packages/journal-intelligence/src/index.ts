/**
 * Enal Trading OS — Journal Intelligence
 *
 * Trade journal with:
 * - Trade Narrative
 * - Decision Evidence
 * - Market Snapshot
 * - Reflection
 * - Lessons Learned
 * - AI Feedback
 * - Historical Comparison
 */

import { createLogger } from "@enaltrading/logger";
import { EventBus } from "@enaltrading/event-infrastructure";

const logger = createLogger({ name: "journal-intelligence" });

// ============================================================================
// Journal Types
// ============================================================================

export type TradeOutcome = "win" | "loss" | "breakeven" | "partial";

export interface TradeJournalEntry {
  id: string;
  traceId: string;
  decisionId: string;
  symbolId: string;
  portfolioId: string;
  side: "buy" | "sell";
  quantity: number;
  entryPrice: number;
  exitPrice?: number;
  entryTime: Date;
  exitTime?: Date;
  outcome?: TradeOutcome;
  pnl?: number;
  pnlPercent?: number;
  fees: number;
  narrative: string;
  marketCondition: string;
  emotion?: string;
  lessons: string[];
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReflectionInput {
  decisionId: string;
  outcome: "success" | "failure" | "partial";
  pnlImpact?: number;
}

export interface ReflectionResult {
  decisionId: string;
  lessons: string[];
  improvements: string[];
  sentiment: "positive" | "negative" | "neutral";
  confidence: number;
}

export interface HistoricalComparison {
  currentDecision: unknown;
  similarDecisions: unknown[];
  averageOutcome: number;
  successRate: number;
  recommendation: string;
}

// ============================================================================
// Journal Engine
// ============================================================================

export class JournalEngine {
  private readonly logger = createLogger({ name: "journal-intelligence:engine" });
  private readonly eventBus: EventBus;
  private readonly entries = new Map<string, TradeJournalEntry>();
  private readonly reflections = new Map<string, ReflectionResult>();

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  async recordTrade(entry: Omit<TradeJournalEntry, "id" | "createdAt" | "updatedAt">): Promise<TradeJournalEntry> {
    const journalEntry: TradeJournalEntry = {
      ...entry,
      id: `journal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.entries.set(journalEntry.id, journalEntry);

    await this.eventBus.publish(
      "journal.trade.recorded",
      "journal-intelligence",
      journalEntry,
      { priority: "normal" }
    );

    this.logger.info("Trade recorded in journal", { entryId: journalEntry.id, symbolId: journalEntry.symbolId });
    return journalEntry;
  }

  async reflect(input: ReflectionInput): Promise<ReflectionResult> {
    const lessons: string[] = [];
    const improvements: string[] = [];

    if (input.outcome === "failure") {
      lessons.push("Review risk parameters before approval");
      lessons.push("Consider market regime change");
      improvements.push("Add additional confirmation signals");
      improvements.push("Reduce position size for high-risk setups");
    } else if (input.outcome === "success") {
      lessons.push("Decision quality validated by outcome");
      lessons.push("Strategy performed as expected");
      improvements.push("Capture pattern for future reference");
    } else {
      lessons.push("Partial outcome - review exit strategy");
      improvements.push("Optimize take-profit levels");
    }

    const result: ReflectionResult = {
      decisionId: input.decisionId,
      lessons,
      improvements,
      sentiment: input.outcome === "success" ? "positive" : input.outcome === "failure" ? "negative" : "neutral",
      confidence: 0.7,
    };

    this.reflections.set(input.decisionId, result);

    await this.eventBus.publish(
      "journal.reflection.completed",
      "journal-intelligence",
      result,
      { priority: "normal" }
    );

    return result;
  }

  async compareHistorical(decisionId: string): Promise<HistoricalComparison> {
    const current = this.entries.get(decisionId);
    if (!current) {
      throw new Error(`Decision not found: ${decisionId}`);
    }

    const similar = Array.from(this.entries.values()).filter((e) => e.symbolId === current.symbolId && e.id !== decisionId).slice(0, 10);

    const outcomes = similar
      .filter((e) => e.outcome)
      .map((e) => (e.outcome === "win" ? 1 : e.outcome === "loss" ? 0 : 0.5));

    const successRate = outcomes.length > 0 ? outcomes.reduce((a, b) => a + b, 0) / outcomes.length : 0;
    const averageOutcome = outcomes.length > 0 ? outcomes.reduce((a, b) => a + b, 0) / outcomes.length : 0;

    return {
      currentDecision: current,
      similarDecisions: similar,
      averageOutcome,
      successRate,
      recommendation: successRate > 0.6 ? "Proceed with confidence" : "Exercise caution",
    };
  }

  getEntry(id: string): TradeJournalEntry | undefined {
    return this.entries.get(id);
  }

  getEntriesBySymbol(symbolId: string): TradeJournalEntry[] {
    return Array.from(this.entries.values()).filter((e) => e.symbolId === symbolId);
  }

  getReflection(decisionId: string): ReflectionResult | undefined {
    return this.reflections.get(decisionId);
  }
}
