import { Router } from "express";
import { AutomationEngine } from "./engine";

const router = Router();
const engine = new AutomationEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "automation", version: "1.0.0" });
});

router.post("/strategies", async (req, res) => {
  try {
    const result = await engine.createStrategy(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGY_CREATION_FAILED", message: error.message },
    });
  }
});

router.post("/strategies/:id/start", async (req, res) => {
  try {
    const result = await engine.startStrategy(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGY_START_FAILED", message: error.message },
    });
  }
});

router.post("/strategies/:id/stop", async (req, res) => {
  try {
    const result = await engine.stopStrategy(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGY_STOP_FAILED", message: error.message },
    });
  }
});

router.get("/strategies", async (req, res) => {
  try {
    const result = await engine.listStrategies();
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGIES_LIST_FAILED", message: error.message },
    });
  }
});

router.post("/workflows", async (req, res) => {
  try {
    const result = await engine.createWorkflow(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "WORKFLOW_CREATION_FAILED", message: error.message },
    });
  }
});

router.post("/workflows/:id/start", async (req, res) => {
  try {
    const result = await engine.startWorkflow(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "WORKFLOW_START_FAILED", message: error.message },
    });
  }
});

export { router as automationRoutes };
