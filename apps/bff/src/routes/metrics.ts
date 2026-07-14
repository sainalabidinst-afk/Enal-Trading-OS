import { Router, Request, Response } from "express";
import { metrics } from "@enaltrading/metrics";

const router = Router();

router.get("/metrics", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/plain; version=0.0.4");
  res.send(metrics.toPrometheusFormat());
});

export { router as metricsRoutes };
