import { describe, it, expect, beforeEach } from "vitest";
import { z } from "zod";

export interface ContractTest<T> {
  name: string;
  input: T;
  expected: Partial<T> | ((result: T) => boolean | void);
}

export interface EngineContract<T> {
  name: string;
  create: () => T;
  tests: ContractTest<T>[];
}

export function createEngineContract<T>(contract: EngineContract<T>) {
  describe(`${contract.name} — Contract`, () => {
    let engine: T;

    beforeEach(() => {
      engine = contract.create();
    });

    for (const test of contract.tests) {
      it(test.name, async () => {
        const result = await (engine as any)[test.name](test.input);
        if (typeof test.expected === "function") {
          test.expected(result);
        } else {
          expect(result).toMatchObject(test.expected);
        }
      });
    }
  });
}

export function assertContract<T extends object>(actual: T, expected: Partial<T>): void {
  for (const key in expected) {
    if (Object.prototype.hasOwnProperty.call(expected, key)) {
      expect(actual).toHaveProperty(key, expected[key]);
    }
  }
}

export function assertSchema<T extends object>(actual: T, schema: z.ZodSchema<T>): void {
  const result = schema.safeParse(actual);
  if (!result.success) {
    throw new Error(`Schema validation failed: ${JSON.stringify(result.error.errors)}`);
  }
}
