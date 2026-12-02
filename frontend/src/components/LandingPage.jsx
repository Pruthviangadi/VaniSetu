import { useState } from "react";
import {
  Mic,
  Camera,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Loader2,
  Radio,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "./LanguageSelector";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Speak in Your Language",
    desc: "Natural Kannada, Hindi, English, or code-switched speech with instant barge-in support.",
    icon: Mic,
    actionLabel: "Open Voice Assistant",
    targetView: "workspace",
  },
  {
    step: "02",
    title: "Scan & Cross-Check ID",
    desc: "Hold up a sample ID card to the camera — Gemini Vision extracts and verifies fields live.",
    icon: Camera,
    actionLabel: "Try Document Scanner",
    targetView: "workspace",
  },
  {
    step: "03",
    title: "Read-Back Consent & Save",
    desc: "Review every spoken field, confirm explicit consent, and store the application securely.",
    icon: ShieldCheck,
    actionLabel: "View Application Form",
    targetView: "workspace",
  },
];

export default function LandingPage({
  language,
  engineMode,
  persistenceMode,
  submittedCount,
  searchResults,
  searchLoading,
  onSelectLanguageAndStart,
  onNavigate,
  onSearchQuery,
}) {
  const [quickQuery, setQuickQuery] = useState("");

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    onSearchQuery(quickQuery.trim());
  };

  return (
    <div className="vs-landing">
      {/* Hero Banner */}
      <section className="vs-hero">
        <div className="vs-hero-grid">
          <div className="vs-hero-copy">
            <div className="vs-hero-eyebrow">
              <Sparkles size={14} />
              <span>Gemini Multimodal Live · Vertex AI Search · AudioWorklet</span>
            </div>
            <h1>
              Voice-First Civic &amp; Health Card Enrollment in{" "}
              <span className="vs-gradient-text">Kannada, Hindi &amp; English</span>
            </h1>
            <p className="vs-hero-lead">
              Built for deskless citizens and rural health camps. Speak naturally, scan an ID card
              on camera, verify details through spoken read-back consent, and submit in under a
              minute.
            </p>

            <div className="vs-hero-actions">
              <button
                type="button"
                className="vs-btn vs-btn-gradient vs-btn-lg"
                onClick={() => onNavigate("workspace")}
              >
                <Mic size={18} />
                <span>Start Voice Enrollment</span>
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="vs-btn vs-btn-outline vs-btn-lg"
                onClick={() => onNavigate("schemes")}
              >
                <BookOpen size={18} />
                <span>Explore Health Schemes</span>
              </button>
            </div>

            <div className="vs-hero-trust">
              <span>
                <Radio size={14} /> Engine:{" "}
                <strong>{engineMode === "gemini-live" ? "Gemini Live API" : "Demo Simulator"}</strong>
              </span>
              <span>
                <CheckCircle2 size={14} /> Storage:{" "}
                <strong>{persistenceMode === "firestore" ? "Cloud Firestore" : "Local JSON"}</strong>
              </span>
              <span>
                <CheckCircle2 size={14} /> Saved Records: <strong>{submittedCount}</strong>
              </span>
            </div>
          </div>

          <div className="vs-hero-card">
            <div className="vs-hero-card-head">
              <h2>Choose Your Language to Begin</h2>
              <p>Tap any language below to open the live voice &amp; auto-fill workspace.</p>
            </div>

            <div className="vs-lang-cards">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = language === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    className={`vs-lang-card ${isSelected ? "selected" : ""}`}
                    onClick={() => onSelectLanguageAndStart(lang.id)}
                  >
                    <div className="vs-lang-card-top">
                      <span className="vs-lang-card-native">{lang.native}</span>
                      <span className="vs-lang-card-name">{lang.label}</span>
                    </div>
                    <p className="vs-lang-card-sample">&ldquo;{lang.sample}&rdquo;</p>
                    <span className="vs-lang-card-cta">
                      Start in {lang.label} <ArrowRight size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Cards */}
      <section className="vs-section">
        <div className="vs-section-head">
          <h2>How VaniSetu Works End-to-End</h2>
          <p>Every step connects directly to the live WebSocket voice session, Vision OCR, and form state.</p>
        </div>

        <div className="vs-steps-grid">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.step} className="vs-step-card">
                <div className="vs-step-top">
                  <div className="vs-step-icon">
                    <Icon size={20} />
                  </div>
                  <span className="vs-step-num">Step {item.step}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
                <button
                  type="button"
                  className="vs-step-link"
                  onClick={() => onNavigate(item.targetView)}
                >
                  {item.actionLabel} <ArrowRight size={14} />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live Scheme Knowledge Lookup */}
      <section className="vs-section vs-scheme-preview">
        <div className="vs-scheme-preview-head">
          <div>
            <h2>Ask About Arogya Karnataka / Health Card Schemes</h2>
            <p>Powered by Vertex AI Search &amp; curated eligibility knowledge base.</p>
          </div>
          <form className="vs-scheme-search-form" onSubmit={handleQuickSearch}>
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search eligibility, required documents, cashless hospitals..."
              aria-label="Search health scheme information"
            />
            <button type="submit" className="vs-btn vs-btn-primary" disabled={searchLoading}>
              {searchLoading ? <Loader2 size={16} className="vs-spin" /> : <BookOpen size={16} />}
              <span>Search</span>
            </button>
          </form>
        </div>

        <div className="vs-chip-row">
          {[
            "Health card eligibility",
            "Required documents",
            "Cashless hospital benefits",
            "Application fee & helpline",
          ].map((q) => (
            <button
              key={q}
              type="button"
              className="vs-chip"
              onClick={() => {
                setQuickQuery(q);
                onSearchQuery(q);
              }}
            >
              {q}
            </button>
          ))}
        </div>

        {searchResults.length > 0 && (
          <div className="vs-scheme-results-grid">
            {searchResults.map((doc) => (
              <div key={doc.id} className="vs-scheme-result-card">
                <div className="vs-rag-title">
                  <strong>{doc.title}</strong>
                  <span className="vs-badge vs-badge-blue">{doc.category}</span>
                </div>
                <p>{doc.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

