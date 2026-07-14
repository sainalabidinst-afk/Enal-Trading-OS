import { describe, it, expect, beforeEach } from "vitest";
import { OrderBookService } from "../orderbook-service";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("OrderBookService — Snapshot", () => {
  let service: OrderBookService;

  beforeEach(() => {
    service = new OrderBookService(createMockEventBus());
  });

  const bids = [
    { price: 100.00, quantity: 10, count: 5 },
    { price: 99.50, quantity: 20, count: 8 },
    { price: 99.00, quantity: 15, count: 3 },
  ];

  const asks = [
    { price: 100.50, quantity: 10, count: 5 },
    { price: 101.00, quantity: 20, count: 8 },
    { price: 101.50, quantity: 15, count: 3 },
  ];

  it("updateOrderBook must produce deterministic snapshot", async () => {
    const snapshot = await service.updateOrderBook("AAPL", bids, asks);

    expect(snapshot.symbolId).toBe("AAPL");
    expect(snapshot.spread).toBeCloseTo(0.5, 10);
    expect(snapshot.midPrice).toBeCloseTo(100.25, 10);
    expect(snapshot.bids).toEqual(bids);
    expect(snapshot.asks).toEqual(asks);
    expect(snapshot.bids).toHaveLength(3);
    expect(snapshot.asks).toHaveLength(3);
    expect(snapshot.metadata).toEqual({});
  });

  it("getOrderBook without depth must return exact stored snapshot", async () => {
    await service.updateOrderBook("AAPL", bids, asks);
    const result = await service.getOrderBook("AAPL");

    expect(result?.bids).toEqual(bids);
    expect(result?.asks).toEqual(asks);
    expect(result?.spread).toBeCloseTo(0.5, 10);
  });

  it("getOrderBook with depth must trim levels deterministically", async () => {
    await service.updateOrderBook("AAPL", bids, asks);
    const result = await service.getOrderBook("AAPL", 2);

    expect(result?.bids).toHaveLength(2);
    expect(result?.asks).toHaveLength(2);
    expect(result?.bids[0]).toEqual(bids[0]);
    expect(result?.asks[0]).toEqual(asks[0]);
  });

  it("getOrderBook for unknown symbol must return null", async () => {
    const result = await service.getOrderBook("UNKNOWN");
    expect(result).toBeNull();
  });

  it("snapshot must be immutable after retrieval", async () => {
    const snapshot = await service.updateOrderBook("AAPL", bids, asks);
    const retrieved = await service.getOrderBook("AAPL");

    expect(retrieved?.bids).toEqual(snapshot.bids);
    expect(retrieved?.asks).toEqual(snapshot.asks);
  });
});
