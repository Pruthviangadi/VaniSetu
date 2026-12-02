import { validateAndUpdateField, validateCompleteForm } from "../tools/formTools.js";
import { voiceSessionManager } from "../services/geminiService.js";
import { saveApplication, listApplications } from "../services/firestoreService.js";
import { telemetryStore } from "../services/telemetryService.js";

export function updateFormField(req, res) {
  const { sessionId, fieldName, value } = req.body || {};
  if (!sessionId || !fieldName) {
    return res.status(400).json({ error: "sessionId and fieldName are required." });
  }
  const session = voiceSessionManager.getOrCreateSession(sessionId);
  const result = validateAndUpdateField(session.formState, fieldName, value);
  if (!result.ok) {
    return res.status(400).json(result);
  }
  session.formState = result.formState;
  return res.json(result);
}

export async function submitApplication(req, res) {
  try {
    const { sessionId, consentGiven, consentSummary, formOverrides } = req.body || {};
    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = voiceSessionManager.getOrCreateSession(sessionId);

    if (formOverrides && typeof formOverrides === "object") {
      for (const [k, v] of Object.entries(formOverrides)) {
        if (v !== undefined && v !== null && String(v).trim() !== "") {
          const check = validateAndUpdateField(session.formState, k, v);
          if (check.ok) {
            session.formState = check.formState;
          }
        }
      }
    }

    if (typeof consentGiven === "boolean") {
      session.formState.consentGiven = consentGiven;
    }
    if (consentSummary) {
      session.formState.consentSummary = consentSummary;
    }

    const validation = validateCompleteForm(session.formState);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, ...validation });
    }

    if (!session.formState.consentGiven) {
      return res.status(400).json({
        ok: false,
        error: "Explicit read-back consent is required before submitting.",
      });
    }

    telemetryStore.addUsage(sessionId, { firestoreWrites: 1 });
    const record = await saveApplication(session.formState, { sessionId });
    session.formState = {
      ...session.formState,
      status: "Submitted",
      applicationId: record.applicationId,
    };

    return res.status(201).json({
      ok: true,
      record,
      formState: session.formState,
      metrics: telemetryStore.getMetricsSnapshot(sessionId),
    });
  } catch (err) {
    console.error("[ApplicationController] Submit error:", err);
    return res.status(500).json({ error: err.message || "Failed to save application." });
  }
}

export async function getRecentApplications(req, res) {
  try {
    const apps = await listApplications(20);
    return res.json({ applications: apps });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

