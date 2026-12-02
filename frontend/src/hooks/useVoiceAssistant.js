import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceAudioEngine } from "../services/audioService";
import {
  buildWebSocketUrl,
  createVoiceSession,
  listSubmittedApplications,
  searchSchemeKnowledge,
  submitApplicationRecord,
  updateSingleFormField,
  verifyDocumentImage,
  confirmDocumentMatch,
} from "../services/liveApiService";

const INITIAL_FORM = {
  applicationType: "Health Card (Arogya Karnataka / ABHA)",
  fullName: "",
  age: "",
  gender: "",
  village: "",
  taluk: "",
  district: "",
  phone: "",
  familySize: "",
  incomeBracket: "",
  documentType: "",
  documentNumber: "",
  preferredLanguage: "Kannada",
  documentVerified: false,
  documentCrossCheck: null,
  consentGiven: false,
  consentSummary: "",
  status: "Draft",
  applicationId: null,
};

export function useVoiceAssistant() {
  const [language, setLanguage] = useState("Kannada");
  const [sessionId, setSessionId] = useState(null);
  const [connectionState, setConnectionState] = useState("idle"); // idle | connecting | connected | error
  const [engineMode, setEngineMode] = useState("demo-simulator"); // gemini-live | demo-simulator
  const [persistenceMode, setPersistenceMode] = useState("local-json");
  const [micActive, setMicActive] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [bargeInFlash, setBargeInFlash] = useState(false);
  const [noisyTestMode, setNoisyTestMode] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [formState, setFormState] = useState(INITIAL_FORM);
  const [highlightedFields, setHighlightedFields] = useState({});
  const [metrics, setMetrics] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [searchSource, setSearchSource] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [submittedApps, setSubmittedApps] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");

  const wsRef = useRef(null);
  const audioRef = useRef(null);
  const prevFormRef = useRef(INITIAL_FORM);
  const initializedRef = useRef(false);

  const flashUpdatedFields = useCallback((nextForm) => {
    const changed = {};
    for (const [k, v] of Object.entries(nextForm)) {
      if (v && v !== prevFormRef.current[k]) {
        changed[k] = true;
      }
    }
    prevFormRef.current = nextForm;
    if (Object.keys(changed).length > 0) {
      setHighlightedFields((prev) => ({ ...prev, ...changed }));
      setTimeout(() => {
        setHighlightedFields((prev) => {
          const copy = { ...prev };
          for (const k of Object.keys(changed)) delete copy[k];
          return copy;
        });
      }, 1800);
    }
  }, []);

  const refreshApplications = useCallback(async () => {
    try {
      const data = await listSubmittedApplications();
      setSubmittedApps(data.applications || []);
    } catch {
      // non-fatal
    }
  }, []);

  const initSession = useCallback(
    async (langOverride) => {
      const activeLang = langOverride || language;
      const res = await createVoiceSession(activeLang);
      setSessionId(res.sessionId);
      setFormState(res.formState);
      prevFormRef.current = res.formState;
      setMetrics(res.metrics);
      setPersistenceMode(res.persistenceMode || "local-json");
      setEngineMode(res.geminiConfigured ? "gemini-live" : "demo-simulator");
      setTranscript([]);
      setSearchResults([]);
      setSearchSource("");
      return res.sessionId;
    },
    [language]
  );

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      initSession("Kannada").catch((err) => setErrorMsg(err.message));
      refreshApplications();
    }
    return () => {
      wsRef.current?.close();
      audioRef.current?.destroy();
    };
  }, [refreshApplications]); // eslint-disable-line react-hooks/exhaustive-deps

  const triggerBargeInFlash = useCallback(() => {
    setBargeInFlash(true);
    setAiSpeaking(false);
    setTimeout(() => setBargeInFlash(false), 1100);
  }, []);

  const connectLiveSocket = useCallback(
    async ({ enableMic = true, forceSimulate = false } = {}) => {
      setErrorMsg("");
      let activeSessionId = sessionId;
      if (!activeSessionId) {
        activeSessionId = await initSession(language);
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }

      setConnectionState("connecting");

      const ws = new WebSocket(
        buildWebSocketUrl({ sessionId: activeSessionId, language, simulate: forceSimulate })
      );
      wsRef.current = ws;

      if (!audioRef.current) {
        audioRef.current = new VoiceAudioEngine({
          onAudioChunk: (base64Pcm) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: "audio_chunk", data: base64Pcm }));
            }
          },
          onLevel: (lvl) => setAudioLevel(lvl),
          onLocalBargeIn: () => {
            triggerBargeInFlash();
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: "barge_in" }));
            }
          },
        });
      }

      ws.onopen = async () => {
        setConnectionState("connected");
        if (enableMic) {
          try {
            await audioRef.current.startMic();
            setMicActive(true);
          } catch (micErr) {
            setErrorMsg(
              `Microphone unavailable (${micErr.message}). You can still type or click sample phrases below.`
            );
            setMicActive(false);
          }
        }
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === "session_ready") {
          setEngineMode(msg.mode);
          if (msg.formState) setFormState(msg.formState);
          if (msg.metrics) setMetrics(msg.metrics);
        } else if (msg.type === "mode_fallback") {
          setEngineMode("demo-simulator");
          setErrorMsg(`Gemini Live fallback: ${msg.reason}`);
        } else if (msg.type === "transcript") {
          setTranscript((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${Math.random()}`,
              role: msg.role,
              text: msg.text,
              codeSwitched: Boolean(msg.codeSwitched),
              ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            },
          ]);
        } else if (msg.type === "audio_out" && msg.data) {
          setAiSpeaking(true);
          audioRef.current?.playPcm24k(msg.data);
        } else if (msg.type === "interrupted") {
          audioRef.current?.stopPlayback();
          triggerBargeInFlash();
        } else if (msg.type === "turn_complete") {
          setAiSpeaking(false);
          if (msg.metrics) setMetrics(msg.metrics);
        } else if (msg.type === "form_update" && msg.formState) {
          setFormState(msg.formState);
          flashUpdatedFields(msg.formState);
        } else if (msg.type === "search_result") {
          setSearchResults(msg.results || []);
          setSearchSource(msg.source || "");
        } else if (msg.type === "metrics_update" && msg.metrics) {
          setMetrics(msg.metrics);
        } else if (msg.type === "application_submitted") {
          if (msg.formState) setFormState(msg.formState);
          refreshApplications();
        } else if (msg.type === "error") {
          setErrorMsg(msg.message);
        }
      };

      ws.onerror = () => {
        setConnectionState("error");
        setErrorMsg("WebSocket connection failed. Ensure backend server is running on port 8080.");
      };

      ws.onclose = () => {
        setConnectionState("idle");
        setMicActive(false);
        setAiSpeaking(false);
        audioRef.current?.stopMic();
      };
    },
    [sessionId, language, initSession, flashUpdatedFields, refreshApplications, triggerBargeInFlash]
  );

  const disconnectLive = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "audio_end" }));
      wsRef.current.close();
    }
    audioRef.current?.stopMic();
    audioRef.current?.stopPlayback();
    setMicActive(false);
    setAiSpeaking(false);
    setConnectionState("idle");
    setAudioLevel(0);
  }, []);

  const triggerManualBargeIn = useCallback(() => {
    audioRef.current?.stopPlayback();
    triggerBargeInFlash();
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "barge_in" }));
    }
  }, [triggerBargeInFlash]);

  const sendUserUtterance = useCallback(
    async (text) => {
      const clean = text.trim();
      if (!clean) return;

      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        await connectLiveSocket({ enableMic: false });
        // Give socket a moment to open
        await new Promise((r) => setTimeout(r, 250));
      }

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "user_text",
            text: clean,
            noisyMode: noisyTestMode,
          })
        );
      }
    },
    [connectLiveSocket, noisyTestMode]
  );

  const changeLanguage = useCallback(
    (nextLang) => {
      setLanguage(nextLang);
      setFormState((prev) => ({ ...prev, preferredLanguage: nextLang }));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "set_language", language: nextLang }));
      }
    },
    []
  );

  const editFormField = useCallback(
    async (fieldName, value) => {
      setFormState((prev) => ({ ...prev, [fieldName]: value }));
      if (sessionId) {
        try {
          const res = await updateSingleFormField({ sessionId, fieldName, value });
          if (res.ok && res.formState) {
            setFormState(res.formState);
          }
        } catch {
          // keep local edit if intermediate typing
        }
      }
    },
    [sessionId]
  );

  const scanDocument = useCallback(
    async (imageBase64) => {
      const res = await verifyDocumentImage({ sessionId, imageBase64 });
      if (res.formState) {
        setFormState(res.formState);
        flashUpdatedFields(res.formState);
      }
      if (res.metrics) setMetrics(res.metrics);
      return res;
    },
    [sessionId, flashUpdatedFields]
  );

  const confirmScannedDocument = useCallback(
    async (confirmed) => {
      if (!sessionId) return;
      const res = await confirmDocumentMatch({ sessionId, confirmed });
      if (res.formState) setFormState(res.formState);
    },
    [sessionId]
  );

  const querySchemes = useCallback(
    async (query) => {
      setSearchLoading(true);
      try {
        const res = await searchSchemeKnowledge({ query, sessionId });
        setSearchResults(res.results || []);
        setSearchSource(res.source || "");
        return res;
      } finally {
        setSearchLoading(false);
      }
    },
    [sessionId]
  );

  const submitForm = useCallback(
    async ({ consentGiven, consentSummary }) => {
      const res = await submitApplicationRecord({
        sessionId,
        consentGiven,
        consentSummary,
        formOverrides: formState,
      });
      if (res.formState) setFormState(res.formState);
      if (res.metrics) setMetrics(res.metrics);
      await refreshApplications();
      return res;
    },
    [sessionId, formState, refreshApplications]
  );

  const resetDemo = useCallback(async () => {
    disconnectLive();
    await initSession(language);
  }, [disconnectLive, initSession, language]);

  return {
    language,
    changeLanguage,
    sessionId,
    connectionState,
    engineMode,
    persistenceMode,
    micActive,
    aiSpeaking,
    audioLevel,
    bargeInFlash,
    noisyTestMode,
    setNoisyTestMode,
    transcript,
    formState,
    highlightedFields,
    metrics,
    searchResults,
    searchSource,
    searchLoading,
    submittedApps,
    errorMsg,
    setErrorMsg,
    connectLiveSocket,
    disconnectLive,
    triggerManualBargeIn,
    sendUserUtterance,
    editFormField,
    scanDocument,
    confirmScannedDocument,
    querySchemes,
    submitForm,
    resetDemo,
  };
}

