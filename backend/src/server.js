import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import sessionRoutes from "./routes/sessionRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import { initPersistence, getPersistenceMode } from "./config/firebase.js";
import { voiceSessionManager } from "./services/geminiService.js";
import { telemetryStore } from "./services/telemetryService.js";

const PORT = Number(process.env.PORT || 8080);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "http://localhost:5173";

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN, credentials: true }));
app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "vanisetu-backend",
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "your_gemini_api_key_here"
    ),
    vertexSearchConfigured: Boolean(
      process.env.GOOGLE_CLOUD_PROJECT &&
        process.env.VERTEX_SEARCH_DATASTORE_ID &&
        process.env.VERTEX_SEARCH_ACCESS_TOKEN
    ),
    persistenceMode: getPersistenceMode(),
    globalMetrics: telemetryStore.getMetricsSnapshot(null),
  });
});

app.use("/api/sessions", sessionRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/applications", applicationRoutes);

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws/live" });

wss.on("connection", async (ws, req) => {
  const url = new URL(req.url || "/ws/live", `http://${req.headers.host || "localhost"}`);
  const sessionId = url.searchParams.get("sessionId") || `sess_${Date.now()}`;
  const language = url.searchParams.get("language") || "Kannada";
  const forceSimulation = url.searchParams.get("simulate") === "1";

  await voiceSessionManager.attachWebSocket(ws, {
    sessionId,
    language,
    forceSimulation,
  });
});

await initPersistence();

server.listen(PORT, () => {
  console.log(`[VaniSetu Backend] Listening on http://localhost:${PORT}`);
  console.log(`[VaniSetu Backend] Live WebSocket endpoint ws://localhost:${PORT}/ws/live`);
});

