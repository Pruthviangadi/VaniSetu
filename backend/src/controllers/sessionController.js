import crypto from "node:crypto";
import { voiceSessionManager } from "../services/geminiService.js";
import { telemetryStore } from "../services/telemetryService.js";
import { searchSchemeInfo } from "../services/searchService.js";
import { getPersistenceMode } from "../config/firebase.js";

export function createSession(req, res) {
  const language = req.body?.language || "Kannada";
  const sessionId = `sess_${crypto.randomBytes(6).toString("hex")}`;
  const session = voiceSessionManager.createSession(sessionId, language);

  res.status(201).json({
    sessionId,
    preferredLanguage: session.preferredLanguage,
    formState: session.formState,
    metrics: telemetryStore.getMetricsSnapshot(sessionId),
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "your_gemini_api_key_here"
    ),
    persistenceMode: getPersistenceMode(),
  });
}

export function getSessionMetrics(req, res) {
  const { sessionId } = req.params;
  res.json(telemetryStore.getMetricsSnapshot(sessionId));
}

export async function querySchemeKnowledge(req, res) {
  const { query, sessionId } = req.body || {};
  if (sessionId) {
    telemetryStore.addUsage(sessionId, { searchCalls: 1 });
  }
  const result = await searchSchemeInfo(query);
  res.json(result);
}

