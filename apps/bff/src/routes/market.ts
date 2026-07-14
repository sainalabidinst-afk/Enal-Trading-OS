import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:market" });

const router = Router();

router.get("/symbols", async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/market/symbols`, {
      headers: { "X-Trace-Id": _req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch symbols", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Market engine unavailable" } });
  }
});

router.get("/symbols/:symbol/ohlc", async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { timeframe = "1h", limit = "100" } = req.query;
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/market/symbol/${symbol}/ohlc?timeframe=${timeframe}&limit=${limit}`, {
      headers: { "X-Trace-Id": req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch OHLC", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Market engine unavailable" } });
  }
});

router.get("/symbols/:symbol/orderbook", async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { depth = "10" } = req.query;
    const response = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/market/symbol/${symbol}/orderbook?depth=${depth}`, {
      headers: { "X-Trace-Id": req.headers["x-trace-id"] as string },
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    logger.error("Failed to fetch orderbook", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "Market engine unavailable" } });
  }
});

export { router as marketRoutes };
