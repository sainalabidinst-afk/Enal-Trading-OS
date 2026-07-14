import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:automation" });

const router = Router();

router.get("/strategies", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/automation/strategies`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch strategies", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Automation engine unavailable" } });
  }
});

router.post("/strategies/:strategyId/start", async (req: Request, res: Response) => {
  try {
    const { strategyId } = req.params;
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/automation/strategies/${strategyId}/start`, {
      method: "POST",
      headers: { "X-Trace-Id": req.headers["x-trace-id"] as string },
    });
    const data = await engineResponse.json();
    res.status(engineResponse.status).json(data);
  } catch (error) {
    logger.error("Failed to start strategy", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Automation engine unavailable" } });
  }
});

router.post("/strategies/:strategyId/stop", async (req: Request, res: Response) => {
  try {
    const { strategyId } = req.params;
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/automation/strategies/${strategyId}/stop`, {
      method: "POST",
      headers: { "X-Trace-Id": req.headers["x-trace-id"] as string },
    });
    const data = await engineResponse.json();
    res.status(engineResponse.status).json(data);
  } catch (error) {
    logger.error("Failed to stop strategy", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Automation engine unavailable" } });
  }
});

export { router as automationRoutes };
