import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "testing:chaos" });

export interface ChaosTestOptions {
  name: string;
  scenario: () => Promise<void>;
  fault: () => void;
  recover: () => Promise<void>;
  timeoutMs?: number;
}

export class ChaosTester {
  private tests: ChaosTestOptions[] = [];

  register(options: ChaosTestOptions): void {
    this.tests.push({ ...options, timeoutMs: options.timeoutMs || 30000 });
    logger.debug("Chaos test registered", { name: options.name, timeoutMs: options.timeoutMs || 30000 });
  }

  async runAll(): Promise<{ passed: number; failed: number; results: Array<{ name: string; passed: boolean; error?: string }> }> {
    const results: Array<{ name: string; passed: boolean; error?: string }> = [];
    for (const test of this.tests) {
      try {
        test.fault();
        await Promise.race([
          test.scenario(),
          new Promise((_resolve: (value: unknown) => void, _reject: (reason?: any) => void) => setTimeout(() => _reject(new Error("Chaos test timeout")), test.timeoutMs)),
        ]);
        await test.recover();
        results.push({ name: test.name, passed: true });
        logger.info("Chaos test passed", { name: test.name });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        results.push({ name: test.name, passed: false, error: message });
        logger.error("Chaos test failed", { name: test.name, error: message });
        try {
          await test.recover();
        } catch {
          logger.error("Chaos recovery failed", { name: test.name });
        }
      }
    }
    return { passed: results.filter((r) => r.passed).length, failed: results.filter((r) => !r.passed).length, results };
  }
}
