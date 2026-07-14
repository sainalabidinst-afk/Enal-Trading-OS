import { Router } from "express";
import { OrchestratorEngine } from "./engine";

const router = Router();
const engine = new OrchestratorEngine();

router.get("/health", (req, res) => {
  res.json({ status: "healthy", engine: "orchestrator", version: "1.0.0" });
});

router.post("/sagas", async (req, res) => {
  try {
    const result = await engine.startSaga(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SAGA_START_FAILED", message: error.message },
    });
  }
});

router.get("/sagas/:id", async (req, res) => {
  try {
    const result = await engine.getSaga(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SAGA_FETCH_FAILED", message: error.message },
    });
  }
});

router.post("/sagas/:id/retry", async (req, res) => {
  try {
    const result = await engine.retrySagaStep(
      req.params.id,
      req.body.stepIndex
    );
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SAGA_RETRY_FAILED", message: error.message },
    });
  }
});

router.post("/sagas/:id/compensate", async (req, res) => {
  try {
    const result = await engine.compensateSaga(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "SAGA_COMPENSATION_FAILED", message: error.message },
    });
  }
});

router.post("/workflows", async (req, res) => {
  try {
    const result = await engine.orchestrateWorkflow(req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: "WORKFLOW_ORCHESTRATION_FAILED", message: error.message },
    });
  }
});

export { router as orchestratorRoutes };
