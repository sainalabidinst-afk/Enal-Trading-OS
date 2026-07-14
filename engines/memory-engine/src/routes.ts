import { Router } from "express";
import { MemoryEngine } from "./engine";

const router = Router();
const engine = new MemoryEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "memory", version: "1.0.0" });
});

router.post("/sessions", async (req, res) => {
  try {
    const result = await engine.createSession(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SESSION_CREATION_FAILED", message: error.message },
    });
  }
});

router.get("/sessions/:id", async (req, res) => {
  try {
    const result = await engine.getSession(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SESSION_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/episodes", async (req, res) => {
  try {
    const result = await engine.createEpisode(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "EPISODE_CREATION_FAILED", message: error.message },
    });
  }
});

router.post("/search", async (req, res) => {
  try {
    const result = await engine.search(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "MEMORY_SEARCH_FAILED", message: error.message },
    });
  }
});

router.post("/knowledge", async (req, res) => {
  try {
    const result = await engine.createKnowledge(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "KNOWLEDGE_CREATION_FAILED", message: error.message },
    });
  }
});

export { router as memoryRoutes };
