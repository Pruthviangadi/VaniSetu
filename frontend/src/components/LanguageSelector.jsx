import { Globe } from "lucide-react";

export const SUPPORTED_LANGUAGES = [
  {
    id: "Kannada",
    native: "ಕನ್ನಡ",
    label: "Kannada",
    sample: "ನನಗೆ ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಅರ್ಜಿ ಹಾಕಬೇಕು",
  },
  {
    id: "Hindi",
    native: "हिन्दी",
    label: "Hindi",
    sample: "मुझे स्वास्थ्य कार्ड के लिए आवेदन करना है",
  },
  {
    id: "English",
    native: "English",
    label: "English",
    sample: "I want to apply for a health card",
  },
];

export default function LanguageSelector({ language, onChange, compact = false }) {
  return (
    <div
      className={`vs-lang-selector ${compact ? "compact" : ""}`}
      role="group"
      aria-label="Select conversation language"
    >
      <Globe size={15} className="vs-lang-globe" aria-hidden="true" />
      {SUPPORTED_LANGUAGES.map((lang) => {
        const isActive = language === lang.id;
        return (
          <button
            key={lang.id}
            type="button"
            aria-pressed={isActive}
            className={`vs-lang-pill ${isActive ? "active" : ""}`}
            onClick={() => onChange(lang.id)}
          >
            <span className="vs-lang-native">{lang.native}</span>
            {!compact && <span className="vs-lang-sub">{lang.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

