export interface Metric {
  name: string;
  value: number;
  type: "counter" | "gauge" | "histogram";
  labels?: Record<string, string>;
  timestamp?: Date;
}

export class MetricsCollector {
  private metrics: Metric[] = [];
  private counters: Map<string, number> = new Map();
  private gauges: Map<string, number> = new Map();
  private histograms: Map<string, number[]> = new Map();

  counter(name: string, value?: number, labels?: Record<string, string>): void {
    const key = this.buildKey(name, labels);
    const current = this.counters.get(key) || 0;
    const newValue = value !== undefined ? current + value : current + 1;
    this.counters.set(key, newValue);
    this.record({ name, value: newValue, type: "counter", labels, timestamp: new Date() });
  }

  gauge(name: string, value: number, labels?: Record<string, string>): void {
    const key = this.buildKey(name, labels);
    this.gauges.set(key, value);
    this.record({ name, value, type: "gauge", labels, timestamp: new Date() });
  }

  histogram(name: string, value: number, labels?: Record<string, string>): void {
    const key = this.buildKey(name, labels);
    const values = this.histograms.get(key) || [];
    values.push(value);
    this.histograms.set(key, values);
    this.record({ name, value, type: "histogram", labels, timestamp: new Date() });
  }

  getCounter(name: string, labels?: Record<string, string>): number {
    const key = this.buildKey(name, labels);
    return this.counters.get(key) || 0;
  }

  getGauge(name: string, labels?: Record<string, string>): number {
    const key = this.buildKey(name, labels);
    return this.gauges.get(key) || 0;
  }

  getHistogramStats(name: string, labels?: Record<string, string>): { count: number; sum: number; avg: number; min: number; max: number } {
    const key = this.buildKey(name, labels);
    const values = this.histograms.get(key) || [];
    if (values.length === 0) return { count: 0, sum: 0, avg: 0, min: 0, max: 0 };
    const sum = values.reduce((a, b) => a + b, 0);
    return {
      count: values.length,
      sum,
      avg: sum / values.length,
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }

  toPrometheusFormat(): string {
    const lines: string[] = [];

    for (const [key, value] of this.counters) {
      const [name, labels] = this.parseKey(key);
      const labelStr = labels ? `{${Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",")}}` : "";
      lines.push(`# TYPE ${name} counter`);
      lines.push(`${name}${labelStr} ${value}`);
    }

    for (const [key, value] of this.gauges) {
      const [name, labels] = this.parseKey(key);
      const labelStr = labels ? `{${Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",")}}` : "";
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name}${labelStr} ${value}`);
    }

    for (const [key, values] of this.histograms) {
      const [name, labels] = this.parseKey(key);
      const labelStr = labels ? `{${Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",")}}` : "";
      const sum = values.reduce((a, b) => a + b, 0);
      const count = values.length;
      lines.push(`# TYPE ${name} histogram`);
      lines.push(`${name}_sum${labelStr} ${sum}`);
      lines.push(`${name}_count${labelStr} ${count}`);
    }

    return lines.join("\n");
  }

  private record(metric: Metric): void {
    this.metrics.push(metric);
  }

  private buildKey(name: string, labels?: Record<string, string>): string {
    if (!labels || Object.keys(labels).length === 0) return name;
    const labelStr = Object.entries(labels).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join(",");
    return `${name}{${labelStr}}`;
  }

  private parseKey(key: string): [string, Record<string, string> | undefined] {
    const match = key.match(/^([^{]+)(?:\{(.*)\})?$/);
    if (!match) return [key, undefined];
    const name = match[1];
    const labelsStr = match[2];
    if (!labelsStr) return [name, undefined];
    const labels: Record<string, string> = {};
    for (const pair of labelsStr.split(",")) {
      const [key, value] = pair.split("=");
      if (key && value) labels[key] = value.replace(/"/g, "");
    }
    return [name, labels];
  }
}

export const metrics = new MetricsCollector();
