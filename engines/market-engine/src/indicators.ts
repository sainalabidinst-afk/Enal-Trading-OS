import { Indicator } from "./indicator-interface";

export class SMAIndicator implements Indicator {
  name = "SMA";
  period: number;

  constructor(period: number) {
    this.period = period;
  }

  calculate(data: number[][]): Record<string, number> {
    const closes = data[3];
    if (closes.length < this.period) return { [`SMA_${this.period}`]: 0 };
    const sum = closes.slice(-this.period).reduce((a, b) => a + b, 0);
    return { [`SMA_${this.period}`]: sum / this.period };
  }
}

export class EMAIndicator implements Indicator {
  name = "EMA";
  period: number;
  multiplier: number;

  constructor(period: number) {
    this.period = period;
    this.multiplier = 2 / (period + 1);
  }

  calculate(data: number[][]): Record<string, number> {
    const closes = data[3];
    if (closes.length === 0) return { [`EMA_${this.period}`]: 0 };
    const ema = closes.reduce((acc, close, i) => {
      if (i === 0) return close;
      return close * this.multiplier + acc * (1 - this.multiplier);
    }, closes[0]);
    return { [`EMA_${this.period}`]: ema };
  }
}

export class RSIIndicator implements Indicator {
  name = "RSI";
  period: number;

  constructor(period: number = 14) {
    this.period = period;
  }

  calculate(data: number[][]): Record<string, number> {
    const closes = data[3];
    if (closes.length < this.period + 1) return { RSI: 50 };

    let gains = 0;
    let losses = 0;

    for (let i = closes.length - this.period; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }

    const avgGain = gains / this.period;
    const avgLoss = losses / this.period;
    const rs = avgLoss === 0 ? Infinity : avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);

    return { RSI: Math.round(rsi * 100) / 100 };
  }
}
