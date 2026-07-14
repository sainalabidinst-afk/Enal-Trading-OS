import { Router } from "express";
import { ExecutionEngine } from "./engine";

const router = Router();
const engine = new ExecutionEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "execution", version: "1.0.0" });
});

router.post("/orders", async (req, res) => {
  try {
    const result = await engine.placeOrder(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDER_PLACEMENT_FAILED", message: error.message },
    });
  }
});

router.get("/orders/:id", async (req, res) => {
  try {
    const result = await engine.getOrder(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDER_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/orders/:id/cancel", async (req, res) => {
  try {
    const result = await engine.cancelOrder(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDER_CANCEL_FAILED", message: error.message },
    });
  }
});

router.get("/orders", async (req, res) => {
  try {
    const result = await engine.listOrders();
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ORDERS_LIST_FAILED", message: error.message },
    });
  }
});

router.get("/orders/:id/fills", async (req, res) => {
  try {
    const result = await engine.getFills(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "FILLS_FETCH_FAILED", message: error.message },
    });
  }
});

export { router as executionRoutes };
