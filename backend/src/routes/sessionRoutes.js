import { Router } from "express";
import {
  createSession,
  getSessionMetrics,
  querySchemeKnowledge,
} from "../controllers/sessionController.js";

const router = Router();

router.post("/", createSession);
router.get("/:sessionId/metrics", getSessionMetrics);
router.post("/search", querySchemeKnowledge);

export default router;

