/**
 * Enal Trading OS — Backend for Frontend (BFF)
 *
 * Aggregates data from multiple engines for frontend consumption.
 * Provides unified API for institutional workspace.
 */

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createLogger } from "@enaltrading/logger";
import { rateLimit } from "@enaltrading/security";

const logger = createLogger({ name: "bff" });

const app = express();
const PORT = process.env.BFF_PORT || 3002;

app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(rateLimit);

app.use((_req, res, next) => {
  const traceId = _req.headers["x-trace-id"] || `trace-${Date.now()}`;
  (_req as any).traceId = traceId;
  res.setHeader("X-Trace-Id", traceId as string);
  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "healthy", service: "bff", version: "1.0.0" });
});

app.get("/api/v1/workspace/dashboard", async (_req, res) => {
  res.json({
    marketIntelligence: null,
    portfolio: null,
    risk: null,
    ai: null,
    timestamp: new Date(),
  });
});

app.get("/api/v1/workspace/market", async (_req, res) => {
  res.json({
    symbols: [],
    watchlist: [],
    marketState: null,
    regime: null,
    timestamp: new Date(),
  });
});

app.get("/api/v1/workspace/portfolio", async (_req, res) => {
  res.json({
    summary: null,
    positions: [],
    pnl: null,
    allocation: null,
    timestamp: new Date(),
  });
});

app.get("/api/v1/workspace/risk", async (_req, res) => {
  res.json({
    limits: [],
    exposure: null,
    alerts: [],
    report: null,
    timestamp: new Date(),
  });
});

app.get("/api/v1/workspace/ai", async (_req, res) => {
  res.json({
    analysis: null,
    signals: [],
    recommendations: [],
    timestamp: new Date(),
  });
});

app.post("/api/v1/workspace/ai/chat", async (req, res) => {
  const { message } = req.body;
  res.json({
    response: `AI response to: ${message}`,
    timestamp: new Date(),
  });
});

app.use((_req, res) => {
  res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.listen(PORT, () => {
  logger.info("BFF started", { port: PORT, env: process.env.NODE_ENV || "development" });
});
