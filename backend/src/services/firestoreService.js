import fs from "node:fs";
import crypto from "node:crypto";
import { getFirestoreDb, getLocalStorePath, getPersistenceMode } from "../config/firebase.js";

function readLocalApplications() {
  const storePath = getLocalStorePath();
  if (!fs.existsSync(storePath)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8"));
    return Array.isArray(parsed.applications) ? parsed.applications : [];
  } catch {
    return [];
  }
}

function writeLocalApplications(applications) {
  const storePath = getLocalStorePath();
  fs.writeFileSync(storePath, JSON.stringify({ applications }, null, 2));
}

export async function saveApplication(formState, metadata = {}) {
  const applicationId = `VS-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const record = {
    applicationId,
    applicationType: formState.applicationType,
    applicantName: formState.fullName,
    age: formState.age,
    gender: formState.gender || "Not specified",
    village: formState.village,
    taluk: formState.taluk || "",
    district: formState.district,
    phone: formState.phone,
    familySize: formState.familySize || "",
    incomeBracket: formState.incomeBracket || "",
    preferredLanguage: formState.preferredLanguage || "Kannada",
    documentType: formState.documentType || "",
    documentNumberMasked: formState.documentNumber
      ? `XXXX-${String(formState.documentNumber).slice(-4)}`
      : "",
    documentStatus: formState.documentVerified ? "user_confirmed_demo" : "not_scanned",
    consentGiven: Boolean(formState.consentGiven),
    consentSummary: formState.consentSummary || "",
    applicationStatus: "submitted",
    sessionId: metadata.sessionId || null,
    createdAt: new Date().toISOString(),
    persistenceMode: getPersistenceMode(),
  };

  const db = getFirestoreDb();
  if (db) {
    await db.collection("applications").doc(applicationId).set(record);
    return record;
  }

  const existing = readLocalApplications();
  existing.unshift(record);
  writeLocalApplications(existing.slice(0, 100));
  return record;
}

export async function listApplications(limit = 20) {
  const db = getFirestoreDb();
  if (db) {
    const snap = await db.collection("applications").orderBy("createdAt", "desc").limit(limit).get();
    return snap.docs.map((doc) => doc.data());
  }

  return readLocalApplications().slice(0, limit);
}

