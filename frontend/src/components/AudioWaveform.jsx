import { useMemo } from "react";

const BAR_COUNT = 28;

export default function AudioWaveform({ active, aiSpeaking, audioLevel, bargeInFlash }) {
  const bars = useMemo(() => {
    return Array.from({ length: BAR_COUNT }, (_, idx) => {
      const centerDist = Math.abs(idx - BAR_COUNT / 2) / (BAR_COUNT / 2);
      const envelope = 1 - centerDist * 0.65;
      const dynamic = active
        ? Math.max(0.14, Math.min(1, audioLevel * envelope * (0.75 + ((idx * 17) % 10) / 14)))
        : aiSpeaking
          ? 0.25 + 0.55 * envelope * Math.abs(Math.sin(idx * 0.8 + Date.now() / 180))
          : 0.12;
      return Math.round(dynamic * 100);
    });
  }, [active, aiSpeaking, audioLevel]);

  return (
    <div className={`vs-waveform-box ${bargeInFlash ? "barge-in" : ""}`}>
      <div className="vs-waveform-meta">
        <span className="vs-wave-state">
          {bargeInFlash
            ? "⚡ Barge-In Detected — AI Playback Stopped"
            : aiSpeaking
              ? "🔊 VaniSetu Speaking (Interrupt anytime)"
              : active
                ? "🎙️ Listening (16kHz PCM AudioWorklet)"
                : "⏸️ Microphone Idle"}
        </span>
        <span className="vs-wave-rate">16kHz In · 24kHz Out</span>
      </div>

      <div className="vs-waveform-bars" aria-hidden="true">
        {bars.map((heightPct, i) => (
          <span
            key={i}
            className={`vs-bar ${aiSpeaking ? "ai" : active ? "mic" : ""}`}
            style={{ height: `${heightPct}%` }}
          />
        ))}
      </div>
    </div>
  );
}

