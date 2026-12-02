export async function createVoiceSession(language = "Kannada") {
  const res = await fetch("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language }),
  });
  if (!res.ok) throw new Error("Failed to create session");
  return res.json();
}

export async function verifyDocumentImage({ sessionId, imageBase64, mimeType = "image/jpeg" }) {
  const res = await fetch("/api/documents/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, imageBase64, mimeType }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Document verification failed");
  }
  return res.json();
}

export async function confirmDocumentMatch({ sessionId, confirmed }) {
  const res = await fetch("/api/documents/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, confirmed }),
  });
  return res.json();
}

export async function updateSingleFormField({ sessionId, fieldName, value }) {
  const res = await fetch("/api/applications/field", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, fieldName, value }),
  });
  return res.json();
}

export async function submitApplicationRecord({
  sessionId,
  consentGiven,
  consentSummary,
  formOverrides,
}) {
  const res = await fetch("/api/applications/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, consentGiven, consentSummary, formOverrides }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || data.errors?.join(", ") || "Submission failed");
  }
  return data;
}

export async function listSubmittedApplications() {
  const res = await fetch("/api/applications");
  if (!res.ok) return { applications: [] };
  return res.json();
}

export async function searchSchemeKnowledge({ query, sessionId }) {
  const res = await fetch("/api/sessions/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, sessionId }),
  });
  return res.json();
}

export function buildWebSocketUrl({ sessionId, language, simulate = false }) {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const params = new URLSearchParams({
    sessionId,
    language,
    simulate: simulate ? "1" : "0",
  });
  return `${proto}//${window.location.host}/ws/live?${params.toString()}`;
}

