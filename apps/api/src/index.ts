import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createLogger } from "@enaltrading/logger";
import { executionRoutes } from "@enaltrading/engines/execution-engine";
import { marketRoutes } from "@enaltrading/engines/market-engine";
import { portfolioRoutes } from "@enaltrading/engines/portfolio-engine";
import { riskRoutes } from "@enaltrading/engines/risk-engine";
import { automationRoutes } from "@enaltrading/engines/automation-engine";
import { orchestratorRoutes } from "@enaltrading/engines/orchestrator-engine";
import { aiRoutes } from "@enaltrading/engines/ai-engine";
import { memoryRoutes } from "@enaltrading/engines/memory-engine";
import { knowledgeRoutes } from "@enaltrading/engines/knowledge-engine";
import { analyticsRoutes } from "@enaltrading/engines/analytics-engine";

const logger = createLogger({ name: "api-gateway" });
const app = express();
const PORT = process.env.API_GATEWAY_PORT || 3001;

app.use(cors());
app.use(helmet());
app.use(express.json());

app.use((_req, res, next) => {
  const traceId = _req.headers["x-trace-id"] || `trace-${Date.now()}`;
  (_req as any).traceId = traceId;
  res.setHeader("X-Trace-Id", traceId as string);
  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "healthy", service: "api-gateway", version: "1.0.0", timestamp: new Date().toISOString() });
});

app.get("/ready", async (_req, res) => {
  const checks = {
    apiGateway: { status: "healthy" },
    engines: {} as Record<string, { status: string; error?: string }>,
  };

  const engineChecks = [
    { name: "execution", router: executionRoutes },
    { name: "market", router: marketRoutes },
    { name: "portfolio", router: portfolioRoutes },
    { name: "risk", router: riskRoutes },
    { name: "automation", router: automationRoutes },
    { name: "orchestrator", router: orchestratorRoutes },
    { name: "ai", router: aiRoutes },
    { name: "memory", router: memoryRoutes },
    { name: "knowledge", router: knowledgeRoutes },
    { name: "analytics", router: analyticsRoutes },
  ];

  for (const engine of engineChecks) {
    try {
      checks.engines[engine.name] = { status: "loaded" };
    } catch (error: any) {
      checks.engines[engine.name] = { status: "error", error: error.message };
    }
  }

  const allHealthy = Object.values(checks.engines).every((e) => e.status === "loaded");
  const status = allHealthy ? "ready" : "not_ready";
  const statusCode = allHealthy ? 200 : 503;

  res.status(statusCode).json({ status, checks, timestamp: new Date().toISOString() });
});

app.get("/live", (_req, res) => {
  res.json({ status: "alive", service: "api-gateway", timestamp: new Date().toISOString() });
});

app.use("/api/v1/engines/execution", executionRoutes);
app.use("/api/v1/engines/market", marketRoutes);
app.use("/api/v1/engines/portfolio", portfolioRoutes);
app.use("/api/v1/engines/risk", riskRoutes);
app.use("/api/v1/engines/automation", automationRoutes);
app.use("/api/v1/engines/orchestrator", orchestratorRoutes);
app.use("/api/v1/engines/ai", aiRoutes);
app.use("/api/v1/engines/memory", memoryRoutes);
app.use("/api/v1/engines/knowledge", knowledgeRoutes);
app.use("/api/v1/engines/analytics", analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.listen(PORT, () => {
  logger.info("API Gateway started", { port: PORT, env: process.env.NODE_ENV || "development" });
});
