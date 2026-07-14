import { describe, it, expect } from "vitest";
import { z } from "zod";

export function createSchemaContract<T>(name: string, schema: z.ZodSchema<T>) {
  describe(`${name} — Schema Contract`, () => {
    it("should accept valid input", () => {
      const validInput = getValidInput(schema);
      const result = schema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it("should reject invalid input", () => {
      const invalidInput = getInvalidInput(schema);
      const result = schema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });
  });
}

function getValidInput<T>(schema: z.ZodSchema<T>): T {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const input: any = {};
    for (const key in shape) {
      if (Object.prototype.hasOwnProperty.call(shape, key)) {
        const fieldSchema = shape[key];
        input[key] = getDefaultValue(fieldSchema);
      }
    }
    return input as T;
  }
  if (schema instanceof z.ZodArray) {
    return [getDefaultValue(schema.element)] as any;
  }
  return {} as T;
}

function getInvalidInput<T>(schema: z.ZodSchema<T>): T {
  if (schema instanceof z.ZodObject) {
    return {} as T;
  }
  return {} as T;
}

function getDefaultValue(schema: z.ZodTypeAny): any {
  if (schema instanceof z.ZodString) return "test";
  if (schema instanceof z.ZodNumber) return 1;
  if (schema instanceof z.ZodBoolean) return true;
  if (schema instanceof z.ZodDate) return new Date();
  if (schema instanceof z.ZodEnum) return schema.options[0];
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const input: any = {};
    for (const key in shape) {
      if (Object.prototype.hasOwnProperty.call(shape, key)) {
        input[key] = getDefaultValue(shape[key]);
      }
    }
    return input;
  }
  if (schema instanceof z.ZodArray) {
    return [getDefaultValue(schema.element)];
  }
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return getDefaultValue(schema.unwrap());
  }
  return null;
}
