import { Tick, TickImportInput, TickQuery } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:tick-service" });

export class TickService {
  private ticks: Map<string, Tick[]> = new Map();

  constructor(private eventBus: EventBus) {}

  private getKey(symbolId: string): string {
    return `ticks:${symbolId}`;
  }

  async importTicks(input: TickImportInput): Promise<Tick[]> {
    const key = this.getKey(input.symbolId);
    const existing = this.ticks.get(key) || [];

    const newTicks: Tick[] = input.ticks.map((tick) => ({
      id: crypto.randomUUID(),
      symbolId: input.symbolId,
      time: new Date(tick.time),
      price: tick.price,
      quantity: tick.quantity,
      side: tick.side,
      exchange: tick.exchange,
      conditions: tick.conditions,
      metadata: {},
    }));

    const merged = [...existing, ...newTicks].sort(
      (a, b) => a.time.getTime() - b.time.getTime()
    );

    this.ticks.set(key, merged);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: new Date(),
      source: "market-engine",
      type: "market.tick.received",
      version: "1",
      payload: { symbolId: input.symbolId, count: newTicks.length },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Ticks imported", { symbolId: input.symbolId, count: newTicks.length });
    return newTicks;
  }

  async getTicks(query: TickQuery): Promise<Tick[]> {
    const key = this.getKey(query.symbolId);
    let ticks = this.ticks.get(key) || [];

    if (query.from) ticks = ticks.filter((t) => t.time >= new Date(query.from!));
    if (query.to) ticks = ticks.filter((t) => t.time <= new Date(query.to!));

    const limit = query.limit ?? 100;
    const sorted = ticks.sort((a, b) => b.time.getTime() - a.time.getTime());
    return sorted.slice(0, limit);
  }

  async getLatestTick(symbolId: string): Promise<Tick | null> {
    const key = this.getKey(symbolId);
    const ticks = this.ticks.get(key) || [];
    if (ticks.length === 0) return null;
    return ticks.reduce((a, b) => (a.time > b.time ? a : b));
  }
}
