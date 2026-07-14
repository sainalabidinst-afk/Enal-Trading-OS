import { Indicator } from "./indicator-interface";

export class IndicatorEngine {
  private indicators: Map<string, Indicator> = new Map();

  register(indicator: Indicator): void {
    this.indicators.set(indicator.name, indicator);
  }

  calculateAll(data: number[][]): Record<string, Record<string, number>> {
    const results: Record<string, Record<string, number>> = {};
    for (const [name, indicator] of this.indicators) {
      results[name] = indicator.calculate(data);
    }
    return results;
  }

  calculate(name: string, data: number[][]): Record<string, number> {
    const indicator = this.indicators.get(name);
    if (!indicator) throw new Error(`Indicator ${name} not found`);
    return indicator.calculate(data);
  }
}
