import { describe, it, expect } from "vitest";
import { evaluateStrategy, evaluateCondition, executeAction } from "../domain/strategy";
import { Strategy, Rule, Condition, Action } from "@enaltrading/types";

function createTestStrategy(conditions: Condition[], actions: Action[]): Strategy {
  const now = new Date();
  return {
    id: "strategy-prop",
    name: "Property Test Strategy",
    description: "Property test",
    status: "active",
    rules: [
      {
        id: "rule-1",
        name: "Rule 1",
        enabled: true,
        condition: conditions[0],
        actions,
        priority: 1,
        createdAt: now,
        updatedAt: now,
        metadata: {},
      },
    ],
    createdAt: now,
    updatedAt: now,
    metadata: {},
  };
}

describe("Strategy — Property", () => {
  it("always condition should always match", () => {
    const strategy = createTestStrategy(
      [{ type: "always" }],
      [{ id: "a1", type: "log", params: { msg: "test" }, enabled: true }]
    );
    const result = evaluateStrategy(strategy, { price: 100, volume: 1000 });
    expect(result.matched).toBe(true);
  });

  it("expression condition should evaluate safely", () => {
    const strategy = createTestStrategy(
      [{ type: "expression", expression: "price > 50" }],
      [{ id: "a1", type: "log", params: { msg: "test" }, enabled: true }]
    );
    expect(evaluateStrategy(strategy, { price: 100 }).matched).toBe(true);
    expect(evaluateStrategy(strategy, { price: 10 }).matched).toBe(false);
  });

  it("market condition should respect price bounds", () => {
    const strategy = createTestStrategy(
      [{ type: "market_condition", params: { priceAbove: 50, priceBelow: 200 } }],
      [{ id: "a1", type: "log", params: { msg: "test" }, enabled: true }]
    );
    expect(evaluateStrategy(strategy, { price: 100 }).matched).toBe(true);
    expect(evaluateStrategy(strategy, { price: 10 }).matched).toBe(false);
    expect(evaluateStrategy(strategy, { price: 300 }).matched).toBe(false);
  });

  it("risk condition should enforce limits", () => {
    const strategy = createTestStrategy(
      [{ type: "risk_condition", params: { maxExposure: 1000 } }],
      [{ id: "a1", type: "log", params: { msg: "test" }, enabled: true }]
    );
    expect(evaluateStrategy(strategy, { exposure: 500 }).matched).toBe(true);
    expect(evaluateStrategy(strategy, { exposure: 1500 }).matched).toBe(false);
  });

  it("executeAction should return correct action type", () => {
    const action: Action = { id: "a1", type: "execute_order", params: { symbol: "AAPL" }, enabled: true };
    const result = executeAction(action, {});
    expect(result.type).toBe("execute_order");
    expect((result.params as Record<string, unknown>).symbol).toBe("AAPL");
  });

  it("disabled actions should be filtered out", () => {
    const strategy = createTestStrategy(
      [{ type: "always" }],
      [
        { id: "a1", type: "log", params: {}, enabled: true },
        { id: "a2", type: "log", params: {}, enabled: false },
      ]
    );
    const result = evaluateStrategy(strategy, {});
    expect(result.actions).toHaveLength(1);
    expect(result.actions[0].id).toBe("a1");
  });
});
