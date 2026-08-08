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
import { getTraceId } from "./lib/http";

const logger = createLogger({ name: "bff" });
const app = express();
const PORT = process.env.BFF_PORT || 3000;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  const traceId = getTraceId(req);
  (req as { traceId?: string }).traceId = traceId;
  res.setHeader("X-Trace-Id", traceId);
  setCurrentTraceId(traceId);
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  (req as { startTime?: number }).startTime = start;
  res.on("finish", () => {
    const duration = Date.now() - start;
    const traceId = (req as { traceId?: string }).traceId || "unknown";
    logger.info(`${req.method} ${req.path}`, {
      traceId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: duration,
    });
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
