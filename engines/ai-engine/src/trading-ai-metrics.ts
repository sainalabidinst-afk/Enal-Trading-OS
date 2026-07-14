export interface TradingAIKPI {
  name: string;
  value: number;
  target: number;
  unit: string;
  status: "green" | "yellow" | "red";
  lastUpdated: Date;
}

export interface KPIReport {
  generatedAt: Date;
  overall: {
    score: number;
    status: "green" | "yellow" | "red";
  };
  metrics: TradingAIKPI[];
}

export class TradingAIMetrics {
  private metrics: Map<string, TradingAIKPI> = new Map();
  private history: Map<string, number[]> = new Map();

  constructor() {
    this.initializeMetrics();
  }

  recordRecommendation(consistent: boolean): void {
    this.recordMetric("recommendation_consistency", consistent ? 1 : 0);
  }

  recordExplainability(explainable: boolean): void {
    this.recordMetric("explainability_coverage", explainable ? 1 : 0);
  }

  recordRiskCompliance(compliant: boolean): void {
    this.recordMetric("risk_compliance", compliant ? 1 : 0);
  }

  recordHumanOverride(overridden: boolean): void {
    this.recordMetric("human_override_support", overridden ? 1 : 0);
  }

  recordHallucinationGuard(passed: boolean): void {
    this.recordMetric("hallucination_guard", passed ? 1 : 0);
  }

  getReport(): KPIReport {
    const metrics = Array.from(this.metrics.values());
    const greenCount = metrics.filter((m) => m.status === "green").length;
    const overallScore = metrics.length > 0 ? greenCount / metrics.length : 0;
    const overallStatus: "green" | "yellow" | "red" = overallScore >= 0.9 ? "green" : overallScore >= 0.7 ? "yellow" : "red";

    return {
      generatedAt: new Date(),
      overall: { score: overallScore, status: overallStatus },
      metrics,
    };
  }

  private recordMetric(name: string, value: number): void {
    const history = this.history.get(name) || [];
    history.push(value);
    if (history.length > 100) history.shift();
    this.history.set(name, history);

    const avg = history.reduce((a, b) => a + b, 0) / history.length;
    const target = 0.99;
    const status: "green" | "yellow" | "red" = avg >= target ? "green" : avg >= 0.7 ? "yellow" : "red";

    this.metrics.set(name, {
      name,
      value: avg,
      target,
      unit: "ratio",
      status,
      lastUpdated: new Date(),
    });
  }

  private initializeMetrics(): void {
    const defaults: Omit<TradingAIKPI, "lastUpdated">[] = [
      { name: "recommendation_consistency", value: 1, target: 0.99, unit: "ratio", status: "green" },
      { name: "explainability_coverage", value: 1, target: 1, unit: "ratio", status: "green" },
      { name: "risk_compliance", value: 1, target: 1, unit: "ratio", status: "green" },
      { name: "human_override_support", value: 1, target: 1, unit: "ratio", status: "green" },
      { name: "hallucination_guard", value: 1, target: 1, unit: "ratio", status: "green" },
    ];

    for (const metric of defaults) {
      this.metrics.set(metric.name, { ...metric, lastUpdated: new Date() });
    }
  }
}
