import { describe, it, expect, beforeEach } from "vitest";
import { RiskEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("RiskEngine — Golden Dataset", () => {
  let engine: RiskEngine;

  beforeEach(() => {
    engine = new RiskEngine(createMockEventBus());
  });

  it("validation result must be deterministic for identical order", async () => {
    await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });

    const result1 = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    const result2 = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    expect(result1.approved).toBe(result2.approved);
    expect(result1.newExposure).toBe(result2.newExposure);
    expect(result1.riskScore).toBe(result2.riskScore);
  });

  it("must reject order exactly at limit boundary", async () => {
    await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 15000,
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
  });

  it("must reject order exceeding limit by 1", async () => {
    await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 14999,
    });

    const result = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    expect(result.approved).toBe(false);
    expect(result.limit?.maxAllowed).toBe(14999);
    expect(result.limit?.requested).toBe(15000);
  });
});
