import { useEffect, useState } from "react";
import { BookOpen, Search, Loader2, ArrowRight } from "lucide-react";

const QUICK_TOPICS = [
  "Arogya Karnataka eligibility BPL APL",
  "Required documents for health card",
  "Hospital coverage cashless treatment",
  "Application process and approval time",
  "Application fee and helpline",
];

export default function SchemesView({
  searchResults,
  searchSource,
  searchLoading,
  onSearchQuery,
  onStartEnrollment,
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (searchResults.length === 0) {
      onSearchQuery("health card eligibility required documents");
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    onSearchQuery(query.trim());
  };

  return (
    <section className="vs-panel vs-schemes-page">
      <div className="vs-panel-header">
        <div>
          <h2>Government Health Scheme Information</h2>
          <p className="vs-muted">
            Live retrieval via Vertex AI Search &amp; curated Arogya Karnataka / ABHA knowledge base
            {searchSource ? ` (${searchSource})` : ""}
          </p>
        </div>
        <button type="button" className="vs-btn vs-btn-gradient" onClick={onStartEnrollment}>
          <span>Apply by Voice</span>
          <ArrowRight size={15} />
        </button>
      </div>

      <form className="vs-text-composer" onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask in English, Kannada, or Hindi (e.g., ಆರೋಗ್ಯ ಕಾರ್ಡ್‌ಗೆ ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು?)"
          aria-label="Search scheme knowledge base"
        />
        <button type="submit" className="vs-btn vs-btn-primary" disabled={searchLoading}>
          {searchLoading ? <Loader2 size={15} className="vs-spin" /> : <Search size={15} />}
          <span>Search</span>
        </button>
      </form>

      <div className="vs-chip-row">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            className="vs-chip"
            onClick={() => {
              setQuery(topic);
              onSearchQuery(topic);
            }}
          >
            {topic}
          </button>
        ))}
      </div>

      {searchLoading ? (
        <div className="vs-loading-inline">
          <Loader2 size={18} className="vs-spin" />
          <span>Querying scheme knowledge base...</span>
        </div>
      ) : (
        <div className="vs-scheme-results-grid">
          {searchResults.map((doc) => (
            <article key={doc.id} className="vs-scheme-result-card">
              <div className="vs-rag-title">
                <strong>
                  <BookOpen size={14} /> {doc.title}
                </strong>
                <span className="vs-badge vs-badge-blue">{doc.category}</span>
              </div>
              <p>{doc.content}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

