import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";
import { proxyJsonResponse } from "../lib/http";

const logger = createLogger({ name: "bff:routes:ai" });

const router = Router();

router.post("/analyze", async (req: Request, res: Response) => {
  try {
    await proxyJsonResponse(req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
    });
  } catch (error) {
    logger.error("Failed to analyze", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

router.post("/plan", async (req: Request, res: Response) => {
  try {
    await proxyJsonResponse(req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/plan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
    });
  } catch (error) {
    logger.error("Failed to generate plan", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

router.post("/explain", async (req: Request, res: Response) => {
  try {
    await proxyJsonResponse(req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/explain`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
    });
  } catch (error) {
    logger.error("Failed to explain recommendation", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

export { router as aiRoutes };
