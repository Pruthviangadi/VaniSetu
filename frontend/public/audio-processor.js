class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._targetSampleRate = 16000;
    this._chunkSamples = 1600; // 100ms at 16kHz for low-latency + low-bandwidth streaming
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channel = input[0];
    const ratio = sampleRate / this._targetSampleRate;

    let energy = 0;
    for (let i = 0; i < channel.length; i++) {
      energy += channel[i] * channel[i];
    }
    const rms = Math.sqrt(energy / channel.length);

    // Simple linear resampling from AudioContext sampleRate to 16kHz
    for (let pos = 0; pos < channel.length; pos += ratio) {
      const idx = Math.floor(pos);
      const sample = Math.max(-1, Math.min(1, channel[idx]));
      this._buffer.push(sample < 0 ? sample * 0x8000 : sample * 0x7fff);
    }

    if (this._buffer.length >= this._chunkSamples) {
      const chunk = new Int16Array(this._buffer.splice(0, this._chunkSamples));
      this.port.postMessage(
        {
          type: "audio_chunk",
          pcmBuffer: chunk.buffer,
          rms,
        },
        [chunk.buffer]
      );
    } else {
      this.port.postMessage({ type: "rms", rms });
    }

    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);

