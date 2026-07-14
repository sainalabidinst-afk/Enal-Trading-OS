import { Router, Request, Response } from "express";
import { createLogger } from "@enaltrading/logger";

const logger = createLogger({ name: "bff:routes:health" });

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "healthy",
    service: "bff",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

router.get("/ready", async (_req: Request, res: Response) => {
  const checks = {
    bff: { status: "healthy" },
    engines: {} as Record<string, { status: string; error?: string }>,
    database: { status: "unknown" as string },
    redis: { status: "unknown" as string },
  };

  const engineUrls = [
    { name: "execution", url: process.env.EXECUTION_ENGINE_URL || "http://localhost:3001/api/v1/engines/execution/health" },
    { name: "market", url: process.env.MARKET_ENGINE_URL || "http://localhost:3001/api/v1/engines/market/health" },
    { name: "portfolio", url: process.env.PORTFOLIO_ENGINE_URL || "http://localhost:3001/api/v1/engines/portfolio/health" },
    { name: "risk", url: process.env.RISK_ENGINE_URL || "http://localhost:3001/api/v1/engines/risk/health" },
    { name: "automation", url: process.env.AUTOMATION_ENGINE_URL || "http://localhost:3001/api/v1/engines/automation/health" },
    { name: "orchestrator", url: process.env.ORCHESTRATOR_ENGINE_URL || "http://localhost:3001/api/v1/engines/orchestrator/health" },
    { name: "ai", url: process.env.AI_ENGINE_URL || "http://localhost:3001/api/v1/engines/ai/health" },
  ];

  for (const engine of engineUrls) {
    try {
      const response = await fetch(engine.url, { signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        checks.engines[engine.name] = { status: "healthy" };
      } else {
        checks.engines[engine.name] = { status: "unhealthy", error: `HTTP ${response.status}` };
      }
    } catch (error: any) {
      checks.engines[engine.name] = { status: "unhealthy", error: error.message };
    }
  }

  const engineHealthy = Object.values(checks.engines).every((e) => e.status === "healthy");
  const allHealthy = engineHealthy;

  const status = allHealthy ? "ready" : "not_ready";
  const statusCode = allHealthy ? 200 : 503;

  logger.info("Readiness check", { status, engineCount: engineUrls.length, healthyEngines: Object.values(checks.engines).filter((e) => e.status === "healthy").length });

  res.status(statusCode).json({
    status,
    checks,
    timestamp: new Date().toISOString(),
  });
});

router.get("/live", (_req: Request, res: Response) => {
  res.json({
    status: "alive",
    service: "bff",
    timestamp: new Date().toISOString(),
  });
});

export { router as healthRoutes };
