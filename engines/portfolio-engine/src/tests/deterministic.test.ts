import { describe, it, expect, beforeEach } from "vitest";
import { PortfolioEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("PortfolioEngine — Determinism", () => {
  let engine: PortfolioEngine;

  beforeEach(() => {
    engine = new PortfolioEngine(createMockEventBus());
  });

  it("same portfolio creation input produces same structure", async () => {
    const first = await engine.createPortfolio({
      name: "Deterministic Portfolio",
      ownerId: "user-1",
      cash: 50000,
    });
    const second = await engine.createPortfolio({
      name: "Deterministic Portfolio",
      ownerId: "user-2",
      cash: 50000,
    });

    expect(first.name).toBe(second.name);
    expect(first.cash).toBe(second.cash);
    expect(first.currency).toBe(second.currency);
  });

  it("same position input produces same structure", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Deterministic Portfolio",
      ownerId: "user-1",
    });

    const first = await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const portfolio2 = await engine.createPortfolio({
      name: "Deterministic Portfolio 2",
      ownerId: "user-1",
    });
    const second = await engine.openPosition({
      portfolioId: portfolio2.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    expect(first.symbolId).toBe(second.symbolId);
    expect(first.side).toBe(second.side);
    expect(first.quantity).toBe(second.quantity);
    expect(first.avgPrice).toBe(second.avgPrice);
    expect(first.status).toBe(second.status);
  });

  it("PnL calculation is deterministic for same inputs", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Deterministic Portfolio",
      ownerId: "user-1",
    });

    const position1 = await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const portfolio2 = await engine.createPortfolio({
      name: "Deterministic Portfolio 2",
      ownerId: "user-1",
    });

    const position2 = await engine.openPosition({
      portfolioId: portfolio2.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const closed1 = await engine.closePosition(position1.id, 160);
    const closed2 = await engine.closePosition(position2.id, 160);

    expect(closed1.realizedPnL).toBe(closed2.realizedPnL);
  });
});
