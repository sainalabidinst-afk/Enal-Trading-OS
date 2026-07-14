import { ContractTester } from "./contract";
import { PropertyTester } from "./property";

export interface EngineContractTest {
  name: string;
  input?: unknown;
  expected?: unknown;
  test?: () => Promise<void>;
}

export interface EngineContractOptions {
  name: string;
  create: () => unknown;
  tests: EngineContractTest[];
}

export function createEngineContract(options: EngineContractOptions): void {
  const tester = new ContractTester();
  for (const test of options.tests) {
    tester.register({
      name: test.name,
      test: async () => {
        const instance = options.create();
        if (test.test) {
          await test.test();
        }
      },
    });
  }
}

export interface PropertyTestOptions<T> {
  name: string;
  generator: () => T;
  invariant: (value: T) => boolean | Promise<boolean>;
  iterations?: number;
}

export function createPropertyTest<T>(options: PropertyTestOptions<T>): void {
  const tester = new PropertyTester();
  tester.register({
    name: options.name,
    generateInput: options.generator as () => unknown,
    property: options.invariant as (input: unknown) => boolean | Promise<boolean>,
    iterations: options.iterations || 100,
  });
}

export interface BenchmarkOptions {
  name: string;
  iterations: number;
  baseline: number;
  threshold: number;
  run: () => Promise<void>;
}

export async function createBenchmark(options: BenchmarkOptions): Promise<void> {
  const start = performance.now();
  for (let i = 0; i < options.iterations; i++) {
    await options.run();
  }
  const duration = performance.now() - start;
  const avg = duration / options.iterations;
  const maxAllowed = options.baseline * (1 + options.threshold);
  if (avg > maxAllowed) {
    throw new Error(`Benchmark ${options.name} exceeded baseline: ${avg.toFixed(2)}ms > ${maxAllowed.toFixed(2)}ms`);
  }
}
