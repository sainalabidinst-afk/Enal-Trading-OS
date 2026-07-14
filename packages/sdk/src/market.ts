import { ApiClient } from "./client";
import { ApiResponse } from "./types";

export interface Symbol {
  id: string;
  ticker: string;
  name: string;
}

export interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OrderBookLevel {
  price: number;
  quantity: number;
}

export class MarketApi {
  constructor(private client: ApiClient) {}

  async getSymbols(): Promise<ApiResponse<Symbol[]>> {
    return this.client.get<Symbol[]>("/api/v1/market/symbols");
  }

  async getOHLC(symbolId: string, timeframe = "1h", limit = 100): Promise<ApiResponse<{ symbol: string; timeframe: string; candles: Candle[] }>> {
    return this.client.get(`/api/v1/market/symbols/${symbolId}/ohlc?timeframe=${timeframe}&limit=${limit}`);
  }

  async getOrderBook(symbolId: string, depth = 10): Promise<ApiResponse<{ bids: OrderBookLevel[]; asks: OrderBookLevel[] }>> {
    return this.client.get(`/api/v1/market/symbols/${symbolId}/orderbook?depth=${depth}`);
  }
}
