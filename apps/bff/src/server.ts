import express from "express";
import cors from "cors";
import { createLogger, setCurrentTraceId } from "@enaltrading/logger";
import { healthRoutes } from "./routes/health";
import { metricsRoutes } from "./routes/metrics";
import { dashboardRoutes } from "./routes/dashboard";
import { marketRoutes } from "./routes/market";
import { portfolioRoutes } from "./routes/portfolio";
import { tradingRoutes } from "./routes/trading";
import { riskRoutes } from "./routes/risk";
import { automationRoutes } from "./routes/automation";
import { aiRoutes } from "./routes/ai";

const logger = createLogger({ name: "bff" });
const app = express();
const PORT = process.env.BFF_PORT || 3000;

app.use(cors());
app.use(express.json());

app.use((_req, res, next) => {
  const traceId = _req.headers["x-trace-id"] || `trace-${Date.now()}`;
  (_req as any).traceId = traceId;
  res.setHeader("X-Trace-Id", traceId as string);
  setCurrentTraceId(traceId as string);
  next();
});

app.use((_req, _res, next) => {
  const start = Date.now();
  (_req as any).startTime = start;
  next();
});

app.use((_req, res, next) => {
  const start = (_req as any).startTime || Date.now();
  const duration = Date.now() - start;
  const traceId = (_req as any).traceId || "unknown";
  logger.info(`${_req.method} ${_req.path}`, {
    traceId,
    method: _req.method,
    path: _req.path,
    status: res.statusCode,
    durationMs: duration,
  });
  next();
});

app.use("/api/v1/health", healthRoutes);
app.use("/metrics", metricsRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/market", marketRoutes);
app.use("/api/v1/portfolio", portfolioRoutes);
app.use("/api/v1/trading", tradingRoutes);
app.use("/api/v1/risk", riskRoutes);
app.use("/api/v1/automation", automationRoutes);
app.use("/api/v1/ai", aiRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.listen(PORT, () => {
  logger.info("BFF started", { port: PORT, env: process.env.NODE_ENV || "development" });
});
