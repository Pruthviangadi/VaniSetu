import { useRef, useState } from "react";
import { Camera, CheckCircle2, FileCheck2, AlertTriangle, X } from "lucide-react";
import {
  captureVideoFrameBase64,
  generateSampleDummyIdBase64,
  startCameraStream,
  stopCameraStream,
} from "../services/cameraService";

export default function DocumentScanner({ onScanDocument, onConfirmDocument, documentVerified }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [previewSrc, setPreviewSrc] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState("");

  const handleOpenCamera = async () => {
    setError("");
    try {
      setCameraOpen(true);
      // Wait next tick for videoRef mount
      await new Promise((r) => setTimeout(r, 50));
      streamRef.current = await startCameraStream(videoRef.current);
    } catch (err) {
      setCameraOpen(false);
      setError(`Camera unavailable (${err.message}). Use "Scan Sample Dummy ID" below.`);
    }
  };

  const handleCloseCamera = () => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    setCameraOpen(false);
  };

  const runExtraction = async (base64Image) => {
    setScanning(true);
    setError("");
    setPreviewSrc(base64Image);
    try {
      const res = await onScanDocument(base64Image);
      setScanResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const handleCaptureCamera = async () => {
    if (!videoRef.current) return;
    const frame = captureVideoFrameBase64(videoRef.current);
    handleCloseCamera();
    await runExtraction(frame);
  };

  const handleScanDummyId = async () => {
    const dummyImg = generateSampleDummyIdBase64();
    await runExtraction(dummyImg);
  };

  return (
    <div className="vs-scanner-card">
      <div className="vs-scanner-head">
        <div>
          <h3>
            <FileCheck2 size={16} /> Document Verification (Gemini Vision)
          </h3>
          <p className="vs-muted vs-small">
            Prototype demo only: use a fictional/dummy ID card, never real sensitive Aadhaar data.
          </p>
        </div>
        <div className="vs-scanner-btns">
          {!cameraOpen ? (
            <button type="button" className="vs-btn vs-btn-outline" onClick={handleOpenCamera}>
              <Camera size={15} />
              Open Camera
            </button>
          ) : (
            <>
              <button
                type="button"
                className="vs-btn vs-btn-primary"
                onClick={handleCaptureCamera}
                disabled={scanning}
              >
                Capture &amp; Extract
              </button>
              <button type="button" className="vs-btn vs-btn-ghost" onClick={handleCloseCamera}>
                <X size={15} />
              </button>
            </>
          )}
          <button
            type="button"
            className="vs-btn vs-btn-teal"
            onClick={handleScanDummyId}
            disabled={scanning}
          >
            {scanning ? "Extracting..." : "Scan Sample Dummy ID"}
          </button>
        </div>
      </div>

      {error && <div className="vs-alert vs-alert-warn">{error}</div>}

      {cameraOpen && (
        <div className="vs-camera-wrap">
          <video ref={videoRef} playsInline muted className="vs-video-preview" />
        </div>
      )}

      {previewSrc && scanResult && (
        <div className="vs-scan-result">
          <img src={previewSrc} alt="Scanned sample document" className="vs-doc-thumb" />
          <div className="vs-scan-details">
            <div className="vs-scan-meta">
              <strong>{scanResult.extracted?.documentType || "Document"}</strong>
              <span className="vs-badge">
                {scanResult.mode === "gemini-vision" ? "Gemini Vision" : "Demo OCR"} ·{" "}
                {Math.round((scanResult.extracted?.confidence || 0.9) * 100)}% conf.
              </span>
            </div>
            <p className="vs-small">
              Extracted: <strong>{scanResult.extracted?.fullName || "—"}</strong> · Age{" "}
              {scanResult.extracted?.age || "—"} · {scanResult.extracted?.village || "—"},{" "}
              {scanResult.extracted?.district || "—"} ({scanResult.extracted?.documentNumber || "—"})
            </p>

            {scanResult.crossCheck?.mismatches?.length > 0 && (
              <div className="vs-alert vs-alert-warn">
                <AlertTriangle size={14} />
                Mismatch found:{" "}
                {scanResult.crossCheck.mismatches
                  .map((m) => `${m.field}: form="${m.formValue}" vs doc="${m.documentValue}"`)
                  .join("; ")}
              </div>
            )}

            <div className="vs-confirm-row">
              <button
                type="button"
                className={`vs-btn ${documentVerified ? "vs-btn-success" : "vs-btn-primary"}`}
                onClick={() => onConfirmDocument(!documentVerified)}
              >
                <CheckCircle2 size={15} />
                {documentVerified
                  ? "User Confirmed Document Details"
                  : "Confirm Extracted Details Match"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

