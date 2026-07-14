import { describe, it, expect } from "vitest";
import { z } from "zod";

export interface EventContract {
  name: string;
  type: string;
  schema: z.ZodSchema<any>;
  capture: () => Promise<any>;
}

export function createEventContract(contract: EventContract) {
  describe(`${contract.name} — Event Contract`, () => {
    it(`should publish ${contract.type} with valid schema`, async () => {
      const event = await contract.capture();
      expect(event.type).toBe(contract.type);
      expect(event.payload).toBeDefined();
      expect(event.metadata).toBeDefined();
      expect(event.metadata.traceId).toBeDefined();
      
      const result = contract.schema.safeParse(event);
      if (!result.success) {
        throw new Error(`Event schema validation failed: ${JSON.stringify(result.error.errors)}`);
      }
    });

    it(`should always include traceId in ${contract.type}`, async () => {
      const event = await contract.capture();
      expect(event.metadata.traceId).toBeDefined();
      expect(typeof event.metadata.traceId).toBe("string");
    });

    it(`should include version in ${contract.type}`, async () => {
      const event = await contract.capture();
      expect(event.version).toBeDefined();
      expect(typeof event.version).toBe("string");
    });
  });
}

export function assertEventSchema(event: any, schema: z.ZodSchema<any>): void {
  const result = schema.safeParse(event);
  if (!result.success) {
    throw new Error(`Event schema validation failed: ${JSON.stringify(result.error.errors)}`);
  }
}
