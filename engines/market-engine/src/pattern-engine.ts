import { Pattern, PatternResult, PatternDetection } from "./pattern-interface";
import { BullishEngulfingPattern } from "./patterns";

export class PatternEngine {
  private patterns: Map<string, Pattern> = new Map();

  constructor() {
    this.register(new BullishEngulfingPattern());
  }

  register(pattern: Pattern): void {
    this.patterns.set(pattern.name, pattern);
  }

  detectAll(candles: { open: number; high: number; low: number; close: number }[]): PatternResult[] {
    const results: PatternResult[] = [];
    for (const pattern of this.patterns.values()) {
      const result = pattern.detect(candles);
      if (result) results.push(result);
    }
    return results;
  }

  detect(name: string, candles: { open: number; high: number; low: number; close: number }[]): PatternResult | null {
    const pattern = this.patterns.get(name);
    if (!pattern) throw new Error(`Pattern ${name} not found`);
    return pattern.detect(candles);
  }
}
