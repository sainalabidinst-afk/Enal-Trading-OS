import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "testing:contract" });

export interface ContractTestOptions {
  name: string;
  test: () => Promise<void>;
}

export class ContractTester {
  private tests: ContractTestOptions[] = [];

  register(options: ContractTestOptions): void {
    this.tests.push(options);
    logger.debug("Contract test registered", { name: options.name });
  }

  async runAll(): Promise<{ passed: number; failed: number; results: Array<{ name: string; passed: boolean; error?: string }> }> {
    const results: Array<{ name: string; passed: boolean; error?: string }> = [];
    for (const test of this.tests) {
      try {
        await test.test();
        results.push({ name: test.name, passed: true });
        logger.info("Contract test passed", { name: test.name });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        results.push({ name: test.name, passed: false, error: message });
        logger.error("Contract test failed", { name: test.name, error: message });
      }
    }
    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    return { passed, failed, results };
  }
}
