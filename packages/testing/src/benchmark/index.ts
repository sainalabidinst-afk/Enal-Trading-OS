import { describe, it, expect } from "vitest";

export interface BenchmarkConfig {
  name: string;
  baseline: number;
  fn: () => Promise<void>;
  threshold: number;
  iterations?: number;
}

export interface BenchmarkResult {
  name: string;
  duration: number;
  baseline: number;
  threshold: number;
  regression: number;
  passed: boolean;
}

export function createBenchmark(config: BenchmarkConfig) {
  describe(`${config.name} — Benchmark`, () => {
    it(`should not exceed baseline + threshold`, async () => {
      const result = await runBenchmark(config);
      expect(result.passed).toBe(true);
      if (!result.passed) {
        console.warn(
          `Benchmark regression: ${config.name} took ${result.duration}ms, ` +
          `baseline is ${result.baseline}ms, allowed regression is ${config.threshold}%`
        );
      }
    });
  });
}

export async function runBenchmark(config: BenchmarkConfig): Promise<BenchmarkResult> {
  const iterations = config.iterations || 10;
  const durations: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    await config.fn();
    durations.push(performance.now() - start);
  }

  const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
  const allowedDuration = config.baseline * (1 + config.threshold / 100);
  const regression = ((avgDuration - config.baseline) / config.baseline) * 100;

  return {
    name: config.name,
    duration: avgDuration,
    baseline: config.baseline,
    threshold: config.threshold,
    regression,
    passed: avgDuration <= allowedDuration,
  };
}

export function assertBenchmark(result: BenchmarkResult): void {
  if (!result.passed) {
    throw new Error(
      `Benchmark regression detected: ${result.name} regressed by ${result.regression.toFixed(2)}% ` +
      `(${result.duration.toFixed(2)}ms vs baseline ${result.baseline}ms)`
    );
  }
}
