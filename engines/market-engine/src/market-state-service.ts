import { MarketState, MarketStateValue, MarketCalendar } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "market-engine:market-state-service" });

export class MarketStateService {
  private states: Map<string, MarketState> = new Map();
  private calendars: Map<string, MarketCalendar[]> = new Map();

  constructor(private eventBus: EventBus) {}

  async setMarketState(symbolId: string, state: MarketStateValue): Promise<MarketState> {
    const marketState: MarketState = {
      id: crypto.randomUUID(),
      symbolId,
      state,
      timestamp: new Date(),
      metadata: {},
    };

    this.states.set(symbolId, marketState);

    logger.info("Market state updated", { symbolId, state });
    return marketState;
  }

  async getMarketState(symbolId: string): Promise<MarketState | null> {
    return this.states.get(symbolId) || null;
  }

  async isMarketOpen(symbolId: string): Promise<boolean> {
    const state = await this.getMarketState(symbolId);
    return state?.state === "OPEN";
  }

  async addMarketCalendar(calendar: Omit<MarketCalendar, "id">): Promise<MarketCalendar> {
    const key = calendar.exchange;
    const existing = this.calendars.get(key) || [];
    const newCalendar: MarketCalendar = {
      ...calendar,
      id: crypto.randomUUID(),
    };
    existing.push(newCalendar);
    this.calendars.set(key, existing);
    return newCalendar;
  }

  async getMarketCalendar(exchange: string): Promise<MarketCalendar[]> {
    return this.calendars.get(exchange) || [];
  }
}
