import { z } from "zod";

export const TimeFrameSchema = z.enum(["1m", "5m", "15m", "1h", "4h", "1d", "1w"]);

export const OHLCQuerySchema = z.object({
  symbolId: z.string().uuid(),
  timeframe: TimeFrameSchema.default("1h"),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().positive().max(1000).default(100),
});

export const OHLCImportSchema = z.object({
  symbolId: z.string().uuid(),
  timeframe: TimeFrameSchema,
  candles: z.array(
    z.object({
      time: z.string().datetime(),
      open: z.number(),
      high: z.number(),
      low: z.number(),
      close: z.number(),
      volume: z.number(),
    })
  ),
});

export type TimeFrame = z.infer<typeof TimeFrameSchema>;
export type OHLCQuery = z.infer<typeof OHLCQuerySchema>;
export type OHLCImportInput = z.infer<typeof OHLCImportSchema>;
