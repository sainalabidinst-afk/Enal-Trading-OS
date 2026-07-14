import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:trading" });

const router = Router();

router.post("/orders", async (req: Request, res: Response) => {
  try {
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/place-order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Trace-Id": req.headers["x-trace-id"] as string,
      },
      body: JSON.stringify(req.body),
    });
    const data = await engineResponse.json();
    res.status(engineResponse.status).json(data);
  } catch (error) {
    logger.error("Failed to place order", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

router.get("/orders", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/orders`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch orders", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

router.post("/orders/:orderId/cancel", async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/execution/cancel-order/${orderId}`, {
      method: "POST",
      headers: { "X-Trace-Id": req.headers["x-trace-id"] as string },
    });
    const data = await engineResponse.json();
    res.status(engineResponse.status).json(data);
  } catch (error) {
    logger.error("Failed to cancel order", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Execution engine unavailable" } });
  }
});

export { router as tradingRoutes };
