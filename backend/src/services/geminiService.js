import { GoogleGenAI, Modality } from "@google/genai";
import {
  GEMINI_FUNCTION_DECLARATIONS,
  createEmptyFormState,
  getMissingFields,
  validateAndUpdateField,
  validateCompleteForm,
} from "../tools/formTools.js";
import { searchSchemeInfo } from "./searchService.js";
import { saveApplication } from "./firestoreService.js";
import { telemetryStore } from "./telemetryService.js";

const LANGUAGE_GUIDANCE = {
  Kannada:
    "Primary language: Kannada (ಕನ್ನಡ). Speak naturally in warm, simple rural-friendly Kannada. Understand Kannada-English code-switching (e.g., 'health card', 'village', 'mobile number', 'confirm') effortlessly.",
  Hindi:
    "Primary language: Hindi (हिन्दी). Speak naturally in warm, polite everyday Hindi / Hinglish. Understand Hindi-English code-switching effortlessly.",
  English:
    "Primary language: clear, simple Indian English. Understand Kannada/Hindi words mixed into English effortlessly.",
};

export function buildSystemInstruction(language = "Kannada") {
  const langRule = LANGUAGE_GUIDANCE[language] || LANGUAGE_GUIDANCE.Kannada;
  return `You are VaniSetu (ವಾಣಿಸೇತು), a real-time voice AI assistant helping deskless citizens apply for a Health Card (Arogya Karnataka / ABHA).

${langRule}

Core workflow and strict rules:
1. Keep every spoken turn concise (1-2 short sentences) so response latency stays under 1 second and users can interrupt (barge in) naturally.
2. Ask for required fields one or two at a time: fullName, age, village, district, phone (10 digits).
3. ALWAYS call update_form_field immediately whenever the user gives a piece of information. Never wait until the end.
4. If the user asks about eligibility, required documents, coverage, or fees, call search_scheme_info first and explain the retrieved facts simply in ${language}.
5. When a document is scanned on camera, cross-check extracted fields with the user verbally.
6. Before submitting, call validate_form, then read back the collected name, age, village, district, and mobile number aloud and ask for explicit verbal consent ("Do you confirm these details are correct and want to submit?").
7. Only after the user explicitly says yes/confirm, call read_back_consent(consent_given=true, spoken_summary=...) and then call submit_application().
8. If there is background noise or unclear audio, politely ask the user to repeat just the missing detail.`;
}

function detectCodeSwitch(text = "") {
  const hasIndic = /[\u0C80-\u0CFF\u0900-\u097F]/.test(text);
  const hasLatin = /[a-zA-Z]{2,}/.test(text);
  return hasIndic && hasLatin;
}

export class VoiceSessionManager {
  constructor() {
    this.sessions = new Map();
  }

  createSession(sessionId, preferredLanguage = "Kannada") {
    const state = {
      sessionId,
      preferredLanguage,
      formState: createEmptyFormState(preferredLanguage),
      liveSession: null,
      wsClient: null,
      lastUserActivityAt: null,
      firstResponseLoggedForTurn: false,
      mode: "idle",
    };
    this.sessions.set(sessionId, state);
    telemetryStore.startSession(sessionId, preferredLanguage);
    return state;
  }

  getOrCreateSession(sessionId, preferredLanguage = "Kannada") {
    return this.sessions.get(sessionId) || this.createSession(sessionId, preferredLanguage);
  }

  updateFormFromExtraction(sessionId, extracted, crossCheck) {
    const session = this.getOrCreateSession(sessionId);
    const next = { ...session.formState };
    for (const [key, val] of Object.entries(crossCheck?.newFields || {})) {
      if (val && !next[key]) {
        next[key] = val;
      }
    }
    if (extracted?.documentType) next.documentType = extracted.documentType;
    if (extracted?.documentNumber) next.documentNumber = extracted.documentNumber;
    next.documentCrossCheck = crossCheck;
    session.formState = next;
    return session.formState;
  }

