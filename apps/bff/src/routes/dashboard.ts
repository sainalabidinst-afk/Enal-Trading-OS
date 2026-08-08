import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";
import { proxyJsonResponse } from "../lib/http";

const logger = createLogger({ name: "bff:routes:dashboard" });

const router = Router();

router.get("/summary", async (_req: Request, res: Response) => {
  try {
    await proxyJsonResponse(_req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/portfolio/summary`);
  } catch (error) {
    logger.error("Failed to fetch dashboard summary", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Portfolio engine unavailable" } });
  }
});

export { router as dashboardRoutes };
