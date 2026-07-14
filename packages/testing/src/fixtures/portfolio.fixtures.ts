import { Portfolio, Position } from "@enaltrading/types";

export function createPortfolio(overrides?: Partial<Portfolio>): Portfolio {
  const now = new Date();
  return {
    id: "portfolio-123",
    name: "Test Portfolio",
    ownerId: "user-123",
    cash: 100000,
    currency: "USD",
    createdAt: now,
    updatedAt: now,
    metadata: {},
    ...overrides,
  };
}

export function createPosition(overrides?: Partial<Position>): Position {
  const now = new Date();
  return {
    id: "position-123",
    portfolioId: "portfolio-123",
    symbolId: "symbol-123",
    side: "long",
    quantity: 100,
    avgPrice: 100,
    currentPrice: 105,
    unrealizedPnL: 500,
    realizedPnL: 0,
    status: "open",
    openedAt: now,
    metadata: {},
    ...overrides,
  };
}
