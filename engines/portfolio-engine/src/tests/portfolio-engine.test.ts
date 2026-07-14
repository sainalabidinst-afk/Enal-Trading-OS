import { describe, it, expect, beforeEach } from "vitest";
import { PortfolioEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("PortfolioEngine", () => {
  let engine: PortfolioEngine;

  beforeEach(() => {
    engine = new PortfolioEngine(createMockEventBus());
  });

  describe("Portfolio", () => {
    it("should create a portfolio with default values", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      expect(portfolio.id).toBeDefined();
      expect(portfolio.name).toBe("Test Portfolio");
      expect(portfolio.ownerId).toBe("user-1");
      expect(portfolio.cash).toBe(0);
      expect(portfolio.currency).toBe("USD");
      expect(portfolio.isActive).toBeUndefined();
    });

    it("should create a portfolio with custom values", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
        cash: 100000,
        currency: "IDR",
      });

      expect(portfolio.cash).toBe(100000);
      expect(portfolio.currency).toBe("IDR");
    });

    it("should get portfolio by id", async () => {
      const created = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      const portfolio = await engine.getPortfolio(created.id);
      expect(portfolio.id).toBe(created.id);
      expect(portfolio.name).toBe("Test Portfolio");
    });

    it("should throw error for non-existent portfolio", async () => {
      await expect(engine.getPortfolio("non-existent")).rejects.toThrow("Portfolio not found");
    });

    it("should list portfolios by owner", async () => {
      await engine.createPortfolio({ name: "Portfolio A", ownerId: "user-1" });
      await engine.createPortfolio({ name: "Portfolio B", ownerId: "user-1" });
      await engine.createPortfolio({ name: "Portfolio C", ownerId: "user-2" });

      const portfolios = await engine.listPortfolios("user-1");
      expect(portfolios).toHaveLength(2);
      expect(portfolios.map((p) => p.name).sort()).toEqual(["Portfolio A", "Portfolio B"]);
    });
  });

  describe("Position", () => {
    it("should open a position", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
        cash: 100000,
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
      expect(position.status).toBe("open");
    });

    it("should close a position", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      const position = await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "AAPL",
        side: "long",
        quantity: 100,
        price: 150,
      });

      const closed = await engine.closePosition(position.id, 160);
      expect(closed.status).toBe("closed");
      expect(closed.realizedPnL).toBe(1000);
      expect(closed.closedAt).toBeDefined();
    });

    it("should calculate PnL for long position", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      const position = await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "AAPL",
        side: "long",
        quantity: 100,
        price: 150,
      });

      const updated = await engine.closePosition(position.id, 160);
      expect(updated.realizedPnL).toBe(1000);
    });

    it("should calculate PnL for short position", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      const position = await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "AAPL",
        side: "short",
        quantity: 100,
        price: 150,
      });

      const updated = await engine.closePosition(position.id, 140);
      expect(updated.realizedPnL).toBe(1000);
    });

    it("should list positions for portfolio", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "AAPL",
        side: "long",
        quantity: 100,
        price: 150,
      });
      await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "GOOGL",
        side: "long",
        quantity: 50,
        price: 2800,
      });

      const positions = await engine.listPositions(portfolio.id);
      expect(positions).toHaveLength(2);
    });
  });

  describe("Summary", () => {
    it("should calculate portfolio summary", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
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
      expect(summary.totalValue).toBeGreaterThan(0);
    });
  });

  describe("PnL", () => {
    it("should record and retrieve PnL history", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      await engine.openPosition({
        portfolioId: portfolio.id,
        symbolId: "AAPL",
        side: "long",
        quantity: 100,
        price: 150,
      });

      await engine.recordPnL(portfolio.id);
      const history = await engine.getPnL({ portfolioId: portfolio.id });
      expect(history).toHaveLength(1);
    });
  });

  describe("Allocation", () => {
    it("should calculate allocation", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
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
      expect(allocation[0].symbol).toBe("AAPL");
      expect(allocation[0].percent).toBeCloseTo(100, 1);
    });
  });

  describe("Metrics", () => {
    it("should return empty metrics with insufficient history", async () => {
      const portfolio = await engine.createPortfolio({
        name: "Test Portfolio",
        ownerId: "user-1",
      });

      const metrics = await engine.getMetrics({ portfolioId: portfolio.id });
      expect(metrics).toEqual({});
    });
  });
});
