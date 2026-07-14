export interface Indicator {
  name: string;
  calculate(data: number[][]): Record<string, number>;
}
