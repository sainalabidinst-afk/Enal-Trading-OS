import { describe, it, expect } from "vitest";

export interface PropertyTest<T> {
  name: string;
  generator: () => T;
  invariant: (value: T) => boolean | void;
  iterations?: number;
}

export function createPropertyTest<T>(test: PropertyTest<T>) {
  describe(`${test.name} — Property`, () => {
    const iterations = test.iterations || 100;

    for (let i = 0; i < iterations; i++) {
      it(`iteration ${i + 1}`, () => {
        const value = test.generator();
        const result = test.invariant(value);
        if (result === false) {
          throw new Error(`Property failed for value: ${JSON.stringify(value)}`);
        }
      });
    }
  });
}

export function assertProperty<T>(
  generator: () => T,
  invariant: (value: T) => boolean,
  iterations = 100
): void {
  for (let i = 0; i < iterations; i++) {
    const value = generator();
    if (!invariant(value)) {
      throw new Error(`Property failed for value: ${JSON.stringify(value)}`);
    }
  }
}
