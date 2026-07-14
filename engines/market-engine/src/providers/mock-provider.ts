import { MarketDataProvider } from "./provider-interface";

export class MockMarketDataProvider implements MarketDataProvider {
  name = "mock";

  async fetchSymbols(): Promise<any[]> {
    return [
      { ticker: "AAPL", name: "Apple Inc.", exchange: "NASDAQ", assetClass: "equity", currency: "USD" },
      { ticker: "GOOGL", name: "Alphabet Inc.", exchange: "NASDAQ", assetClass: "equity", currency: "USD" },
    ];
  }

  async fetchOHLC(symbolId: string, timeframe: string, from?: Date, to?: Date): Promise<any[]> {
    const candles = [];
    const now = new Date();
    for (let i = 0; i < 100; i++) {
      const time = new Date(now.getTime() - i * 3600000);
      candles.push({
        time: time.toISOString(),
        open: 100 + Math.random() * 50,
        high: 100 + Math.random() * 55,
        low: 100 + Math.random() * 45,
        close: 100 + Math.random() * 50,
        volume: Math.floor(Math.random() * 1000000),
      });
    }
    return candles.reverse();
  }

  async fetchTicks(symbolId: string, from?: Date, to?: Date): Promise<any[]> {
    return [];
  }

  async fetchOrderBook(symbolId: string): Promise<any> {
    return {
      bids: [{ price: 100, quantity: 100, count: 5 }],
      asks: [{ price: 101, quantity: 100, count: 3 }],
    };
  }

  isConnected(): boolean {
    return true;
  }
}
