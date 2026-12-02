import { useState } from "react";
import { Mic, MicOff, Send, VolumeX, Volume2, BookOpen, Sparkles } from "lucide-react";
import AudioWaveform from "./AudioWaveform";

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
  connectionState,
  micActive,
  aiSpeaking,
  audioLevel,
  bargeInFlash,
  noisyTestMode,
  onToggleNoisyMode,
  transcript,
  searchResults,
  onStartVoice,
  onStopVoice,
  onBargeIn,
  onSendText,
  onSearchQuery,
}) {
  const [textInput, setTextInput] = useState("");
  const isConnected = connectionState === "connected";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput);
    setTextInput("");
  };

  return (
    <section className="vs-panel">
      <div className="vs-panel-header">
        <div>
          <h2>Live Voice Stream &amp; Transcript</h2>
          <p className="vs-muted">Bidirectional audio, barge-in detection &amp; Vertex AI Search RAG</p>
        </div>
        <div className="vs-voice-actions">
          <button
            type="button"
            className={`vs-btn ${noisyTestMode ? "vs-btn-amber" : "vs-btn-outline"}`}
            onClick={() => onToggleNoisyMode(!noisyTestMode)}
            title="Tag turns as noisy-condition benchmark"
          >
            <Volume2 size={15} />
            {noisyTestMode ? "Noisy Mode: ON" : "Noisy Test"}
          </button>

          {isConnected ? (
            <>
              <button
                type="button"
                className="vs-btn vs-btn-amber"
                onClick={onBargeIn}
                title="Interrupt AI playback immediately"
              >
                <VolumeX size={15} />
                Barge-In
              </button>
              <button type="button" className="vs-btn vs-btn-danger" onClick={onStopVoice}>
                <MicOff size={15} />
                Stop Voice
              </button>
            </>
          ) : (
            <button
              type="button"
              className="vs-btn vs-btn-primary"
              onClick={() => onStartVoice({ enableMic: true })}
              disabled={connectionState === "connecting"}
            >
              <Mic size={16} />
              {connectionState === "connecting" ? "Connecting..." : "Start Voice Conversation"}
            </button>
          )}
        </div>
      </div>

      <AudioWaveform
        active={micActive}
        aiSpeaking={aiSpeaking}
        audioLevel={audioLevel}
        bargeInFlash={bargeInFlash}
      />

      <div className="vs-quick-prompts">
        <span className="vs-quick-label">
          <Sparkles size={13} /> Quick Demo Utterances:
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

      <div className="vs-transcript-box" aria-live="polite">
        {transcript.length === 0 ? (
          <div className="vs-empty-state">
            Click <strong>Start Voice Conversation</strong> to speak in Kannada, Hindi, or English — or
            click any quick demo utterance above to test live function calling.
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

      <form className="vs-text-composer" onSubmit={handleSubmit}>
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Type Kannada / Hindi / Hinglish / English message (optional fallback)..."
        />
        <button type="submit" className="vs-btn vs-btn-primary">
          <Send size={15} />
          Send
        </button>
      </form>

      <div className="vs-rag-box">
        <div className="vs-rag-header">
          <span>
            <BookOpen size={14} /> Vertex AI Search · Scheme Knowledge Retrieval
          </span>
          <button
            type="button"
            className="vs-link-btn"
            onClick={() => onSearchQuery("eligibility required documents health card")}
          >
            Test Scheme Query
          </button>
        </div>
        {searchResults.length === 0 ? (
          <p className="vs-muted vs-small">
            Ask &ldquo;ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು?&rdquo; or click &ldquo;Test Scheme Query&rdquo; to see
            retrieved eligibility rules.
          </p>
        ) : (
          <div className="vs-rag-list">
            {searchResults.map((doc) => (
              <div key={doc.id} className="vs-rag-card">
                <div className="vs-rag-title">
                  <strong>{doc.title}</strong>
                  <span className="vs-badge">{doc.category}</span>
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

