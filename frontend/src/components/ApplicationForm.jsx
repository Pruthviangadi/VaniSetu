import { useState } from "react";
import { CheckCircle2, ClipboardCheck, ShieldCheck } from "lucide-react";
import DocumentScanner from "./DocumentScanner";

const FORM_FIELDS = [
  { key: "applicationType", label: "Scheme / Card Type", required: true },
  { key: "fullName", label: "Applicant Full Name", required: true, placeholder: "Spoken or extracted name" },
  { key: "age", label: "Age", required: true, placeholder: "e.g. 32" },
  { key: "gender", label: "Gender", required: false, placeholder: "Optional" },
  { key: "village", label: "Village / Town", required: true, placeholder: "e.g. Lakshmeshwar" },
  { key: "district", label: "District", required: true, placeholder: "e.g. Gadag" },
  { key: "phone", label: "10-Digit Mobile Number", required: true, placeholder: "e.g. 9876543210" },
  { key: "documentNumber", label: "Demo ID Number", required: false, placeholder: "From camera scan" },
];

export default function ApplicationForm({
  formState,
  highlightedFields,
  submittedApps,
  onEditField,
  onScanDocument,
  onConfirmDocument,
  onSubmitForm,
}) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");

  const requiredKeys = FORM_FIELDS.filter((f) => f.required).map((f) => f.key);
  const filledRequiredCount = requiredKeys.filter(
    (k) => String(formState[k] || "").trim() !== ""
  ).length;
  const completionPct = Math.round((filledRequiredCount / requiredKeys.length) * 100);

  const effectiveConsent = Boolean(formState.consentGiven || consentChecked);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitMessage("");
    setSubmitting(true);
    try {
      const summary = `Applicant ${formState.fullName}, Age ${formState.age}, Village ${formState.village}, District ${formState.district}, Mobile ${formState.phone}`;
      const res = await onSubmitForm({
        consentGiven: effectiveConsent,
        consentSummary: summary,
      });
      setSubmitMessage(`Submitted! Application ID: ${res.record.applicationId}`);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="vs-panel">
      <div className="vs-panel-header">
        <div>
          <h2>Live Auto-Filling Application Form</h2>
          <p className="vs-muted">Validated server-side via Gemini Function Calling</p>
        </div>
        <div className="vs-progress-pill">
          <span>{completionPct}% Required Fields</span>
          <div className="vs-progress-track">
            <div className="vs-progress-fill" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="vs-form-grid">
        {FORM_FIELDS.map((field) => {
          const isHighlighted = Boolean(highlightedFields[field.key]);
          const val = formState[field.key] ?? "";
          return (
            <label key={field.key} className={`vs-field ${isHighlighted ? "ai-updated" : ""}`}>
              <span className="vs-field-label">
                {field.label}
                {field.required && <em>*</em>}
                {isHighlighted && <span className="vs-ai-tag">AI Updated</span>}
              </span>
              <input
                type="text"
                value={val}
                placeholder={field.placeholder || ""}
                onChange={(e) => onEditField(field.key, e.target.value)}
              />
            </label>
          );
        })}

        <div className="vs-form-full">
          <DocumentScanner
            onScanDocument={onScanDocument}
            onConfirmDocument={onConfirmDocument}
            documentVerified={formState.documentVerified}
          />
        </div>

        <div className="vs-form-full vs-consent-box">
          <label className="vs-consent-check">
            <input
              type="checkbox"
              checked={effectiveConsent}
              onChange={(e) => setConsentChecked(e.target.checked)}
            />
            <span>
              <ShieldCheck size={16} />
              <strong>Spoken Read-Back Consent:</strong> I confirm the read-back details above are
              accurate and consent to submit this prototype health card application.
            </span>
          </label>

          {submitError && <div className="vs-alert vs-alert-warn">{submitError}</div>}
          {(submitMessage || formState.applicationId) && (
            <div className="vs-alert vs-alert-success">
              <CheckCircle2 size={16} />
              {submitMessage || `Saved Application ID: ${formState.applicationId} (${formState.status})`}
            </div>
          )}

          <button
            type="submit"
            className="vs-btn vs-btn-primary vs-submit-btn"
            disabled={submitting || !effectiveConsent}
          >
            <ClipboardCheck size={17} />
            {submitting ? "Saving to Firestore..." : "Confirm & Submit Application"}
          </button>
        </div>
      </form>

      {submittedApps.length > 0 && (
        <div className="vs-recent-box">
          <h3>Recent Saved Applications ({submittedApps.length})</h3>
          <div className="vs-recent-list">
            {submittedApps.slice(0, 4).map((app) => (
              <div key={app.applicationId} className="vs-recent-item">
                <div>
                  <strong>{app.applicantName}</strong> · {app.village}, {app.district}
                  <div className="vs-muted vs-small">
                    {app.applicationId} · {app.preferredLanguage} · {app.documentStatus}
                  </div>
                </div>
                <span className="vs-badge vs-badge-teal">{app.applicationStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

