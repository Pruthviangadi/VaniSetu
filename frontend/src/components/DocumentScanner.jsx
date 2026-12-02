import { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  AlertTriangle,
  X,
  Loader2,
  ScanLine,
} from "lucide-react";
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
      await new Promise((r) => setTimeout(r, 50));
      streamRef.current = await startCameraStream(videoRef.current);
    } catch (err) {
      setCameraOpen(false);
      setError(`Camera unavailable (${err.message}). Use "Scan Sample Dummy ID" instead.`);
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
            <FileCheck2 size={16} /> Document Scanning &amp; Verification
          </h3>
          <p className="vs-muted vs-small">
            Use camera or fictional sample ID — details are extracted and cross-checked with your form.
          </p>
        </div>

        <div className="vs-scanner-btns">
          {!cameraOpen ? (
            <button type="button" className="vs-btn vs-btn-outline" onClick={handleOpenCamera}>
              <Camera size={15} />
              <span>Open Camera</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="vs-btn vs-btn-primary"
                onClick={handleCaptureCamera}
                disabled={scanning}
              >
                <ScanLine size={15} />
                <span>Capture &amp; Extract</span>
              </button>
              <button
                type="button"
                className="vs-btn vs-btn-ghost"
                onClick={handleCloseCamera}
                aria-label="Close camera"
              >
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
            {scanning ? <Loader2 size={15} className="vs-spin" /> : <ScanLine size={15} />}
            <span>{scanning ? "Extracting..." : "Scan Sample Dummy ID"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="vs-alert vs-alert-error" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      {cameraOpen && (
        <div className="vs-camera-wrap">
          <video ref={videoRef} playsInline muted className="vs-video-preview" />
        </div>
      )}

      {scanning && (
        <div className="vs-loading-inline">
          <Loader2 size={16} className="vs-spin" />
          <span>Extracting fields with Gemini Vision &amp; cross-checking form...</span>
        </div>
      )}

      {previewSrc && scanResult && !scanning && (
        <div className="vs-scan-result">
          <img src={previewSrc} alt="Scanned sample document" className="vs-doc-thumb" />
          <div className="vs-scan-details">
            <div className="vs-scan-meta">
              <strong>{scanResult.extracted?.documentType || "Document"}</strong>
              <span className="vs-badge vs-badge-teal">
                {scanResult.mode === "gemini-vision" ? "Gemini Vision" : "Demo OCR"} ·{" "}
                {Math.round((scanResult.extracted?.confidence || 0.9) * 100)}% conf.
              </span>
            </div>

            <div className="vs-scan-fields-grid">
              <div>
                <span>Name:</span> <strong>{scanResult.extracted?.fullName || "—"}</strong>
              </div>
              <div>
                <span>Age:</span> <strong>{scanResult.extracted?.age || "—"}</strong>
              </div>
              <div>
                <span>Village:</span> <strong>{scanResult.extracted?.village || "—"}</strong>
              </div>
              <div>
                <span>District:</span> <strong>{scanResult.extracted?.district || "—"}</strong>
              </div>
              <div>
                <span>ID No:</span> <strong>{scanResult.extracted?.documentNumber || "—"}</strong>
              </div>
            </div>

            {scanResult.crossCheck?.mismatches?.length > 0 && (
              <div className="vs-alert vs-alert-warn">
                <AlertTriangle size={14} />
                <span>
                  Mismatch:{" "}
                  {scanResult.crossCheck.mismatches
                    .map((m) => `${m.field}: form="${m.formValue}" vs doc="${m.documentValue}"`)
                    .join("; ")}
                </span>
              </div>
            )}

            <div className="vs-confirm-row">
              <button
                type="button"
                className={`vs-btn ${documentVerified ? "vs-btn-success" : "vs-btn-primary"}`}
                onClick={() => onConfirmDocument(!documentVerified)}
              >
                <CheckCircle2 size={15} />
                <span>
                  {documentVerified
                    ? "Verified & Confirmed by User"
                    : "Confirm Extracted Details Match"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