  confirmDocumentAndConsent(sessionId, { documentVerified, consentGiven, consentSummary }) {
    const session = this.getOrCreateSession(sessionId);
    if (typeof documentVerified === "boolean") {
      session.formState.documentVerified = documentVerified;
    }
    if (typeof consentGiven === "boolean") {
      session.formState.consentGiven = consentGiven;
    }
    if (consentSummary) {
      session.formState.consentSummary = consentSummary;
    }
    return session.formState;
  }

  async executeToolCall(session, call) {
    const name = call.name;
    const args = call.args || {};
    telemetryStore.addUsage(session.sessionId, { toolCallsCount: 1 });

    if (name === "update_form_field") {
      const result = validateAndUpdateField(session.formState, args.field_name, args.value);
      if (result.ok) {
        session.formState = result.formState;
        this.sendToClient(session, { type: "form_update", formState: session.formState });
      }
      return result;
    }

    if (name === "get_missing_fields") {
      return {
        missingFields: getMissingFields(session.formState),
        formState: session.formState,
      };
    }

    if (name === "validate_form") {
      return validateCompleteForm(session.formState);
    }

    if (name === "read_back_consent") {
      session.formState = {
        ...session.formState,
        consentGiven: Boolean(args.consent_given),
        consentSummary: String(args.spoken_summary || ""),
      };
      this.sendToClient(session, { type: "form_update", formState: session.formState });
      return { ok: true, consentGiven: session.formState.consentGiven };
    }

    if (name === "search_scheme_info") {
      telemetryStore.addUsage(session.sessionId, { searchCalls: 1 });
      const searchResult = await searchSchemeInfo(args.query);
      this.sendToClient(session, {
        type: "search_result",
        query: args.query,
        ...searchResult,
      });
      return searchResult;
    }

    if (name === "submit_application") {
      const validation = validateCompleteForm(session.formState);
      if (!validation.valid) {
        return { ok: false, error: "Cannot submit yet.", ...validation };
      }
      if (!session.formState.consentGiven) {
        return {
          ok: false,
          error: "Spoken read-back consent is required before submitting. Call read_back_consent first.",
        };
      }
      telemetryStore.addUsage(session.sessionId, { firestoreWrites: 1 });
      const saved = await saveApplication(session.formState, { sessionId: session.sessionId });
      session.formState = {
        ...session.formState,
        status: "Submitted",
        applicationId: saved.applicationId,
      };
      this.sendToClient(session, {
        type: "application_submitted",
        record: saved,
        formState: session.formState,
      });
      return { ok: true, applicationId: saved.applicationId, status: "Submitted" };
    }

    return { ok: false, error: `Unknown tool: ${name}` };
  }

  sendToClient(session, payload) {
    if (session?.wsClient && session.wsClient.readyState === 1) {
      session.wsClient.send(JSON.stringify(payload));
    }
  }

  async attachWebSocket(ws, { sessionId, language = "Kannada", forceSimulation = false }) {
    const session = this.getOrCreateSession(sessionId, language);
    session.preferredLanguage = language;
    session.formState.preferredLanguage = language;
    session.wsClient = ws;

    const apiKey = process.env.GEMINI_API_KEY;
    const hasValidKey = Boolean(apiKey && apiKey !== "your_gemini_api_key_here") && !forceSimulation;

    this.sendToClient(session, {
      type: "session_ready",
      sessionId,
      mode: hasValidKey ? "gemini-live" : "demo-simulator",
      formState: session.formState,
      metrics: telemetryStore.getMetricsSnapshot(sessionId),
    });

    if (hasValidKey) {
      await this.connectGeminiLive(session, apiKey, language);
    } else {
      session.mode = "demo-simulator";
      this.sendSimulatedGreeting(session, language);
    }

    ws.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === "set_language") {
        session.preferredLanguage = msg.language || "Kannada";
        session.formState.preferredLanguage = session.preferredLanguage;
        this.sendToClient(session, { type: "form_update", formState: session.formState });
        return;
      }

