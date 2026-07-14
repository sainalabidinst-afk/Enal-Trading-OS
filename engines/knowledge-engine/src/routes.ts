import { Router } from "express";
import { KnowledgeEngine } from "./engine";

const router = Router();
const engine = new KnowledgeEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "knowledge", version: "1.0.0" });
});

router.post("/patterns", async (req, res) => {
  try {
    const result = await engine.createPattern(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PATTERN_CREATION_FAILED", message: error.message },
    });
  }
});

router.get("/patterns", async (req, res) => {
  try {
    const result = await engine.listPatterns();
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PATTERNS_LIST_FAILED", message: error.message },
    });
  }
});

router.get("/patterns/search", async (req, res) => {
  try {
    const result = await engine.searchPatterns(req.query.q as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PATTERN_SEARCH_FAILED", message: error.message },
    });
  }
});

router.post("/strategies", async (req, res) => {
  try {
    const result = await engine.createStrategy(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGY_CREATION_FAILED", message: error.message },
    });
  }
});

router.get("/search", async (req, res) => {
  try {
    const result = await engine.search(req.query.q as string);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "KNOWLEDGE_SEARCH_FAILED", message: error.message },
    });
  }
});

export { router as knowledgeRoutes };
