import { z } from "zod";

export const TickQuerySchema = z.object({
  symbolId: z.string().uuid(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().positive().max(1000).default(100),
});

export const TickImportSchema = z.object({
  symbolId: z.string().uuid(),
  ticks: z.array(
    z.object({
      time: z.string().datetime(),
      price: z.number(),
      quantity: z.number(),
      side: z.enum(["buy", "sell", "unknown"]),
      exchange: z.string().optional(),
      conditions: z.array(z.string()).optional(),
    })
  ),
});

export type TickQuery = z.infer<typeof TickQuerySchema>;
export type TickImportInput = z.infer<typeof TickImportSchema>;
