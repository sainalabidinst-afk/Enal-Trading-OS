import { OrderBook, OrderBookLevel } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:orderbook-service" });

export class OrderBookService {
  private orderbooks: Map<string, OrderBook> = new Map();

  constructor(private eventBus: EventBus) {}

  async updateOrderBook(
    symbolId: string,
    bids: OrderBookLevel[],
    asks: OrderBookLevel[]
  ): Promise<OrderBook> {
    const bestBid = bids[0]?.price ?? 0;
    const bestAsk = asks[0]?.price ?? 0;
    const spread = bestAsk - bestBid;
    const midPrice = (bestBid + bestAsk) / 2;

    const orderbook: OrderBook = {
      id: crypto.randomUUID(),
      symbolId,
      time: new Date(),
      bids,
      asks,
      spread,
      midPrice,
      metadata: {},
    };

    this.orderbooks.set(symbolId, orderbook);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.orderbook.updated",
      version: "1",
      payload: { symbolId, spread, midPrice, bidCount: bids.length, askCount: asks.length },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.debug("OrderBook updated", { symbolId, spread, midPrice });
    return orderbook;
  }

  async getOrderBook(symbolId: string, depth?: number): Promise<OrderBook | null> {
    const orderbook = this.orderbooks.get(symbolId);
    if (!orderbook) return null;

    if (depth) {
      return {
        ...orderbook,
        bids: orderbook.bids.slice(0, depth),
        asks: orderbook.asks.slice(0, depth),
      };
    }

    return orderbook;
  }
}
