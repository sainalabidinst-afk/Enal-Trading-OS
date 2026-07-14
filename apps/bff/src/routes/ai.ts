import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:ai" });

const router = Router();

router.post("/analyze", async (req: Request, res: Response) => {
  try {
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/analyze`, {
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
    logger.error("Failed to analyze", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

router.post("/plan", async (req: Request, res: Response) => {
  try {
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/plan`, {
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
    logger.error("Failed to generate plan", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

router.post("/explain", async (req: Request, res: Response) => {
  try {
    const engineResponse = await fetch(`${process.env.ENGINE_API_URL || "http://localhost:3001"}/api/v1/engines/ai/explain`, {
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
    logger.error("Failed to explain recommendation", { error });
    res.status(503).json({ success: false, error: { code: "ENGINE_UNAVAILABLE", message: "AI engine unavailable" } });
  }
});

export { router as aiRoutes };
