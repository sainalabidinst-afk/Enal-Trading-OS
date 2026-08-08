import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";
import { proxyJsonResponse } from "../lib/http";

const logger = createLogger({ name: "bff:routes:trading" });

const router = Router();

router.post("/orders", async (req: Request, res: Response) => {
  try {
    await proxyJsonResponse(req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/place-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
  } catch (error) {
    logger.error("Failed to place order", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

router.get("/orders", async (_req: Request, res: Response) => {
  try {
    await proxyJsonResponse(_req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/orders`);
  } catch (error) {
    logger.error("Failed to fetch orders", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

router.post("/orders/:orderId/cancel", async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    await proxyJsonResponse(req, res, `${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/cancel-order/${orderId}`, {
      method: "POST",
    });
  } catch (error) {
    logger.error("Failed to cancel order", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

export { router as tradingRoutes };
