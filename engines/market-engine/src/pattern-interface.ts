export interface PatternDetection {
  id: string;
  name: string;
  confidence: number;
  strength: number;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export interface PatternResult {
  pattern: PatternDetection;
  action?: string;
}

export interface Pattern {
  name: string;
  detect(candles: { open: number; high: number; low: number; close: number }[]): PatternResult | null;
}
