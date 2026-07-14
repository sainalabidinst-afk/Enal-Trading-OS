import { describe, it, expect, beforeEach } from "vitest";
import { PortfolioEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("PortfolioEngine — Golden Dataset", () => {
  let engine: PortfolioEngine;

  beforeEach(() => {
    engine = new PortfolioEngine(createMockEventBus());
  });

  it("PnL calculation for long position must equal hand-calculated value", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Golden Portfolio",
      ownerId: "user-1",
      cash: 0,
    });

    const position = await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const closed = await engine.closePosition(position.id, 160);
    expect(closed.realizedPnL).toBe(1000);
  });

  it("PnL calculation for short position must equal hand-calculated value", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Golden Portfolio",
      ownerId: "user-1",
      cash: 0,
    });

    const position = await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "short",
      quantity: 100,
      price: 150,
    });

    const closed = await engine.closePosition(position.id, 140);
    expect(closed.realizedPnL).toBe(1000);
  });

  it("portfolio summary must reflect exact cash and positions", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Golden Portfolio",
      ownerId: "user-1",
      cash: 50000,
    });

    await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const summary = await engine.getSummary(portfolio.id);
    expect(summary.cash).toBe(50000);
    expect(summary.positions).toBe(1);
  });

  it("allocation must sum to 100% with single position", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Golden Portfolio",
      ownerId: "user-1",
      cash: 0,
    });

    await engine.openPosition({
      portfolioId: portfolio.id,
      symbolId: "AAPL",
      side: "long",
      quantity: 100,
      price: 150,
    });

    const allocation = await engine.getAllocation(portfolio.id);
    expect(allocation).toHaveLength(1);
    expect(allocation[0].percent).toBeCloseTo(100, 1);
  });

  it("allocation must sum to 100% with multiple positions", async () => {
    const portfolio = await engine.createPortfolio({
      name: "Golden Portfolio",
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
    const totalPercent = allocation.reduce((sum: number, a: any) => sum + a.percent, 0);
    expect(totalPercent).toBeCloseTo(100, 1);
  });
});
