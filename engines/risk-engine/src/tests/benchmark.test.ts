import { describe, it, expect } from "vitest";
import { RiskEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("RiskEngine — Performance Benchmarks", () => {
  describe("Order validation — 100K validations", () => {
    it("validateOrder must complete in < 2s for 100,000 orders", async () => {
      const engine = new RiskEngine(createMockEventBus());
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 100000,
      });

      const start = performance.now();
      for (let i = 0; i < 100_000; i++) {
        await engine.validateOrder({
          symbol: `SYM-${i % 100}`,
          side: i % 2 === 0 ? "buy" : "sell",
          type: "market",
          quantity: 10 + (i % 100),
          estimatedPrice: 100 + (i % 50),
        });
      }
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(2000);
    });
  });

  describe("Limit management — 10K limits", () => {
    it("setLimit must complete in < 2s for 10,000 limits", async () => {
      const engine = new RiskEngine(createMockEventBus());
      const start = performance.now();

      for (let i = 0; i < 10_000; i++) {
        await engine.setLimit({
          type: "MAX_POSITION_SIZE",
          scope: "global",
          value: 100000 + i,
        });
      }

      const duration = performance.now() - start;
      expect(duration).toBeLessThan(2000);
    });
  });
});