      if (msg.type === "audio_chunk" && msg.data) {
        // 16kHz 16-bit mono PCM -> bytes / 32000 = seconds
        const approxBytes = Math.floor((msg.data.length * 3) / 4);
        telemetryStore.addUsage(sessionId, { audioInputSeconds: approxBytes / 32000 });

        if (!session.lastUserActivityAt) {
          session.lastUserActivityAt = Date.now();
          session.firstResponseLoggedForTurn = false;
        }

        if (session.liveSession) {
          session.liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
        return;
      }

      if (msg.type === "audio_end") {
        session.lastUserActivityAt = Date.now();
        session.firstResponseLoggedForTurn = false;
        if (session.liveSession) {
          session.liveSession.sendRealtimeInput({ audioStreamEnd: true });
        }
        return;
      }

      if (msg.type === "barge_in") {
        telemetryStore.recordBargeIn(sessionId, true);
        this.sendToClient(session, {
          type: "metrics_update",
          metrics: telemetryStore.getMetricsSnapshot(sessionId),
        });
        return;
      }

      if (msg.type === "video_frame" && msg.data) {
        if (session.liveSession) {
          session.liveSession.sendRealtimeInput({
            video: {
              data: msg.data.replace(/^data:[^;]+;base64,/, ""),
              mimeType: msg.mimeType || "image/jpeg",
            },
          });
        }
        return;
      }

      if (msg.type === "user_text" && msg.text) {
        const cleanText = String(msg.text).trim();
        session.lastUserActivityAt = Date.now();
        session.firstResponseLoggedForTurn = false;

        telemetryStore.recordTurn(sessionId, {
          isCodeSwitched: detectCodeSwitch(cleanText),
          noisyMode: Boolean(msg.noisyMode),
        });

        this.sendToClient(session, {
          type: "transcript",
          role: "user",
          text: cleanText,
          codeSwitched: detectCodeSwitch(cleanText),
        });

        if (session.liveSession) {
          session.liveSession.sendClientContent({
            turns: [{ role: "user", parts: [{ text: cleanText }] }],
            turnComplete: true,
          });
        } else {
          await this.handleSimulatedTurn(session, cleanText);
        }
      }
    });

    ws.on("close", () => {
      if (session.liveSession) {
        try {
          session.liveSession.close();
        } catch {
          // ignore close errors
        }
        session.liveSession = null;
      }
      session.wsClient = null;
    });
  }

  async connectGeminiLive(session, apiKey, language) {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_LIVE_MODEL || "gemini-2.5-flash-native-audio-preview-09-2025";

    try {
      session.mode = "gemini-live";
      session.liveSession = await ai.live.connect({
        model,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: buildSystemInstruction(language),
          tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            this.sendToClient(session, { type: "live_status", status: "connected", model });
          },
          onmessage: async (message) => {
            await this.handleGeminiServerMessage(session, message);
          },
          onerror: (err) => {
            this.sendToClient(session, {
              type: "error",
              message: err?.message || "Gemini Live WebSocket error",
            });
          },
          onclose: () => {
            this.sendToClient(session, { type: "live_status", status: "closed" });
          },
        },
      });
    } catch (err) {
      console.error("[GeminiLive] Failed to connect, switching to demo-simulator:", err.message);
      session.mode = "demo-simulator";
      this.sendToClient(session, {
        type: "mode_fallback",
        mode: "demo-simulator",
        reason: err.message,
      });
      this.sendSimulatedGreeting(session, language);
    }
  }

  async handleGeminiServerMessage(session, message) {
    const sc = message.serverContent;

    if (sc?.interrupted) {
      telemetryStore.recordBargeIn(session.sessionId, true);
      this.sendToClient(session, { type: "interrupted" });
      this.sendToClient(session, {
        type: "metrics_update",
        metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
      });
    }

    if (sc?.inputTranscription?.text) {
      const txt = sc.inputTranscription.text;
      telemetryStore.recordTurn(session.sessionId, {
        isCodeSwitched: detectCodeSwitch(txt),
      });
      this.sendToClient(session, {
        type: "transcript",
        role: "user",
        text: txt,
        codeSwitched: detectCodeSwitch(txt),
      });
    }

    if (sc?.outputTranscription?.text) {
      this.recordFirstResponseLatency(session);
      this.sendToClient(session, {
        type: "transcript",
        role: "assistant",
        text: sc.outputTranscription.text,
      });
    }

    if (sc?.modelTurn?.parts) {
      for (const part of sc.modelTurn.parts) {
        if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith("audio/")) {
          this.recordFirstResponseLatency(session);
          const approxBytes = Math.floor((part.inlineData.data.length * 3) / 4);
          // 24kHz 16-bit mono PCM -> bytes / 48000 = seconds
          telemetryStore.addUsage(session.sessionId, { audioOutputSeconds: approxBytes / 48000 });
          this.sendToClient(session, {
            type: "audio_out",
            data: part.inlineData.data,
            mimeType: part.inlineData.mimeType,
          });
        } else if (part.text) {
          this.recordFirstResponseLatency(session);
          this.sendToClient(session, {
            type: "transcript",
            role: "assistant",
            text: part.text,
          });
        }
      }
    }

    if (sc?.turnComplete) {
      session.lastUserActivityAt = null;
      session.firstResponseLoggedForTurn = false;
      this.sendToClient(session, {
        type: "turn_complete",
        metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
      });
    }

    if (message.toolCall?.functionCalls?.length) {
      const functionResponses = [];
      for (const call of message.toolCall.functionCalls) {
        const result = await this.executeToolCall(session, call);
        functionResponses.push({
          id: call.id,
          name: call.name,
          response: { output: result },
        });
      }
      if (session.liveSession) {
        session.liveSession.sendToolResponse({ functionResponses });
      }
      this.sendToClient(session, {
        type: "metrics_update",
        metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
      });
    }
  }

  recordFirstResponseLatency(session) {
    if (session.lastUserActivityAt && !session.firstResponseLoggedForTurn) {
      const delta = Date.now() - session.lastUserActivityAt;
      session.firstResponseLoggedForTurn = true;
      telemetryStore.recordLatency(session.sessionId, delta);
    }
  }

  sendSimulatedGreeting(session, language) {
    const greetings = {
      Kannada:
        "ನಮಸ್ಕಾರ! ನಾನು ವಾಣಿಸೇತು. ಆರೋಗ್ಯ ಕಾರ್ಡ್ ಅರ್ಜಿಗೆ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಊರು ಹೇಳಿ. (Demo Simulator active — add GEMINI_API_KEY in backend/.env for live Gemini Audio)",
      Hindi:
        "नमस्ते! मैं वाणीसेतु हूँ। हेल्थ कार्ड आवेदन के लिए कृपया अपना नाम और गाँव बताएं। (Demo Simulator active)",
      English:
        "Namaskara! I am VaniSetu. Please tell me your name and village to start your Health Card application. (Demo Simulator active)",
    };
    this.sendToClient(session, {
      type: "transcript",
      role: "assistant",
      text: greetings[language] || greetings.Kannada,
    });
  }

  async handleSimulatedTurn(session, text) {
    const lower = text.toLowerCase();
    const lang = session.preferredLanguage;

    // Simulate realistic sub-second processing latency
    await new Promise((r) => setTimeout(r, 180));
    this.recordFirstResponseLatency(session);
    telemetryStore.addUsage(session.sessionId, { audioInputSeconds: 2.4, audioOutputSeconds: 3.1 });

    // Check scheme FAQ intent
    if (
      lower.includes("document") ||
      lower.includes("eligib") ||
      lower.includes("ದಾಖಲೆ") ||
      lower.includes("अर्ह") ||
      lower.includes("दस्तावेज़") ||
      lower.includes("ಬೇಕ")
    ) {
      const searchRes = await this.executeToolCall(session, {
        name: "search_scheme_info",
        args: { query: text },
      });
      const top = searchRes.results?.[0];
      const reply = top
        ? `${top.title}: ${top.content}`
        : "You need an ID proof, Ration/Address proof, and a 10-digit mobile number.";
      this.sendToClient(session, { type: "transcript", role: "assistant", text: reply });
      this.sendToClient(session, {
        type: "turn_complete",
        metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
      });
      return;
    }

    // Extract simple patterns in demo simulator
    const nameMatch = text.match(/(?:name is|i am|ನನ್ನ ಹೆಸರು|मेरा नाम)\s+([A-Za-z\u0C80-\u0CFF\u0900-\u097F]+(?:\s+[A-Za-z]+)?)/i);
    if (nameMatch) {
      await this.executeToolCall(session, {
        name: "update_form_field",
        args: { field_name: "fullName", value: nameMatch[1].trim() },
      });
    }

    const ageMatch = text.match(/(?:age|ವಯಸ್ಸು|उम्र)\s*(?:is|:)?\s*(\d{1,3})/i) || text.match(/\b(\d{2})\s*(?:years|yrs|ವರ್ಷ|साल)/i);
    if (ageMatch) {
      await this.executeToolCall(session, {
        name: "update_form_field",
        args: { field_name: "age", value: ageMatch[1] },
      });
    }

    const villageMatch = text.match(/(?:village|from|ಊರು|गाँव)\s*(?:is|:)?\s*([A-Za-z]+)/i);
    if (villageMatch) {
      await this.executeToolCall(session, {
        name: "update_form_field",
        args: { field_name: "village", value: villageMatch[1] },
      });
    }

    const districtMatch = text.match(/(?:district|ಜಿಲ್ಲೆ|जिला)\s*(?:is|:)?\s*([A-Za-z]+)/i);
    if (districtMatch) {
      await this.executeToolCall(session, {
        name: "update_form_field",
        args: { field_name: "district", value: districtMatch[1] },
      });
    }

    const phoneMatch = text.match(/\b(\d{10})\b/);
    if (phoneMatch) {
      await this.executeToolCall(session, {
        name: "update_form_field",
        args: { field_name: "phone", value: phoneMatch[1] },
      });
    }

    if (lower.includes("confirm") || lower.includes("yes") || lower.includes("ಹೌದು") || lower.includes("हाँ")) {
      const validation = validateCompleteForm(session.formState);
      if (validation.valid) {
        await this.executeToolCall(session, {
          name: "read_back_consent",
          args: {
            consent_given: true,
            spoken_summary: `Applicant ${session.formState.fullName}, age ${session.formState.age}, village ${session.formState.village}, district ${session.formState.district}, phone ${session.formState.phone}.`,
          },
        });
        const submitted = await this.executeToolCall(session, {
          name: "submit_application",
          args: {},
        });
        const msg = submitted.ok
          ? `ಧನ್ಯವಾದಗಳು! Your application ${submitted.applicationId} has been submitted.`
          : submitted.error;
        this.sendToClient(session, { type: "transcript", role: "assistant", text: msg });
        this.sendToClient(session, {
          type: "turn_complete",
          metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
        });
        return;
      }
    }

    const missing = getMissingFields(session.formState);
    let reply = "";
    if (missing.length === 0) {
      reply = `Read-back check: Name ${session.formState.fullName}, Age ${session.formState.age}, Village ${session.formState.village}, District ${session.formState.district}, Mobile ${session.formState.phone}. Say "Confirm" to submit.`;
    } else if (lang === "Kannada") {
      reply = `ಸರಿ, ನಮೂದಿಸಲಾಗಿದೆ. ಮುಂದಿನ ವಿವರ ನೀಡಿ (${missing.join(", ")}).`;
    } else if (lang === "Hindi") {
      reply = `ठीक है, जानकारी दर्ज हो गई है। कृपया आगे बताएं (${missing.join(", ")}).`;
    } else {
      reply = `Got it. Please provide the remaining details: ${missing.join(", ")}.`;
    }

    this.sendToClient(session, { type: "transcript", role: "assistant", text: reply });
    this.sendToClient(session, {
      type: "turn_complete",
      metrics: telemetryStore.getMetricsSnapshot(session.sessionId),
    });
  }
}

export const voiceSessionManager = new VoiceSessionManager();

