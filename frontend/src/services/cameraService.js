export async function startCameraStream(videoElement) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });
  if (videoElement) {
    videoElement.srcObject = stream;
    await videoElement.play();
  }
  return stream;
}

export function stopCameraStream(stream) {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export function captureVideoFrameBase64(videoElement) {
  const canvas = document.createElement("canvas");
  const width = videoElement.videoWidth || 640;
  const height = videoElement.videoHeight || 480;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(videoElement, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/**
 * Generates a realistic dummy ID card image on an offscreen canvas so judges/testers
 * can test Gemini Vision OCR without holding a real personal ID on camera.
 */
export function generateSampleDummyIdBase64() {
  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0f766e";
  ctx.fillRect(0, 0, canvas.width, 76);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("STATE HEALTH DEMO ID CARD (SAMPLE ONLY)", 28, 46);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 100, 140, 175);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(26, 102, 136, 171);
  ctx.fillStyle = "#475569";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("PHOTO", 64, 192);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("Name: Pruthvi Gowda", 190, 138);
  ctx.font = "20px sans-serif";
  ctx.fillText("Age: 32   |   Gender: Male", 190, 180);
  ctx.fillText("Village: Lakshmeshwar", 190, 222);
  ctx.fillText("Taluk: Shirahatti   |   District: Gadag", 190, 264);
  ctx.fillStyle = "#0f766e";
  ctx.font = "bold 22px monospace";
  ctx.fillText("ID NO: DEMO-KA-8842", 190, 322);

  ctx.fillStyle = "#64748b";
  ctx.font = "14px sans-serif";
  ctx.fillText("FICTIONAL PROTOTYPE DOCUMENT FOR HACKATHON DEMO ONLY", 28, 424);

  return canvas.toDataURL("image/jpeg", 0.9);
}

