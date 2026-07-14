import { Router } from "express";
import { MarketEngine } from "./engine";
import { CreateSymbolSchema, UpdateSymbolSchema } from "./schemas";
import { OHLCImportSchema } from "./ohlc-schemas";
import { TickImportSchema } from "./tick-schemas";

const router = Router();
const engine = new MarketEngine({
  publish: async (event: any) => {
    console.log("[EventBus] Published:", event.type, event.payload);
  },
  subscribe: (type: any, handler: any) => {
    console.log(`[EventBus] Subscribed to: ${type}`);
    return Promise.resolve(() => {});
  },
} as any);

// Initialize engine
engine.initialize().catch(console.error);

// Health endpoint
router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "market", version: "1.0.0" });
});

// Symbol endpoints
router.post("/symbols", async (req, res) => {
  try {
    const validated = CreateSymbolSchema.parse(req.body);
    const result = await engine.createSymbol(validated);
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
      error: { code: "SYMBOL_CREATION_FAILED", message: error.message },
    });
  }
});

router.get("/symbols", async (req, res) => {
  try {
    const result = await engine.listSymbols(req.query);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SYMBOLS_LIST_FAILED", message: error.message },
    });
  }
});

router.get("/symbols/:id", async (req, res) => {
  try {
    const result = await engine.getSymbol(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(404).json({
      success: false,
      error: { code: "SYMBOL_NOT_FOUND", message: error.message },
    });
  }
});

router.put("/symbols/:id", async (req, res) => {
  try {
    const validated = UpdateSymbolSchema.parse(req.body);
    const result = await engine.updateSymbol(req.params.id, validated);
    res.json({ success: true, data: result });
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
      error: { code: "SYMBOL_UPDATE_FAILED", message: error.message },
    });
  }
});

router.delete("/symbols/:id", async (req, res) => {
  try {
    await engine.deleteSymbol(req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SYMBOL_DELETION_FAILED", message: error.message },
    });
  }
});

// OHLC endpoints
router.post("/ohlc/import", async (req, res) => {
  try {
    const validated = OHLCImportSchema.parse(req.body);
    const result = await engine.importOHLC(validated);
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
      error: { code: "OHLC_IMPORT_FAILED", message: error.message },
    });
  }
});

router.get("/symbols/:symbolId/ohlc", async (req, res) => {
  try {
    const result = await engine.getOHLC({
      symbolId: req.params.symbolId,
      timeframe: req.query.timeframe as any,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "OHLC_FETCH_FAILED", message: error.message },
    });
  }
});

router.get("/symbols/:symbolId/ohlc/latest", async (req, res) => {
  try {
    const result = await engine.getLatestOHLC(req.params.symbolId, (req.query.timeframe as string) || "1h");
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "OHLC_FETCH_FAILED", message: error.message },
    });
  }
});

// Tick endpoints
router.post("/ticks/import", async (req, res) => {
  try {
    const validated = TickImportSchema.parse(req.body);
    const result = await engine.importTicks(validated);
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
      error: { code: "TICKS_IMPORT_FAILED", message: error.message },
    });
  }
});

router.get("/symbols/:symbolId/ticks", async (req, res) => {
  try {
    const result = await engine.getTicks({
      symbolId: req.params.symbolId,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "TICKS_FETCH_FAILED", message: error.message },
    });
  }
});

// OrderBook endpoints
router.get("/symbols/:symbolId/orderbook", async (req, res) => {
  try {
    const depth = req.query.depth ? parseInt(req.query.depth as string) : undefined;
    const result = await engine.getOrderBook(req.params.symbolId, depth);
    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: "ORDERBOOK_NOT_FOUND", message: "OrderBook not found for symbol" },
      });
      return;
    }
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDERBOOK_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/symbols/:symbolId/orderbook", async (req, res) => {
  try {
    const { bids, asks } = req.body;
    const result = await engine.updateOrderBook(req.params.symbolId, bids, asks);
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDERBOOK_UPDATE_FAILED", message: error.message },
    });
  }
});

// Indicators endpoints
router.get("/symbols/:symbolId/indicators", async (req, res) => {
  try {
    const indicators = (req.query.indicators as string)?.split(",") || ["SMA_20", "RSI"];
    const timeframe = (req.query.timeframe as string) || "1h";
    const result = await engine.getIndicators(req.params.symbolId, indicators, timeframe);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "INDICATORS_FETCH_FAILED", message: error.message },
    });
  }
});

// Pattern Detection endpoints
router.get("/symbols/:symbolId/patterns", async (req, res) => {
  try {
    const timeframe = (req.query.timeframe as string) || "1h";
    const result = await engine.detectPatterns(req.params.symbolId, timeframe);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PATTERN_DETECTION_FAILED", message: error.message },
    });
  }
});

// Volatility endpoints
router.get("/symbols/:symbolId/volatility", async (req, res) => {
  try {
    const timeframe = (req.query.timeframe as string) || "1h";
    const result = await engine.getVolatility(req.params.symbolId, timeframe);
    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: "VOLATILITY_NOT_FOUND", message: "Volatility data not found" },
      });
      return;
    }
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "VOLATILITY_FETCH_FAILED", message: error.message },
    });
  }
});

// Market State endpoints
router.get("/symbols/:symbolId/state", async (req, res) => {
  try {
    const result = await engine.getMarketState(req.params.symbolId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "MARKET_STATE_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/symbols/:symbolId/state", async (req, res) => {
  try {
    const { state } = req.body;
    const result = await engine.setMarketState(req.params.symbolId, state);
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "MARKET_STATE_UPDATE_FAILED", message: error.message },
    });
  }
});

router.get("/symbols/:symbolId/is-open", async (req, res) => {
  try {
    const isOpen = await engine.isMarketOpen(req.params.symbolId);
    res.json({ success: true, data: { isOpen } });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "MARKET_STATE_CHECK_FAILED", message: error.message },
    });
  }
});

export { router as marketRoutes };
