// Configurable unit pricing assumptions (USD) for transparent hackathon unit economics
const PRICING = {
  audioInputPerSecondUsd: 0.00018, // ~25 tokens/sec audio input
  audioOutputPerSecondUsd: 0.00072, // ~25 tokens/sec audio output
  visionFramePerCallUsd: 0.00025, // Gemini Flash single image extraction
  vertexSearchPerQueryUsd: 0.0015, // Vertex AI Search standard query
  firestoreWriteUsd: 0.0000018, // Cloud Firestore document write
  cloudRunComputePerSecUsd: 0.000024, // 1 vCPU / 512MB active request time
  usdToInr: 84.5,
};

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]);
}

class TelemetryStore {
  constructor() {
    this.sessions = new Map();
    this.completedSessionsCount = 0;
    this.aggregateCostUsd = 0;
    this.globalLatenciesMs = [];
    this.globalBargeIns = 0;
    this.globalCodeSwitchTurns = 0;
  }

  startSession(sessionId, language = "Kannada") {
    const session = {
      sessionId,
      language,
      startedAt: Date.now(),
      latenciesMs: [],
      bargeInCount: 0,
      bargeInSuccessCount: 0,
      turnsCount: 0,
      codeSwitchTurns: 0,
      noisyModeActive: false,
      audioInputSeconds: 0,
      audioOutputSeconds: 0,
      visionCalls: 0,
      searchCalls: 0,
      firestoreWrites: 0,
      toolCallsCount: 0,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  recordLatency(sessionId, latencyMs) {
    if (!Number.isFinite(latencyMs) || latencyMs <= 0 || latencyMs > 30000) return;
    const rounded = Math.round(latencyMs);
    this.globalLatenciesMs.push(rounded);
    if (this.globalLatenciesMs.length > 500) {
      this.globalLatenciesMs.shift();
    }
    const session = this.sessions.get(sessionId);
    if (session) {
      session.latenciesMs.push(rounded);
    }
  }

  recordBargeIn(sessionId, stoppedCleanly = true) {
    this.globalBargeIns += 1;
    const session = this.sessions.get(sessionId);
    if (session) {
      session.bargeInCount += 1;
      if (stoppedCleanly) session.bargeInSuccessCount += 1;
    }
  }

  recordTurn(sessionId, { isCodeSwitched = false, noisyMode = false } = {}) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.turnsCount += 1;
      if (isCodeSwitched) {
        session.codeSwitchTurns += 1;
        this.globalCodeSwitchTurns += 1;
      }
      if (noisyMode) {
        session.noisyModeActive = true;
      }
    }
  }

  addUsage(sessionId, usageDelta = {}) {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.audioInputSeconds += usageDelta.audioInputSeconds || 0;
    session.audioOutputSeconds += usageDelta.audioOutputSeconds || 0;
    session.visionCalls += usageDelta.visionCalls || 0;
    session.searchCalls += usageDelta.searchCalls || 0;
    session.firestoreWrites += usageDelta.firestoreWrites || 0;
    session.toolCallsCount += usageDelta.toolCallsCount || 0;
  }

  computeSessionCost(session) {
    if (!session) {
      return { totalUsd: 0, totalInr: 0, breakdown: {} };
    }
    const durationSec = Math.max(1, (Date.now() - session.startedAt) / 1000);
    const audioInUsd = session.audioInputSeconds * PRICING.audioInputPerSecondUsd;
    const audioOutUsd = session.audioOutputSeconds * PRICING.audioOutputPerSecondUsd;
    const visionUsd = session.visionCalls * PRICING.visionFramePerCallUsd;
    const searchUsd = session.searchCalls * PRICING.vertexSearchPerQueryUsd;
    const firestoreUsd = session.firestoreWrites * PRICING.firestoreWriteUsd;
    const cloudRunUsd = Math.min(durationSec, 600) * PRICING.cloudRunComputePerSecUsd * 0.25;

    const totalUsd = audioInUsd + audioOutUsd + visionUsd + searchUsd + firestoreUsd + cloudRunUsd;

    return {
      totalUsd: Number(totalUsd.toFixed(6)),
      totalInr: Number((totalUsd * PRICING.usdToInr).toFixed(4)),
      breakdown: {
        geminiLiveAudioUsd: Number((audioInUsd + audioOutUsd).toFixed(6)),
        geminiVisionUsd: Number(visionUsd.toFixed(6)),
        vertexSearchUsd: Number(searchUsd.toFixed(6)),
        firestoreUsd: Number(firestoreUsd.toFixed(6)),
        cloudRunUsd: Number(cloudRunUsd.toFixed(6)),
      },
    };
  }

  getMetricsSnapshot(sessionId) {
    const session = sessionId ? this.sessions.get(sessionId) : null;
    const sessionCost = this.computeSessionCost(session);

    let totalMeasuredCostUsd = 0;
    for (const s of this.sessions.values()) {
      totalMeasuredCostUsd += this.computeSessionCost(s).totalUsd;
    }
    const totalSessions = Math.max(1, this.sessions.size);
    const avgCostPerSessionUsd = totalMeasuredCostUsd / totalSessions;

    const latencies = session?.latenciesMs?.length ? session.latenciesMs : this.globalLatenciesMs;

    return {
      sessionId: sessionId || null,
      latency: {
        samples: latencies.length,
        lastMs: latencies.length ? latencies[latencies.length - 1] : null,
        medianMs: percentile(latencies, 50),
        p95Ms: percentile(latencies, 95),
      },
      bargeIn: {
        sessionCount: session?.bargeInCount || 0,
        globalCount: this.globalBargeIns,
        successRatePct:
          session && session.bargeInCount > 0
            ? Math.round((session.bargeInSuccessCount / session.bargeInCount) * 100)
            : 100,
      },
      turns: {
        total: session?.turnsCount || 0,
        codeSwitched: session?.codeSwitchTurns || 0,
        toolCalls: session?.toolCallsCount || 0,
      },
      unitEconomics: {
        sessionCostUsd: sessionCost.totalUsd,
        sessionCostInr: sessionCost.totalInr,
        breakdown: sessionCost.breakdown,
        totalMeasuredCostUsd: Number(totalMeasuredCostUsd.toFixed(6)),
        totalSessions: this.sessions.size,
        costPerSessionUsd: Number(avgCostPerSessionUsd.toFixed(6)),
        costPerSessionInr: Number((avgCostPerSessionUsd * PRICING.usdToInr).toFixed(4)),
        formula: "Cost per session = Total measured AI and cloud cost / Number of sessions",
        pricingModel: PRICING,
      },
    };
  }
}

export const telemetryStore = new TelemetryStore();

