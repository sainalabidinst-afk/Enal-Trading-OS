import { Symbol, OHLC, Tick, OrderBook } from "@enaltrading/types";

export function createSymbol(overrides?: Partial<Symbol>): Symbol {
  const now = new Date();
  return {
    id: "symbol-123",
    ticker: "AAPL",
    name: "Apple Inc.",
    exchange: "NASDAQ",
    assetClass: "equity",
    currency: "USD",
    lotSize: 1,
    tickSize: 0.01,
    isActive: true,
    metadata: {},
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function createOHLC(overrides?: Partial<OHLC>): OHLC {
  const now = new Date();
  return {
    id: "ohlc-123",
    symbolId: "symbol-123",
    timeframe: "1d",
    time: new Date("2024-01-01T00:00:00Z"),
    open: 100,
    high: 105,
    low: 99,
    close: 103,
    volume: 1000000,
    metadata: {},
    createdAt: now,
    ...overrides,
  };
}

export function createTick(overrides?: Partial<Tick>): Tick {
  const now = new Date();
  return {
    id: "tick-123",
    symbolId: "symbol-123",
    time: new Date("2024-01-01T00:00:00Z"),
    price: 100,
    quantity: 10,
    side: "buy",
    exchange: "NASDAQ",
    conditions: ["regular"],
    metadata: {},
    ...overrides,
  };
}

export function createOrderBook(overrides?: Partial<OrderBook>): OrderBook {
  const now = new Date();
  return {
    id: "orderbook-123",
    symbolId: "symbol-123",
    time: now,
    bids: [{ price: 100, quantity: 10, count: 5 }],
    asks: [{ price: 100.5, quantity: 10, count: 5 }],
    spread: 0.5,
    midPrice: 100.25,
    metadata: {},
    ...overrides,
  };
}

export const MarketFixtures = {
  symbol: createSymbol,
  ohlc: createOHLC,
  tick: createTick,
  orderBook: createOrderBook,
};
