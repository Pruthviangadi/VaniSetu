function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export class VoiceAudioEngine {
  constructor({ onAudioChunk, onLevel, onLocalBargeIn }) {
    this.onAudioChunk = onAudioChunk;
    this.onLevel = onLevel;
    this.onLocalBargeIn = onLocalBargeIn;
    this.captureCtx = null;
    this.playbackCtx = null;
    this.mediaStream = null;
    this.workletNode = null;
    this.nextPlayTime = 0;
    this.activeSources = new Set();
    this.isPlayingAi = false;
    this.bargeInCooldownMs = 0;
  }

  async startMic() {
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.captureCtx = new AudioCtx({ sampleRate: 16000 });
    if (this.captureCtx.state === "suspended") {
      await this.captureCtx.resume();
    }

    await this.captureCtx.audioWorklet.addModule("/audio-processor.js");
    const source = this.captureCtx.createMediaStreamSource(this.mediaStream);
    this.workletNode = new AudioWorkletNode(this.captureCtx, "pcm-capture-processor");

    this.workletNode.port.onmessage = (event) => {
      const msg = event.data;
      if (msg.rms !== undefined && this.onLevel) {
        this.onLevel(Math.min(1, msg.rms * 6));
      }

      // Immediate client-side barge-in: if AI is speaking and user speech crosses threshold
      if (this.isPlayingAi && msg.rms > 0.045 && Date.now() > this.bargeInCooldownMs) {
        this.bargeInCooldownMs = Date.now() + 700;
        this.stopPlayback();
        if (this.onLocalBargeIn) this.onLocalBargeIn();
      }

      if (msg.type === "audio_chunk" && msg.pcmBuffer && this.onAudioChunk) {
        this.onAudioChunk(arrayBufferToBase64(msg.pcmBuffer));
      }
    };

    source.connect(this.workletNode);
    this.workletNode.connect(this.captureCtx.destination);
  }

  ensurePlaybackContext() {
    if (!this.playbackCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.playbackCtx = new AudioCtx({ sampleRate: 24000 });
    }
    if (this.playbackCtx.state === "suspended") {
      this.playbackCtx.resume();
    }
    return this.playbackCtx;
  }

  playPcm24k(base64Data) {
    const ctx = this.ensurePlaybackContext();
    const int16 = base64ToInt16Array(base64Data);
    if (!int16.length) return;

    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    if (this.nextPlayTime < now) {
      this.nextPlayTime = now + 0.02;
    }

    this.isPlayingAi = true;
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.isPlayingAi = false;
      }
    };

    source.start(this.nextPlayTime);
    this.nextPlayTime += audioBuffer.duration;
  }

  stopPlayback() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    if (this.playbackCtx) {
      this.nextPlayTime = this.playbackCtx.currentTime;
    }
    this.isPlayingAi = false;
  }

  stopMic() {
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.captureCtx) {
      this.captureCtx.close();
      this.captureCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  destroy() {
    this.stopMic();
    this.stopPlayback();
    if (this.playbackCtx) {
      this.playbackCtx.close();
      this.playbackCtx = null;
    }
  }
}

