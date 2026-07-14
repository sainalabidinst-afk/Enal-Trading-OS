import { z } from "zod";

export const BaseEventSchema = z.object({
  id: z.string().uuid(),
  timestamp: z.date(),
  source: z.string().min(1),
  type: z.string().min(1),
  version: z.string().min(1),
  payload: z.record(z.unknown()),
  metadata: z.object({
    traceId: z.string().uuid(),
    userId: z.string().optional(),
    sessionId: z.string().optional(),
  }),
});

export type BaseEvent = z.infer<typeof BaseEventSchema>;

export function createEventValidator<T extends BaseEvent>(schema: z.ZodSchema<T>, name = "UnknownEvent") {
  return {
    name,
    schema,
    validate: (event: unknown) => {
      const result = schema.safeParse(event);
      if (!result.success) {
        throw new Error(`Event validation failed: ${JSON.stringify(result.error.errors)}`);
      }
      return result.data;
    },
  };
}
