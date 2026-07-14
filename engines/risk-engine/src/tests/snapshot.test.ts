import { describe, it, expect, beforeEach } from "vitest";
import { RiskEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("RiskEngine — Snapshot", () => {
  let engine: RiskEngine;

  beforeEach(() => {
    engine = new RiskEngine(createMockEventBus());
  });

  it("risk limit snapshot must be deterministic", async () => {
    const limit = await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });

    expect(limit.id).toBeDefined();
    expect(limit.type).toBe("MAX_POSITION_SIZE");
    expect(limit.scope).toBe("global");
    expect(limit.value).toBe(100000);
    expect(limit.current).toBe(0);
    expect(limit.isActive).toBe(true);
  });

  it("validation result snapshot must be deterministic", async () => {
    await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });

    const result = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    expect(result.approved).toBe(true);
    expect(result.newExposure).toBe(15000);
    expect(result.riskScore).toBe(0);
    expect(result.warnings).toEqual([]);
  });
});
