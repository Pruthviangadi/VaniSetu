import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const LOCAL_STORE_FILE = path.join(DATA_DIR, "applications.json");

let firestoreDb = null;
let storageMode = "local-json";

export async function initPersistence() {
  const serviceAccountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (serviceAccountPath && fs.existsSync(serviceAccountPath)) {
    try {
      const admin = await import("firebase-admin");
      const raw = fs.readFileSync(serviceAccountPath, "utf8");
      const serviceAccount = JSON.parse(raw);

      if (!admin.default.apps.length) {
        admin.default.initializeApp({
          credential: admin.default.credential.cert(serviceAccount),
        });
      }

      firestoreDb = admin.default.firestore();
      storageMode = "firestore";
      console.log("[Firestore] Connected to Cloud Firestore.");
      return { mode: storageMode };
    } catch (err) {
      console.warn("[Firestore] Failed to initialize Firebase Admin, using local JSON fallback:", err.message);
    }
  } else {
    console.log("[Firestore] No service account configured; using local JSON persistence at", LOCAL_STORE_FILE);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_STORE_FILE)) {
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify({ applications: [] }, null, 2));
  }
  storageMode = "local-json";
  return { mode: storageMode };
}

export function getPersistenceMode() {
  return storageMode;
}

export function getFirestoreDb() {
  return firestoreDb;
}

export function getLocalStorePath() {
  return LOCAL_STORE_FILE;
}

