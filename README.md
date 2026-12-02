# VaniSetu — Real-Time Vernacular Voice AI Prototype

VaniSetu bridges the deskless, vernacular workflow gap for civic and healthcare form enrollment using **React.js**, **Node.js**, **Gemini Multimodal Live API**, **Gemini Vision**, **Vertex AI Search**, and **Cloud Firestore**.

## Architecture

- **`frontend/` (React.js + Vite)**:
  - Split-screen live demo dashboard: **Live Voice Waveform + Transcript + Vertex AI Search RAG** on the left, **Live Auto-Filling Form + Camera Document Scanner + Spoken Read-Back Consent** on the right.
  - **AudioWorklet (`public/audio-processor.js`)**: Low-bandwidth 16kHz Int16 PCM capture + 24kHz PCM playback + immediate barge-in interruption handling.
  - **Judge Telemetry Strip**: Live Time-to-First-Audio (TTFA) latency (Last / Median / P95 ms), Barge-In count & success %, Code-Switched turns, and Unit Economics (`Cost per session = Total measured AI & cloud cost / Number of sessions`).
- **`backend/` (Node.js + Express + WebSocket)**:
  - `/ws/live`: Secure backend WebSocket relay to Gemini Multimodal Live API (`@google/genai`), with automatic **Demo Simulator** fallback when `GEMINI_API_KEY` is not yet configured.
  - Strict server-side validation for Gemini Function Calling (`update_form_field`, `get_missing_fields`, `validate_form`, `read_back_consent`, `search_scheme_info`, `submit_application`).
  - `/api/documents/verify`: Gemini Vision structured extraction + form cross-checking (supports live webcam capture or built-in fictional sample ID generator).
  - `/api/sessions/search`: Vertex AI Search (Discovery Engine REST API) with curated Arogya Karnataka / ABHA knowledge-base fallback.
  - `/api/applications/submit`: Cloud Firestore persistence with local JSON fallback (`backend/data/applications.json`).

## Local Setup & Run

### 1. Configure Backend Environment
```bash
cd backend
cp .env.example .env
# Edit backend/.env and set GEMINI_API_KEY=<your-key>
```
*(Optional: configure `GOOGLE_CLOUD_PROJECT`, `VERTEX_SEARCH_DATASTORE_ID`, `VERTEX_SEARCH_ACCESS_TOKEN`, and `FIREBASE_SERVICE_ACCOUNT_PATH` for live Vertex AI Search & Cloud Firestore. Without them, VaniSetu runs seamlessly with local RAG and local JSON persistence.)*

### 2. Start Backend & Frontend (two terminals)
Terminal 1 (Backend on `http://localhost:8080`):
```bash
cd backend
npm run dev
```

Terminal 2 (React Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in Chrome.

