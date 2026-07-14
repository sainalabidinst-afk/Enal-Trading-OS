import { Position, CreatePositionInput } from "@enaltrading/types";
import { createLogger } from "@enaltrading/logger";
import { EventBus } from "./events";

const logger = createLogger({ name: "portfolio-engine:position-service" });

export class PositionService {
  private positions: Map<string, Position> = new Map();
  private portfolioIndex: Map<string, Set<string>> = new Map();

  constructor(private eventBus: EventBus) {}

  async openPosition(input: CreatePositionInput): Promise<Position> {
    const now = new Date();
    const position: Position = {
      id: crypto.randomUUID(),
      portfolioId: input.portfolioId,
      symbolId: input.symbolId,
      side: input.side,
      quantity: input.quantity,
      avgPrice: input.price,
      currentPrice: input.price,
      unrealizedPnL: 0,
      realizedPnL: 0,
      status: "open",
      openedAt: now,
      metadata: input.metadata ?? {},
    };

    this.positions.set(position.id, position);

    const set = this.portfolioIndex.get(input.portfolioId) || new Set();
    set.add(position.id);
    this.portfolioIndex.set(input.portfolioId, set);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "portfolio-engine",
      type: "portfolio.position.opened",
      version: "1",
      payload: { position },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Position opened", { positionId: position.id, portfolioId: input.portfolioId });
    return position;
  }

  async closePosition(positionId: string, closePrice: number): Promise<Position> {
    const position = await this.getPosition(positionId);
    if (position.status === "closed") throw new Error("Position already closed");

    const pnl = this.calculatePnL(position, closePrice);
    const now = new Date();

    position.status = "closed";
    position.currentPrice = closePrice;
    position.realizedPnL = pnl;
    position.closedAt = now;
    this.positions.set(positionId, position);

    await this.eventBus.publish({
      id: crypto.randomUUID(),
      timestamp: now,
      source: "portfolio-engine",
      type: "portfolio.position.closed",
      version: "1",
      payload: { positionId, realizedPnL: pnl },
      metadata: { traceId: crypto.randomUUID() },
    });

    logger.info("Position closed", { positionId, realizedPnL: pnl });
    return position;
  }

  async getPosition(positionId: string): Promise<Position> {
    const position = this.positions.get(positionId);
    if (!position) throw new Error("Position not found");
    return position;
  }

  async listPositions(portfolioId: string): Promise<Position[]> {
    const ids = this.portfolioIndex.get(portfolioId);
    if (!ids) return [];
    return Array.from(ids)
      .map((id) => this.positions.get(id)!)
      .filter((p) => p.portfolioId === portfolioId);
  }

  async listOpenPositions(portfolioId: string): Promise<Position[]> {
    const positions = await this.listPositions(portfolioId);
    return positions.filter((p) => p.status === "open");
  }

  calculatePnL(position: Position, currentPrice: number): number {
    const direction = position.side === "long" ? 1 : -1;
    return direction * (currentPrice - position.avgPrice) * position.quantity;
  }

  updateCurrentPrice(positionId: string, currentPrice: number): Position {
    const position = this.positions.get(positionId);
    if (!position) throw new Error("Position not found");
    position.currentPrice = currentPrice;
    position.unrealizedPnL = this.calculatePnL(position, currentPrice);
    this.positions.set(positionId, position);
    return position;
  }
}
