import { extractDocumentFields, crossCheckWithForm } from "../services/documentService.js";
import { voiceSessionManager } from "../services/geminiService.js";
import { telemetryStore } from "../services/telemetryService.js";

export async function verifyDocument(req, res) {
  try {
    const { sessionId, imageBase64, mimeType } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: "imageBase64 is required." });
    }

    const session = sessionId ? voiceSessionManager.getOrCreateSession(sessionId) : null;
    const currentForm = session?.formState || {};

    if (sessionId) {
      telemetryStore.addUsage(sessionId, { visionCalls: 1 });
    }

    const result = await extractDocumentFields({
      imageBase64,
      mimeType: mimeType || "image/jpeg",
      currentForm,
    });

    const crossCheck = result.crossCheck || crossCheckWithForm(result.extracted, currentForm);
    let updatedFormState = currentForm;

    if (sessionId) {
      updatedFormState = voiceSessionManager.updateFormFromExtraction(
        sessionId,
        result.extracted,
        crossCheck
      );
    }

    return res.json({
      mode: result.mode,
      extracted: result.extracted,
      crossCheck,
      formState: updatedFormState,
      metrics: sessionId ? telemetryStore.getMetricsSnapshot(sessionId) : null,
    });
  } catch (err) {
    console.error("[DocumentController] Verification error:", err);
    return res.status(500).json({ error: err.message || "Document extraction failed." });
  }
}

export function confirmDocument(req, res) {
  const { sessionId, confirmed } = req.body || {};
  if (!sessionId) {
    return res.status(400).json({ error: "sessionId is required." });
  }
  const updated = voiceSessionManager.confirmDocumentAndConsent(sessionId, {
    documentVerified: Boolean(confirmed),
  });
  return res.json({ ok: true, formState: updated });
}

