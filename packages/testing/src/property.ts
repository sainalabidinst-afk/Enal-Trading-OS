import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "testing:property" });

export interface PropertyTestOptions {
  name: string;
  property: (input: unknown) => boolean | Promise<boolean>;
  generateInput: () => unknown;
  iterations?: number;
}

export class PropertyTester {
  private tests: PropertyTestOptions[] = [];

  register(options: PropertyTestOptions): void {
    this.tests.push({ ...options, iterations: options.iterations || 100 });
    logger.debug("Property test registered", { name: options.name, iterations: options.iterations || 100 });
  }

  async runAll(): Promise<{ passed: number; failed: number; results: Array<{ name: string; passed: boolean; iterations: number; counterExample?: unknown }> }> {
    const results: Array<{ name: string; passed: boolean; iterations: number; counterExample?: unknown }> = [];
    for (const test of this.tests) {
      let passed = 0;
      let failed = 0;
      let counterExample: unknown;
      for (let i = 0; i < test.iterations!; i++) {
        const input = test.generateInput();
        try {
          const result = await test.property(input);
          if (result) passed++;
          else {
            failed++;
            counterExample = input;
          }
        } catch {
          failed++;
          counterExample = input;
        }
      }
      const success = failed === 0;
      results.push({ name: test.name, passed: success, iterations: test.iterations!, counterExample });
      if (success) {
        logger.info("Property test passed", { name: test.name, iterations: test.iterations });
      } else {
        logger.error("Property test failed", { name: test.name, failed, counterExample });
      }
    }
    return { passed: results.filter((r) => r.passed).length, failed: results.filter((r) => !r.passed).length, results };
  }
}
