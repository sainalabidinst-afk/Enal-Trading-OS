import { describe, it, expect, beforeEach } from "vitest";
import { PortfolioEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("PortfolioEngine — Snapshot", () => {
  let engine: PortfolioEngine;

  beforeEach(() => {
    engine = new PortfolioEngine(createMockEventBus());
  });

  it("portfolio snapshot must be deterministic", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Snapshot Portfolio",
      ownerId: "user-1",
      cash: 100000,
    });

    expect(portfolio.id).toBeDefined();
    expect(portfolio.name).toBe("Snapshot Portfolio");
    expect(portfolio.ownerId).toBe("user-1");
    expect(portfolio.cash).toBe(100000);
    expect(portfolio.currency).toBe("USD");
    expect(portfolio.metadata).toEqual({});
  });

  it("position snapshot must be deterministic", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Snapshot Portfolio",
      ownerId: "user-1",
    });

    const position = await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    expect(position.id).toBeDefined();
    expect(position.portfolioId).toBe(portfolio.id);
    expect(position.symbolId).toBe("AAPL");
    expect(position.side).toBe("long");
    expect(position.quantity).toBe(100);
    expect(position.avgPrice).toBe(150);
    expect(position.currentPrice).toBe(150);
    expect(position.unrealizedPnL).toBe(0);
    expect(position.realizedPnL).toBe(0);
    expect(position.status).toBe("open");
    expect(position.metadata).toEqual({});
  });

  it("allocation snapshot must be deterministic", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Snapshot Portfolio",
      ownerId: "user-1",
      cash: 0,
    });

    await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 100,
    });
    await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "GOOGL",
      side: "long",
      quantity: 50,
      price: 200,
    });

    const allocation = await engine.getAllocation(portfolio.id);
    expect(allocation).toHaveLength(2);
    expect(allocation[0].value).toBe(10000);
    expect(allocation[1].value).toBe(10000);
  });
});
