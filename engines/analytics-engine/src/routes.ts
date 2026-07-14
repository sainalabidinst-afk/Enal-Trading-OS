import { Router } from "express";
import { AnalyticsEngine } from "./engine";

const router = Router();
const engine = new AnalyticsEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "analytics", version: "1.0.0" });
});

router.get("/performance", async (req, res) => {
  try {
    const result = await engine.getPerformance(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PERFORMANCE_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/trade-analytics", async (req, res) => {
  try {
    const result = await engine.getTradeAnalytics(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "TRADE_ANALYTICS_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/backtest", async (req, res) => {
  try {
    const result = await engine.runBacktest(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "BACKTEST_FAILED", message: error.message },
    });
  }
});

router.post("/reports", async (req, res) => {
  try {
    const result = await engine.generateReport(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "REPORT_GENERATION_FAILED", message: error.message },
    });
  }
});

export { router as analyticsRoutes };
