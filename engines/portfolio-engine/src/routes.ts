import { Router } from "express";
import { z } from "zod";
import { PortfolioEngine } from "./engine";

const router = Router();
const engine = new PortfolioEngine({
  publish: async (event: any) => {
    console.log("[EventBus] Published:", event.type, event.payload);
  },
  subscribe: (type: any, handler: any) => {
    console.log(`[EventBus] Subscribed to: ${type}`);
    return Promise.resolve(() => {});
  },
} as any);

engine.initialize().catch(console.error);

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "portfolio", version: "1.0.0" });
});

const CreatePortfolioSchema = z.object({
  name: z.string().min(1).max(255),
  ownerId: z.string().min(1),
  cash: z.number().nonnegative().default(0),
  currency: z.string().length(3).default("USD"),
  metadata: z.record(z.unknown()).default({}),
});

const CreatePositionSchema = z.object({
  portfolioId: z.string().min(1),
  symbolId: z.string().min(1),
  side: z.enum(["long", "short"]),
  quantity: z.number().positive(),
  price: z.number(),
  metadata: z.record(z.unknown()).default({}),
});

router.post("/portfolios", async (req, res) => {
  try {
    const validated = CreatePortfolioSchema.parse(req.body);
    const result = await engine.createPortfolio(validated);
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    if (error.name === "ZodError") {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: { code: "PORTFOLIO_CREATION_FAILED", message: error.message },
    });
  }
});

router.get("/portfolios/:id", async (req, res) => {
  try {
    const result = await engine.getPortfolio(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(404).json({
      success: false,
      error: { code: "PORTFOLIO_NOT_FOUND", message: error.message },
    });
  }
});

router.get("/portfolios", async (req, res) => {
  try {
    const result = await engine.listPortfolios(req.query.ownerId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PORTFOLIO_LIST_FAILED", message: error.message },
    });
  }
});

router.get("/summary", async (req, res) => {
  try {
    const result = await engine.getSummary(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SUMMARY_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/positions", async (req, res) => {
  try {
    const validated = CreatePositionSchema.parse(req.body);
    const result = await engine.openPosition(validated);
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    if (error.name === "ZodError") {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: { code: "POSITION_OPEN_FAILED", message: error.message },
    });
  }
});

router.get("/positions", async (req, res) => {
  try {
    const result = await engine.listPositions(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "POSITIONS_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/positions/:id/close", async (req, res) => {
  try {
    const result = await engine.closePosition(req.params.id, req.body.closePrice as number);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "POSITION_CLOSE_FAILED", message: error.message },
    });
  }
});

router.get("/pnl", async (req, res) => {
  try {
    const result = await engine.getPnL(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PNL_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/allocation", async (req, res) => {
  try {
    const result = await engine.getAllocation(req.query.portfolioId as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ALLOCATION_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/metrics", async (req, res) => {
  try {
    const result = await engine.getMetrics(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "METRICS_FETCH_FAILED", message: error.message },
    });
  }
});

export { router as portfolioRoutes };
