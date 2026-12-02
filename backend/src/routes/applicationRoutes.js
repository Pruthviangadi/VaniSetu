import { Router } from "express";
import {
  updateFormField,
  submitApplication,
  getRecentApplications,
} from "../controllers/applicationController.js";

const router = Router();

router.post("/field", updateFormField);
router.post("/submit", submitApplication);
router.get("/", getRecentApplications);

export default router;

