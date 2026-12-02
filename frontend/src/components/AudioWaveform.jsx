import { useMemo } from "react";

const BAR_COUNT = 32;

export default function AudioWaveform({ active, aiSpeaking, audioLevel, bargeInFlash }) {
  const bars = useMemo(() => {
    return Array.from({ length: BAR_COUNT }, (_, idx) => {
      const centerDist = Math.abs(idx - BAR_COUNT / 2) / (BAR_COUNT / 2);
      const envelope = 1 - centerDist * 0.6;
      const dynamic = active
        ? Math.max(0.16, Math.min(1, audioLevel * envelope * (0.78 + ((idx * 17) % 10) / 13)))
        : aiSpeaking
          ? 0.28 + 0.56 * envelope * Math.abs(Math.sin(idx * 0.72 + Date.now() / 160))
          : 0.14 + 0.08 * envelope;
      return Math.round(dynamic * 100);
    });
  }, [active, aiSpeaking, audioLevel]);

  const statusClass = bargeInFlash
    ? "barge-in"
    : aiSpeaking
      ? "speaking"
      : active
        ? "listening"
        : "idle";

  return (
    <div className={`vs-waveform-box ${statusClass}`}>
      <div className="vs-waveform-meta">
        <span className="vs-wave-state">
          <span className={`vs-wave-dot ${statusClass}`} />
          {bargeInFlash
            ? "Barge-In Detected — AI Playback Stopped"
            : aiSpeaking
              ? "VaniSetu Speaking — Speak anytime to interrupt"
              : active
                ? "Listening Live — 16kHz PCM AudioWorklet"
                : "Microphone Ready — Tap mic to start"}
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
