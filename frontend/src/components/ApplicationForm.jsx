import { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Loader2,
  AlertCircle,
  User,
  MapPin,
  Phone,
  FileText,
} from "lucide-react";
import DocumentScanner from "./DocumentScanner";

const FORM_FIELDS = [
  { key: "applicationType", label: "Scheme / Card Type", required: true, icon: FileText },
  {
    key: "fullName",
    label: "Applicant Full Name",
    required: true,
    placeholder: "Spoken or extracted name",
    icon: User,
  },
  {
    key: "age",
    label: "Age (Years)",
    required: true,
    placeholder: "e.g. 32",
    validate: (v) => {
      if (!v) return "";
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 && n <= 120 ? "" : "Enter a valid age (0–120)";
    },
  },
  { key: "gender", label: "Gender", required: false, placeholder: "Optional" },
  {
    key: "village",
    label: "Village / Town",
    required: true,
    placeholder: "e.g. Lakshmeshwar",
    icon: MapPin,
  },
  { key: "district", label: "District", required: true, placeholder: "e.g. Gadag", icon: MapPin },
  {
    key: "phone",
    label: "10-Digit Mobile Number",
    required: true,
    placeholder: "e.g. 9876543210",
    icon: Phone,
    validate: (v) => {
      if (!v) return "";
      return /^\d{10}$/.test(String(v).trim()) ? "" : "Enter a valid 10-digit mobile number";
    },
  },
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

  const stageSteps = [
    { label: "Details", done: completionPct === 100 },
    { label: "ID Scan", done: Boolean(formState.documentVerified) },
    { label: "Consent", done: effectiveConsent },
    { label: "Submitted", done: Boolean(formState.applicationId) },
  ];

  const hasValidationErrors = FORM_FIELDS.some(
    (f) => f.validate && f.validate(formState[f.key]) !== ""
  );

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
      setSubmitMessage(`Application submitted successfully! ID: ${res.record.applicationId}`);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="vs-panel vs-form-panel">
      <div className="vs-panel-header">
        <div>
          <h2>Health Card Application Form</h2>
          <p className="vs-muted">Auto-populated via Gemini Function Calling &amp; server validation</p>
        </div>
        <div className="vs-progress-pill">
          <div className="vs-progress-label">
            <span>Form Completion</span>
            <strong>
              {filledRequiredCount}/{requiredKeys.length} ({completionPct}%)
            </strong>
          </div>
          <div className="vs-progress-track">
            <div className="vs-progress-fill" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      </div>

      {/* 4-Stage Workflow Stepper */}
      <div className="vs-stepper" aria-label="Application progress stages">
        {stageSteps.map((st, idx) => (
          <div key={st.label} className={`vs-stepper-item ${st.done ? "done" : ""}`}>
            <span className="vs-stepper-dot">{st.done ? "✓" : idx + 1}</span>
            <span className="vs-stepper-text">{st.label}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="vs-form-grid" noValidate>
        {FORM_FIELDS.map((field) => {
          const isHighlighted = Boolean(highlightedFields[field.key]);
          const val = formState[field.key] ?? "";
          const fieldError = field.validate ? field.validate(val) : "";
          const isFilled = String(val).trim() !== "" && !fieldError;
          const Icon = field.icon;

          return (
            <label
              key={field.key}
              className={`vs-field ${isHighlighted ? "ai-updated" : ""} ${fieldError ? "has-error" : isFilled ? "is-valid" : ""}`}
            >
              <span className="vs-field-label">
                {Icon && <Icon size={13} className="vs-field-icon" />}
                <span>{field.label}</span>
                {field.required && <em>*</em>}
                {isHighlighted && <span className="vs-ai-tag">AI Updated</span>}
              </span>
              <input
                type="text"
                value={val}
                placeholder={field.placeholder || ""}
                aria-invalid={Boolean(fieldError)}
                onChange={(e) => onEditField(field.key, e.target.value)}
              />
              {fieldError && <span className="vs-field-error">{fieldError}</span>}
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
              <ShieldCheck size={16} className="vs-consent-icon" />
              <strong>Spoken Read-Back Consent:</strong> I confirm all read-back details above are
              accurate and consent to submit this prototype health card application.
            </span>
          </label>

          {submitError && (
            <div className="vs-alert vs-alert-error" role="alert">
              <AlertCircle size={16} />
              <span>{submitError}</span>
            </div>
          )}

          {(submitMessage || formState.applicationId) && (
            <div className="vs-alert vs-alert-success" role="status">
              <CheckCircle2 size={16} />
              <span>
                {submitMessage ||
                  `Saved Application ID: ${formState.applicationId} (${formState.status})`}
              </span>
            </div>
          )}

          <button
            type="submit"
            className="vs-btn vs-btn-gradient vs-submit-btn"
            disabled={submitting || !effectiveConsent || hasValidationErrors}
          >
            {submitting ? (
              <Loader2 size={17} className="vs-spin" />
            ) : (
              <ClipboardCheck size={17} />
            )}
            <span>{submitting ? "Submitting Application..." : "Confirm & Submit Application"}</span>
          </button>
        </div>
      </form>

      {submittedApps.length > 0 && (
        <div className="vs-recent-box">
          <h3>Recent Submitted Applications ({submittedApps.length})</h3>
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
