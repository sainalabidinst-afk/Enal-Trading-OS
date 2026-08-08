/**
 * Enal Trading OS — Observability
 *
 * Provides:
 * - OpenTelemetry integration
 * - Prometheus metrics
 * - Structured logging
 * - Distributed tracing
 * - Health checks
 * - Alerts
 * - Dashboards
 */

import { createLogger } from "@enaltrading/logger";

// ============================================================================
// Metrics
// ============================================================================

export interface CounterOptions {
  name: string;
  description?: string;
  labels?: Record<string, string>;
}

export interface HistogramOptions {
  name: string;
  description?: string;
  buckets?: number[];
  labels?: Record<string, string>;
}

export class Counter {
  private value = 0;
  private readonly labels: Record<string, string>;

  constructor(private readonly options: CounterOptions) {
    this.labels = options.labels || {};
  }

  inc(amount = 1): void {
    this.value += amount;
  }

  getValue(): number {
    return this.value;
  }

  toPrometheus(): string {
    const labelStr = Object.entries(this.labels)
      .map(([k, v]) => `${k}="${v}"`)
      .join(",");
    const prefix = labelStr ? `{${labelStr}}` : "";
    return `${this.options.name}${prefix} ${this.value}\n`;
  }
}

export class Histogram {
  private readonly values: number[] = [];
  private readonly buckets: number[];
  private readonly labels: Record<string, string>;

  constructor(private readonly options: HistogramOptions) {
    this.buckets = options.buckets || [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
    this.labels = options.labels || {};
  }

  observe(value: number): void {
    this.values.push(value);
  }

  getPercentile(p: number): number {
    if (this.values.length === 0) return 0;
    const sorted = [...this.values].sort((a, b) => a - b);
    const index = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, index)];
  }

  toPrometheus(): string {
    const labelStr = Object.entries(this.labels)
      .map(([k, v]) => `${k}="${v}"`)
      .join(",");
    const prefix = labelStr ? `{${labelStr}}` : "";

    let output = `# HELP ${this.options.name} ${this.options.description || ""}\n`;
    output += `# TYPE ${this.options.name} histogram\n`;

    for (const bucket of this.buckets) {
      const count = this.values.filter((v) => v <= bucket).length;
      output += `${this.options.name}_bucket{le="${bucket}"}${prefix} ${count}\n`;
    }

    output += `${this.options.name}_sum${prefix} ${this.values.reduce((a, b) => a + b, 0)}\n`;
    output += `${this.options.name}_count${prefix} ${this.values.length}\n`;

    return output;
  }
}

export class MetricsRegistry {
  private readonly counters = new Map<string, Counter>();
  private readonly histograms = new Map<string, Histogram>();

  counter(name: string, options?: CounterOptions): Counter {
    if (!this.counters.has(name)) {
      this.counters.set(name, new Counter({ name, ...options }));
    }
    return this.counters.get(name)!;
  }

  histogram(name: string, options?: HistogramOptions): Histogram {
    if (!this.histograms.has(name)) {
      this.histograms.set(name, new Histogram({ name, ...options }));
    }
    return this.histograms.get(name)!;
  }

  toPrometheusFormat(): string {
    let output = "";
    for (const counter of this.counters.values()) {
      output += counter.toPrometheus();
    }
    for (const histogram of this.histograms.values()) {
      output += histogram.toPrometheus();
    }
    return output;
  }
}

export const metrics = new MetricsRegistry();

// ============================================================================
// Tracing
// ============================================================================

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTime: Date;
  endTime?: Date;
  durationMs?: number;
  status: "ok" | "error";
  error?: string;
  attributes: Record<string, unknown>;
}

export class Tracer {
  private readonly logger = createLogger({ name: "observability:tracer" });
  private readonly spans: Span[] = [];
  private readonly activeSpans = new Map<string, Span>();

  startSpan(name: string, attributes: Record<string, unknown> = {}): Span {
    const traceId = attributes.traceId as string || `trace-${Date.now()}`;
    const spanId = `span-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const parentSpanId = attributes.parentSpanId as string | undefined;

    const span: Span = {
      traceId,
      spanId,
      parentSpanId,
      name,
      startTime: new Date(),
      status: "ok",
      attributes,
    };

    this.activeSpans.set(spanId, span);
    this.logger.debug("Span started", { spanId, name, traceId });
    return span;
  }

  endSpan(span: Span, error?: Error): void {
    span.endTime = new Date();
    span.durationMs = span.endTime.getTime() - span.startTime.getTime();
    span.status = error ? "error" : "ok";
    span.error = error?.message;

    this.spans.push(span);
    this.activeSpans.delete(span.spanId);

    this.logger.debug("Span ended", {
      spanId: span.spanId,
      name: span.name,
      durationMs: span.durationMs,
      status: span.status,
    });
  }

  getSpans(traceId?: string): Span[] {
    if (traceId) {
      return this.spans.filter((s) => s.traceId === traceId);
    }
    return [...this.spans];
  }
}

export const tracer = new Tracer();

// ============================================================================
// Health Checks
// ============================================================================

export interface HealthCheck {
  name: string;
  check: () => Promise<{ status: string; error?: string }> | { status: string; error?: string };
}

export class HealthCheckRegistry {
  private readonly checks = new Map<string, HealthCheck>();

  register(check: HealthCheck): void {
    this.checks.set(check.name, check);
  }

  async runAll(): Promise<Record<string, { status: string; error?: string }>> {
    const results: Record<string, { status: string; error?: string }> = {};

    for (const [name, check] of this.checks) {
      try {
        const result = await Promise.resolve(check.check());
        results[name] = result;
      } catch (error: any) {
        results[name] = { status: "error", error: error.message };
      }
    }

    return results;
  }
}

export const healthChecks = new HealthCheckRegistry();

// ============================================================================
// Alerts
// ============================================================================

export interface Alert {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  name: string;
  description: string;
  triggerValue: number;
  currentValue: number;
  triggeredAt: Date;
  acknowledged: boolean;
}

export class AlertManager {
  private readonly alerts: Alert[] = [];
  private readonly logger = createLogger({ name: "observability:alerts" });

  trigger(alert: Omit<Alert, "id" | "triggeredAt" | "acknowledged">): Alert {
    const newAlert: Alert = {
      ...alert,
      id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      triggeredAt: new Date(),
      acknowledged: false,
    };

    this.alerts.push(newAlert);
    this.logger.error("Alert triggered", newAlert);
    return newAlert;
  }

  acknowledge(alertId: string): void {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.logger.info("Alert acknowledged", { alertId });
    }
  }

  getActive(): Alert[] {
    return this.alerts.filter((a) => !a.acknowledged);
  }

  getAll(): Alert[] {
    return [...this.alerts];
  }
}

export const alertManager = new AlertManager();
