import { describe, it, expect } from "vitest";
import { ContractTester } from "@enaltrading/testing";
import { ExecutionEngine } from "@enaltrading/engines/execution-engine";
import { OrchestratorEngine } from "@enaltrading/engines/orchestrator-engine";
import { RiskEngine } from "@enaltrading/engines/risk-engine";

class MockEventBus {
  async publish(_event: unknown): Promise<void> {}
  subscribe(_type: string, _handler: (event: Record<string, unknown>) => void): Promise<() => void> {
    return Promise.resolve(() => {});
  }
}

describe("Sprint 3 Reliability - Contract Tests", () => {
  it("execution engine contract: placeOrder returns Order", async () => {
    const tester = new ContractTester();
    tester.register({
      name: "execution.placeOrder.returnsOrder",
      test: async () => {
        const engine = new ExecutionEngine();
        const order = await engine.placeOrder({ symbolId: "BTC-USDT", quantity: 1, portfolioId: "p1" });
        expect(order).toBeDefined();
        expect(order.id).toBeDefined();
        expect(order.status).toBeDefined();
      },
    });
    const result = await tester.runAll();
    expect(result.failed).toBe(0);
  });

  it("orchestrator engine contract: startSaga returns Saga", async () => {
    const tester = new ContractTester();
    tester.register({
      name: "orchestrator.startSaga.returnsSaga",
      test: async () => {
        const engine = new OrchestratorEngine();
        const saga = await engine.startSaga({ name: "test-saga", steps: [] });
        expect(saga).toBeDefined();
        expect(saga.id).toBeDefined();
        expect(["pending", "completed"]).toContain(saga.status);
      },
    });
    const result = await tester.runAll();
    if (result.failed > 0) {
      console.error("Orchestrator contract test failures:", result.results.filter((r) => !r.passed));
    }
    expect(result.failed).toBe(0);
  });

  it("risk engine contract: validateOrder returns OrderValidationResult", async () => {
    const tester = new ContractTester();
    tester.register({
      name: "risk.validateOrder.returnsValidationResult",
      test: async () => {
        const engine = new RiskEngine(new MockEventBus());
        const result = await engine.validateOrder({ symbolId: "BTC-USDT", quantity: 1, portfolioId: "p1", symbol: "BTC-USDT", side: "buy", estimatedPrice: 100 });
        if (!result) throw new Error("validateOrder returned undefined");
        expect(result).toBeDefined();
        expect(result.approved).toBeDefined();
        expect(Array.isArray(result.warnings)).toBe(true);
      },
    });
    const result = await tester.runAll();
    if (result.failed > 0) {
      console.error("Risk contract test failures:", result.results.filter((r) => !r.passed));
    }
    expect(result.failed).toBe(0);
  });
});
