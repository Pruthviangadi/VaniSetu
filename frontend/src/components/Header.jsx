import { useState } from "react";
import { Radio, Database, RotateCcw, Menu, X, Home, Mic, BookOpen, BarChart3 } from "lucide-react";
import LanguageSelector from "./LanguageSelector";

const NAV_ITEMS = [
  { id: "landing", label: "Overview", icon: Home },
  { id: "workspace", label: "Voice Workspace", icon: Mic },
  { id: "schemes", label: "Schemes", icon: BookOpen },
  { id: "metrics", label: "Live Metrics", icon: BarChart3 },
];

export default function Header({
  activeView,
  onNavigate,
  language,
  onLanguageChange,
  connectionState,
  engineMode,
  persistenceMode,
  onReset,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (viewId) => {
    onNavigate(viewId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="vs-navbar">
      <div className="vs-navbar-inner">
        <button
          type="button"
          className="vs-brand-btn"
          onClick={() => handleNavClick("landing")}
          aria-label="Go to VaniSetu home"
        >
          <div className="vs-logo-mark">ವಾಣಿ</div>
          <div className="vs-brand-text">
            <div className="vs-brand-title">
              <span>VaniSetu</span>
              <span className="vs-brand-tag">Voice AI</span>
            </div>
            <p className="vs-brand-sub">Vernacular Civic &amp; Health Enrollment</p>
          </div>
        </button>

        <nav className="vs-nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`vs-nav-link ${isActive ? "active" : ""}`}
                onClick={() => handleNavClick(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="vs-nav-right">
          <div className="vs-status-cluster">
            <span
              className={`vs-status-pill ${connectionState === "connected" ? "live" : ""}`}
              title="Voice engine mode"
            >
              <Radio size={13} />
              <span>{engineMode === "gemini-live" ? "Gemini Live" : "Demo Simulator"}</span>
            </span>
            <span className="vs-status-pill" title="Persistence backend">
              <Database size={13} />
              <span>{persistenceMode === "firestore" ? "Firestore" : "Local JSON"}</span>
            </span>
          </div>

          <div className="vs-desktop-lang">
            <LanguageSelector language={language} onChange={onLanguageChange} compact />
          </div>

          <button
            type="button"
            className="vs-btn vs-btn-ghost vs-reset-btn"
            onClick={onReset}
            title="Start a fresh session"
          >
            <RotateCcw size={15} />
            <span className="vs-hide-sm">Reset</span>
          </button>

          <button
            type="button"
            className="vs-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="vs-mobile-drawer">
          <div className="vs-mobile-nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vs-mobile-nav-item ${activeView === item.id ? "active" : ""}`}
                  onClick={() => handleNavClick(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="vs-mobile-lang-wrap">
            <LanguageSelector language={language} onChange={onLanguageChange} />
          </div>
        </div>
      )}
    </header>
  );
}
