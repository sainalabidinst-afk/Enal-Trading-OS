import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "observability:metrics" });

export interface MetricOptions {
  prefix?: string;
  labels?: Record<string, string>;
}

export class Metrics {
  private counters: Map<string, number> = new Map();
  private gauges: Map<string, number> = new Map();
  private histograms: Map<string, number[]> = new Map();

  constructor(private options: MetricOptions = {}) {}

  increment(name: string, tags?: Record<string, string>): void {
    const key = this.formatKey(name, tags);
    const current = this.counters.get(key) || 0;
    this.counters.set(key, current + 1);
    logger.debug("Metric incremented", { name, value: current + 1, key });
  }

  gauge(name: string, value: number, tags?: Record<string, string>): void {
    const key = this.formatKey(name, tags);
    this.gauges.set(key, value);
    logger.debug("Metric gauge", { name, value, key });
  }

  histogram(name: string, value: number, tags?: Record<string, string>): void {
    const key = this.formatKey(name, tags);
    const values = this.histograms.get(key) || [];
    values.push(value);
    this.histograms.set(key, values);
    logger.debug("Metric histogram", { name, value, count: values.length, key });
  }

  getMetric(name: string, tags?: Record<string, string>): { counter?: number; gauge?: number; histogram?: number[] } {
    const key = this.formatKey(name, tags);
    const result: any = {};
    if (this.counters.has(key)) result.counter = this.counters.get(key);
    if (this.gauges.has(key)) result.gauge = this.gauges.get(key);
    if (this.histograms.has(key)) result.histogram = this.histograms.get(key);
    return result;
  }

  private formatKey(name: string, tags?: Record<string, string>): string {
    const prefix = this.options.prefix ? `${this.options.prefix}.` : "";
    const tagStr = tags ? `.${Object.entries(tags).map(([k, v]) => `${k}=${v}`).join(".")}` : "";
    return `${prefix}${name}${tagStr}`;
  }
}
