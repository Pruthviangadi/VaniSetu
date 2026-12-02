import { Globe, Radio, Database, RotateCcw } from "lucide-react";

const LANGUAGES = [
  { id: "Kannada", label: "ಕನ್ನಡ (Kannada)" },
  { id: "Hindi", label: "हिन्दी (Hindi)" },
  { id: "English", label: "English" },
];

export default function Header({
  language,
  onLanguageChange,
  connectionState,
  engineMode,
  persistenceMode,
  onReset,
}) {
  return (
    <header className="vs-header">
      <div className="vs-brand">
        <div className="vs-logo">ವಾಣಿ</div>
        <div>
          <div className="vs-title-row">
            <h1>VaniSetu</h1>
            <span className="vs-badge vs-badge-teal">Real-Time Vernacular Voice AI</span>
          </div>
          <p className="vs-subtitle">
            Deskless Civic &amp; Health Card Enrollment · AudioWorklet + Gemini Multimodal Live
          </p>
        </div>
      </div>

      <div className="vs-header-controls">
        <div className="vs-status-pills">
          <span className={`vs-pill ${connectionState === "connected" ? "vs-pill-live" : ""}`}>
            <Radio size={14} />
            {engineMode === "gemini-live" ? "Gemini Live API" : "Demo Simulator"}
          </span>
          <span className="vs-pill">
            <Database size={14} />
            {persistenceMode === "firestore" ? "Cloud Firestore" : "Local JSON Store"}
          </span>
        </div>

        <div className="vs-lang-group" role="group" aria-label="Select conversation language">
          <Globe size={16} className="vs-lang-icon" />
          {LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              className={`vs-lang-btn ${language === lang.id ? "active" : ""}`}
              onClick={() => onLanguageChange(lang.id)}
            >
              {lang.label}
            </button>
          ))}
        </div>

        <button type="button" className="vs-btn vs-btn-ghost" onClick={onReset} title="New session">
          <RotateCcw size={15} />
          New Session
        </button>
      </div>
    </header>
  );
}

