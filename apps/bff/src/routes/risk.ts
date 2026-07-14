import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:risk" });

const router = Router();

router.get("/limits", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/risk/limits`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch risk limits", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Risk engine unavailable" } });
  }
});

router.get("/exposure", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/risk/exposure`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch exposure", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Risk engine unavailable" } });
  }
});

router.get("/alerts", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/risk/alerts`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch risk alerts", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Risk engine unavailable" } });
  }
});

export { router as riskRoutes };
