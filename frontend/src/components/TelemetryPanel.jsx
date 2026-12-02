import { Activity, Cpu, DollarSign, Zap } from "lucide-react";

export default function TelemetryPanel({ metrics }) {
  const latency = metrics?.latency || {};
  const bargeIn = metrics?.bargeIn || {};
  const turns = metrics?.turns || {};
  const unit = metrics?.unitEconomics || {};

  return (
    <section className="vs-telemetry-strip" aria-label="Measured performance and unit economics">
      <div className="vs-metric-card">
        <div className="vs-metric-top">
          <span className="vs-metric-title">Voice Latency (TTFA)</span>
          <span className="vs-metric-icon blue">
            <Activity size={15} />
          </span>
        </div>
        <div className="vs-metric-value">{latency.lastMs ? `${latency.lastMs} ms` : "—"}</div>
        <div className="vs-metric-sub">
          Median: {latency.medianMs || 0} ms · P95: {latency.p95Ms || 0} ms ({latency.samples || 0}{" "}
          samples)
        </div>
      </div>

      <div className="vs-metric-card">
        <div className="vs-metric-top">
          <span className="vs-metric-title">Barge-In Handling</span>
          <span className="vs-metric-icon cyan">
            <Zap size={15} />
          </span>
        </div>
        <div className="vs-metric-value">{bargeIn.sessionCount || 0} interrupts</div>
        <div className="vs-metric-sub">
          Stop-playback rate: {bargeIn.successRatePct ?? 100}% · Global: {bargeIn.globalCount || 0}
        </div>
      </div>

      <div className="vs-metric-card">
        <div className="vs-metric-top">
          <span className="vs-metric-title">Code-Switching &amp; Tools</span>
          <span className="vs-metric-icon teal">
            <Cpu size={15} />
          </span>
        </div>
        <div className="vs-metric-value">
          {turns.codeSwitched || 0} / {turns.total || 0} turns
        </div>
        <div className="vs-metric-sub">
          Validated tool calls executed: {turns.toolCalls || 0}
        </div>
      </div>

      <div className="vs-metric-card vs-metric-highlight">
        <div className="vs-metric-top">
          <span className="vs-metric-title">Measured Unit Economics</span>
          <span className="vs-metric-icon gradient">
            <DollarSign size={15} />
          </span>
        </div>
        <div className="vs-metric-value">
          ₹{unit.costPerSessionInr ?? "0.0000"}{" "}
          <span className="vs-small-usd">(${unit.costPerSessionUsd ?? "0.000000"}/sess)</span>
        </div>
        <div className="vs-metric-sub">
          Total cost (${unit.totalMeasuredCostUsd ?? 0}) / {unit.totalSessions || 1} session(s)
        </div>
      </div>
    </section>
  );
}
