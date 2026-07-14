import { Router } from "express";
import { AIEngine } from "./engine";

const router = Router();
const engine = new AIEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "ai", version: "1.0.0" });
});

router.post("/analyze", async (req, res) => {
  try {
    const result = await engine.analyze(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "ANALYSIS_FAILED", message: error.message },
    });
  }
});

router.post("/predict", async (req, res) => {
  try {
    const result = await engine.predict(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PREDICTION_FAILED", message: error.message },
    });
  }
});

router.post("/plan", async (req, res) => {
  try {
    const result = await engine.plan(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "PLANNING_FAILED", message: error.message },
    });
  }
});

router.post("/reflect", async (req, res) => {
  try {
    const result = await engine.reflect(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "REFLECTION_FAILED", message: error.message },
    });
  }
});

router.post("/sentiment", async (req, res) => {
  try {
    const result = await engine.analyzeSentiment(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SENTIMENT_ANALYSIS_FAILED", message: error.message },
    });
  }
});

router.post("/context", async (req, res) => {
  try {
    const result = await engine.buildContext(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "CONTEXT_BUILD_FAILED", message: error.message },
    });
  }
});

router.post("/explain", async (req, res) => {
  try {
    const result = await engine.explain(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "EXPLANATION_FAILED", message: error.message },
    });
  }
});

router.post("/workflow/execute", async (req, res) => {
  try {
    const result = await engine.executeWorkflow(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "WORKFLOW_EXECUTION_FAILED", message: error.message },
    });
  }
});

router.post("/fundamentals/analyze", async (req, res) => {
  try {
    const result = await engine.analyzeFundamentals(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "FUNDAMENTAL_ANALYSIS_FAILED", message: error.message },
    });
  }
});

router.post("/news/summarize", async (req, res) => {
  try {
    const result = await engine.summarizeNews(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "NEWS_SUMMARIZATION_FAILED", message: error.message },
    });
  }
});

router.post("/strategy/optimize", async (req, res) => {
  try {
    const result = await engine.optimizeStrategy(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "STRATEGY_OPTIMIZATION_FAILED", message: error.message },
    });
  }
});

router.post("/risk/recommend", async (req, res) => {
  try {
    const result = await engine.recommendRiskAdjustments(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "RISK_RECOMMENDATION_FAILED", message: error.message },
    });
  }
});

export { router as aiRoutes };
