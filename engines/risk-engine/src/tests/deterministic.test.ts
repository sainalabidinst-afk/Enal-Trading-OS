import { describe, it, expect, beforeEach } from "vitest";
import { RiskEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("RiskEngine — Determinism", () => {
  let engine: RiskEngine;

  beforeEach(() => {
    engine = new RiskEngine(createMockEventBus());
  });

  it("same limit input produces same structure", async () => {
    const first = await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });
    const second = await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });

    expect(first.type).toBe(second.type);
    expect(first.scope).toBe(second.scope);
    expect(first.value).toBe(second.value);
    expect(first.isActive).toBe(second.isActive);
  });

  it("same validation input produces same result", async () => {
    await engine.setLimit({
      type: "MAX_POSITION_SIZE",
      scope: "global",
      value: 100000,
    });

    const first = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    const second = await engine.validateOrder({
      symbol: "AAPL",
      side: "buy",
      type: "market",
      quantity: 100,
      estimatedPrice: 150,
    });

    expect(first.approved).toBe(second.approved);
    expect(first.newExposure).toBe(second.newExposure);
    expect(first.riskScore).toBe(second.riskScore);
  });
});
