import { describe, it, expect, beforeEach } from "vitest";
import { RiskEngine } from "../engine";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("RiskEngine", () => {
  let engine: RiskEngine;

  beforeEach(() => {
    engine = new RiskEngine(createMockEventBus());
  });

  describe("Order Validation", () => {
    it("should approve order within limits", async () => {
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
    });

    it("should reject order exceeding limit", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 10000,
      });

      const result = await engine.validateOrder({
        symbol: "AAPL",
        side: "buy",
        type: "market",
        quantity: 100,
        estimatedPrice: 150,
      });

      expect(result.approved).toBe(false);
      expect(result.reason).toBe("Position size exceeds maximum allowed");
    });

    it("should warn when approaching limit", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 20000,
      });

      const result = await engine.validateOrder({
        symbol: "AAPL",
        side: "buy",
        type: "market",
        quantity: 100,
        estimatedPrice: 180,
      });

      expect(result.approved).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it("should reject order exceeding exposure limit", async () => {
      await engine.setLimit({
        type: "MAX_EXPOSURE",
        scope: "global",
        value: 50000,
      });

      const result = await engine.validateOrder({
        symbol: "AAPL",
        side: "buy",
        type: "market",
        quantity: 500,
        estimatedPrice: 150,
      });

      expect(result.approved).toBe(false);
      expect(result.reason).toBe("Exposure exceeds maximum allowed");
    });
  });

  describe("Risk Limits", () => {
    it("should set and retrieve risk limit", async () => {
      const created = await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 100000,
      });

      expect(created.id).toBeDefined();
      expect(created.type).toBe("MAX_POSITION_SIZE");
      expect(created.value).toBe(100000);

      const retrieved = await engine.getLimit(created.id);
      expect(retrieved.id).toBe(created.id);
    });

    it("should list limits", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 100000,
      });
      await engine.setLimit({
        type: "MAX_DRAWDOWN",
        scope: "global",
        value: 0.2,
      });

      const limits = await engine.listLimits();
      expect(limits).toHaveLength(2);
    });

    it("should throw error for non-existent limit", async () => {
      await expect(engine.getLimit("non-existent")).rejects.toThrow("Risk limit not found");
    });
  });

  describe("Alerts", () => {
    it("should create and retrieve alerts", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 10000,
      });

      await engine.validateOrder({
        symbol: "AAPL",
        side: "buy",
        type: "market",
        quantity: 100,
        estimatedPrice: 150,
      });

      const alerts = await engine.getAlerts();
      expect(alerts.length).toBeGreaterThan(0);
    });

    it("should acknowledge alert", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 10000,
      });

      await engine.validateOrder({
        symbol: "AAPL",
        side: "buy",
        type: "market",
        quantity: 100,
        estimatedPrice: 150,
      });

      const alerts = await engine.getAlerts();
      const acknowledged = await engine.acknowledgeAlert(alerts[0].id, "user-1");
      expect(acknowledged.acknowledged).toBe(true);
      expect(acknowledged.acknowledgedBy).toBe("user-1");
    });
  });

  describe("Report", () => {
    it("should generate risk report", async () => {
      await engine.setLimit({
        type: "MAX_POSITION_SIZE",
        scope: "global",
        value: 100000,
      });

      const report = await engine.getReport();
      expect(report.generatedAt).toBeDefined();
      expect(report.activeLimits).toBe(1);
    });
  });
});
