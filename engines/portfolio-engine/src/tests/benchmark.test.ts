import { describe, it, expect } from "vitest";
import { PortfolioEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("PortfolioEngine — Performance Benchmarks", () => {
  describe("Portfolio creation — 10K portfolios", () => {
    it("createPortfolio must complete in < 5s for 10,000 portfolios", async () => {
      const engine = new PortfolioEngine(createMockEventBus());
      const start = performance.now();

      for (let i = 0; i < 10_000; i++) {
        await engine.createPortfolio({
          name: `Portfolio ${i}`,
          ownerId: `user-${i % 100}`,
        });
      }

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(5000);
    });
  });

  describe("Position opening — 100K positions", () => {
    it("openPosition must complete in < 5s for 100,000 positions", async () => {
      const engine = new PortfolioEngine(createMockEventBus());
      const portfolio = await engine.createPortfolio({
        name: "Bench Portfolio",
        ownerId: "user-1",
      });

      const start = performance.now();
      for (let i = 0; i < 100_000; i++) {
        await engine.openPosition({
          portfolioId: portfolio.id,
          symbolId: `SYM-${i % 100}`,
          side: i % 2 === 0 ? "long" : "short",
          quantity: 10 + (i % 100),
          price: 100 + (i % 50),
        });
      }
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(5000);
    });
  });

  describe("Position listing — 100K positions", () => {
    it("listPositions must return 100K positions in < 2s", async () => {
      const engine = new PortfolioEngine(createMockEventBus());
      const portfolio = await engine.createPortfolio({
        name: "Bench Portfolio",
        ownerId: "user-1",
      });

      for (let i = 0; i < 100_000; i++) {
        await engine.openPosition({
          portfolioId: portfolio.id,
          symbolId: `SYM-${i % 100}`,
          side: i % 2 === 0 ? "long" : "short",
          quantity: 10 + (i % 100),
          price: 100 + (i % 50),
        });
      }

      const start = performance.now();
      const positions = await engine.listPositions(portfolio.id);
      const duration = performance.now() - start;

      expect(positions).toHaveLength(100_000);
      expect(duration).toBeLessThan(2000);
    });
  });
});
