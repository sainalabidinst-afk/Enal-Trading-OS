import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "testing:mutation" });

export interface MutationTestOptions {
  name: string;
  original: () => unknown;
  mutated: () => unknown;
  assertEqual: (a: unknown, b: unknown) => boolean;
}

export class MutationTester {
  private tests: MutationTestOptions[] = [];

  register(options: MutationTestOptions): void {
    this.tests.push(options);
    logger.debug("Mutation test registered", { name: options.name });
  }

  async runAll(): Promise<{ passed: number; failed: number; results: Array<{ name: string; passed: boolean; error?: string }> }> {
    const results: Array<{ name: string; passed: boolean; error?: string }> = [];
    for (const test of this.tests) {
      try {
        const originalResult = test.original();
        const mutatedResult = test.mutated();
        const equal = test.assertEqual(originalResult, mutatedResult);
        if (equal) {
          results.push({ name: test.name, passed: true });
          logger.info("Mutation test passed", { name: test.name });
        } else {
          results.push({ name: test.name, passed: false, error: "Original and mutated results differ" });
          logger.error("Mutation test failed", { name: test.name, originalResult, mutatedResult });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        results.push({ name: test.name, passed: false, error: message });
        logger.error("Mutation test error", { name: test.name, error: message });
      }
    }
    return { passed: results.filter((r) => r.passed).length, failed: results.filter((r) => !r.passed).length, results };
  }
}
