import { useState } from "react";
import {
  Mic,
  MicOff,
  Send,
  VolumeX,
  Volume2,
  BookOpen,
  Sparkles,
  Loader2,
  MessageSquare,
} from "lucide-react";
import AudioWaveform from "./AudioWaveform";
import LanguageSelector from "./LanguageSelector";

const SAMPLE_UTTERANCES = [
  {
    label: "1. Kannada Intent",
    text: "ನನಗೆ ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಅರ್ಜಿ ಹಾಕಬೇಕು",
  },
  {
    label: "2. Code-Switched Details",
    text: "ನನ್ನ ಹೆಸರು Pruthvi Gowda, age 32, village Lakshmeshwar, district Gadag, phone 9876543210",
  },
  {
    label: "3. Scheme Docs FAQ (RAG)",
    text: "ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು?",
  },
  {
    label: "4. Hinglish Details",
    text: "मेरा नाम Ramesh Kumar है, age 45, village Rampur, district Dharwad, mobile 9123456789",
  },
  {
    label: "5. Verbal Consent",
    text: "Yes, confirm all details and submit",
  },
];

export default function VoiceAssistant({
  language,
  onLanguageChange,
  connectionState,
  micActive,
  aiSpeaking,
  audioLevel,
  bargeInFlash,
  noisyTestMode,
  onToggleNoisyMode,
  transcript,
  searchResults,
  searchSource,
  searchLoading,
  onStartVoice,
  onStopVoice,
  onBargeIn,
  onSendText,
  onSearchQuery,
}) {
  const [textInput, setTextInput] = useState("");
  const isConnected = connectionState === "connected";
  const isConnecting = connectionState === "connecting";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput);
    setTextInput("");
  };

  const micStateLabel = bargeInFlash
    ? "Interrupted (Barge-In)"
    : isConnecting
      ? "Connecting WebSocket..."
      : aiSpeaking
        ? "AI Speaking"
        : micActive
          ? "Listening Live"
          : isConnected
            ? "Connected (Mic Muted)"
            : "Ready to Listen";

  const micRingClass = bargeInFlash
    ? "barge-in"
    : aiSpeaking
      ? "speaking"
      : micActive
        ? "listening"
        : "";

  return (
    <section className="vs-panel vs-voice-panel">
      <div className="vs-panel-header">
        <div>
          <h2>Voice Assistant</h2>
          <p className="vs-muted">Bidirectional audio, barge-in detection &amp; multilingual NLU</p>
        </div>
        <div className="vs-voice-header-actions">
          <button
            type="button"
            className={`vs-btn ${noisyTestMode ? "vs-btn-amber" : "vs-btn-outline"}`}
            onClick={() => onToggleNoisyMode(!noisyTestMode)}
            title="Tag turns as noisy-condition benchmark"
          >
            <Volume2 size={15} />
            <span>{noisyTestMode ? "Noisy Mode: ON" : "Noisy Test"}</span>
          </button>

          {isConnected && (
            <button
              type="button"
              className="vs-btn vs-btn-amber"
              onClick={onBargeIn}
              title="Interrupt AI playback immediately"
            >
              <VolumeX size={15} />
              <span>Barge-In</span>
            </button>
          )}
        </div>
      </div>

      {/* Prominent Microphone Hero + Language Switcher */}
      <div className="vs-mic-stage">
        <div className="vs-mic-hero-wrap">
          <button
            type="button"
            className={`vs-mic-hero ${micRingClass}`}
            onClick={() => (isConnected ? onStopVoice() : onStartVoice({ enableMic: true }))}
            disabled={isConnecting}
            aria-label={isConnected ? "Stop voice conversation" : "Start voice conversation"}
          >
            {isConnecting ? (
              <Loader2 size={30} className="vs-spin" />
            ) : isConnected ? (
              <MicOff size={30} />
            ) : (
              <Mic size={30} />
            )}
          </button>

          <div className="vs-mic-status-info">
            <span className={`vs-state-badge ${micRingClass || "idle"}`}>{micStateLabel}</span>
            <p className="vs-mic-hint">
              {isConnected
                ? "Speak naturally in Kannada, Hindi, or English — tap mic to stop."
                : "Tap the microphone to start real-time voice enrollment."}
            </p>
          </div>
        </div>

        <LanguageSelector language={language} onChange={onLanguageChange} />
      </div>

      <AudioWaveform
        active={micActive}
        aiSpeaking={aiSpeaking}
        audioLevel={audioLevel}
        bargeInFlash={bargeInFlash}
      />

      <div className="vs-quick-prompts">
        <span className="vs-quick-label">
          <Sparkles size={13} /> Quick Demo Utterances (click to test):
        </span>
        <div className="vs-chip-row">
          {SAMPLE_UTTERANCES.map((item) => (
            <button
              key={item.label}
              type="button"
              className="vs-chip"
              onClick={() => onSendText(item.text)}
              title={item.text}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="vs-transcript-wrap">
        <div className="vs-transcript-header">
          <span>
            <MessageSquare size={14} /> Live Conversation Transcript
          </span>
          <span className="vs-muted vs-small">{transcript.length} messages</span>
        </div>
        <div className="vs-transcript-box" aria-live="polite">
          {transcript.length === 0 ? (
            <div className="vs-empty-state">
              Tap the microphone above to speak in Kannada, Hindi, or English — or select any quick
              demo utterance to test live auto-filling.
            </div>
          ) : (
            transcript.map((item) => (
              <div key={item.id} className={`vs-msg vs-msg-${item.role}`}>
                <div className="vs-msg-meta">
                  <span>{item.role === "user" ? "Citizen" : "VaniSetu AI"}</span>
                  <div className="vs-msg-tags">
                    {item.codeSwitched && <span className="vs-tag-cs">Code-Switched</span>}
                    <span>{item.ts}</span>
                  </div>
                </div>
                <p>{item.text}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <form className="vs-text-composer" onSubmit={handleSubmit}>
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Type Kannada, Hindi, Hinglish, or English message..."
          aria-label="Type message to voice assistant"
        />
        <button type="submit" className="vs-btn vs-btn-gradient">
          <Send size={15} />
          <span>Send</span>
        </button>
      </form>

      <div className="vs-rag-box">
        <div className="vs-rag-header">
          <span>
            <BookOpen size={14} /> Government Scheme Knowledge
            {searchSource && <em className="vs-source-tag">{searchSource}</em>}
          </span>
          <button
            type="button"
            className="vs-link-btn"
            disabled={searchLoading}
            onClick={() => onSearchQuery("eligibility required documents health card")}
          >
            {searchLoading ? "Searching..." : "Query Scheme Rules"}
          </button>
        </div>

        {searchLoading ? (
          <div className="vs-loading-inline">
            <Loader2 size={15} className="vs-spin" />
            <span>Retrieving scheme eligibility &amp; document rules...</span>
          </div>
        ) : searchResults.length === 0 ? (
          <p className="vs-muted vs-small">
            Ask &ldquo;ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು?&rdquo; or click &ldquo;Query Scheme
            Rules&rdquo; to inspect retrieved guidelines.
          </p>
        ) : (
          <div className="vs-rag-list">
            {searchResults.map((doc) => (
              <div key={doc.id} className="vs-rag-card">
                <div className="vs-rag-title">
                  <strong>{doc.title}</strong>
                  <span className="vs-badge vs-badge-blue">{doc.category}</span>
                </div>
                <p>{doc.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
