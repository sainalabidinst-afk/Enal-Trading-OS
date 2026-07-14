import { Router } from "express";
import { z } from "zod";
import { RiskEngine } from "./engine";

const router = Router();
const engine = new RiskEngine({
  publish: async (event: any) => {
    console.log("[EventBus] Published:", event.type, event.payload);
  },
  subscribe: (type: any, handler: any) => {
    console.log(`[EventBus] Subscribed to: ${type}`);
    return Promise.resolve(() => {});
  },
} as any);

engine.initialize().catch(console.error);

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "risk", version: "1.0.0" });
});

const ValidateOrderSchema = z.object({
  symbol: z.string().min(1),
  side: z.enum(["buy", "sell"]),
  type: z.string().min(1),
  quantity: z.number().positive(),
  estimatedPrice: z.number().positive(),
  strategyId: z.string().optional(),
});

const SetLimitSchema = z.object({
  type: z.enum(["MAX_POSITION_SIZE", "MAX_DRAWDOWN", "DAILY_LOSS", "MAX_EXPOSURE"]),
  scope: z.enum(["global", "symbol", "sector", "assetClass", "portfolio"]),
  symbol: z.string().optional(),
  sector: z.string().optional(),
  assetClass: z.string().optional(),
  portfolioId: z.string().optional(),
  value: z.number().positive(),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional(),
});

router.post("/validate-order", async (req, res) => {
  try {
    const validated = ValidateOrderSchema.parse(req.body);
    const result = await engine.validateOrder(validated);
    res.json({ success: true, data: result });
  } catch (error: any) {
    if (error.name === "ZodError") {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: { code: "VALIDATION_FAILED", message: error.message },
    });
  }
});

router.post("/limits", async (req, res) => {
  try {
    const validated = SetLimitSchema.parse(req.body);
    const result = await engine.setLimit(validated);
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    if (error.name === "ZodError") {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: { code: "LIMIT_SET_FAILED", message: error.message },
    });
  }
});

router.get("/limits/:id", async (req, res) => {
  try {
    const result = await engine.getLimit(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(404).json({
      success: false,
      error: { code: "LIMIT_NOT_FOUND", message: error.message },
    });
  }
});

router.get("/limits", async (req, res) => {
  try {
    const result = await engine.listLimits(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "LIMITS_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/exposure", async (req, res) => {
  try {
    const result = await engine.getExposure(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "EXPOSURE_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/alerts", async (req, res) => {
  try {
    const result = await engine.getAlerts(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ALERTS_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/alerts/:id/acknowledge", async (req, res) => {
  try {
    const result = await engine.acknowledgeAlert(req.params.id, req.body.userId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ALERT_ACK_FAILED", message: error.message },
    });
  }
});

router.get("/report", async (req, res) => {
  try {
    const result = await engine.getReport(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "REPORT_FETCH_FAILED", message: error.message },
    });
  }
});

export { router as riskRoutes };
