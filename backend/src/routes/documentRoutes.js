import { Router } from "express";
import { verifyDocument, confirmDocument } from "../controllers/documentController.js";

const router = Router();

router.post("/verify", verifyDocument);
router.post("/confirm", confirmDocument);

export default router;

