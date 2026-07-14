import { z } from "zod";

export const CreateSymbolSchema = z.object({
  ticker: z.string().min(1).max(20),
  name: z.string().min(1).max(255),
  exchange: z.string().min(1).max(50),
  assetClass: z.enum(["equity", "etf", "future", "option", "crypto", "forex"]),
  currency: z.string().length(3),
  lotSize: z.number().positive().default(1),
  tickSize: z.number().positive().default(0.01),
  metadata: z.record(z.unknown()).default({}),
});

export const UpdateSymbolSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  isActive: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateSymbolInput = z.infer<typeof CreateSymbolSchema>;
export type UpdateSymbolInput = z.infer<typeof UpdateSymbolSchema>;
