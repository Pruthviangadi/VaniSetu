import { useState } from "react";
import Header from "./components/Header";
import LandingPage from "./components/LandingPage";
import TelemetryPanel from "./components/TelemetryPanel";
import VoiceAssistant from "./components/VoiceAssistant";
import ApplicationForm from "./components/ApplicationForm";
import SchemesView from "./components/SchemesView";
import { useVoiceAssistant } from "./hooks/useVoiceAssistant";
import "./App.css";

export default function App() {
  const [activeView, setActiveView] = useState("landing"); // landing | workspace | schemes | metrics

  const {
    language,
    changeLanguage,
    connectionState,
    engineMode,
    persistenceMode,
    micActive,
    aiSpeaking,
    audioLevel,
    bargeInFlash,
    noisyTestMode,
    setNoisyTestMode,
    transcript,
    formState,
    highlightedFields,
    metrics,
    searchResults,
    searchSource,
    searchLoading,
    submittedApps,
    errorMsg,
    setErrorMsg,
    connectLiveSocket,
    disconnectLive,
    triggerManualBargeIn,
    sendUserUtterance,
    editFormField,
    scanDocument,
    confirmScannedDocument,
    querySchemes,
    submitForm,
    resetDemo,
  } = useVoiceAssistant();

  const handleSelectLanguageAndStart = (selectedLang) => {
    changeLanguage(selectedLang);
    setActiveView("workspace");
  };

  return (
    <div className="vs-app-root">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        language={language}
        onLanguageChange={changeLanguage}
        connectionState={connectionState}
        engineMode={engineMode}
        persistenceMode={persistenceMode}
        onReset={resetDemo}
      />

      <div className="vs-shell">
        {errorMsg && (
          <div className="vs-banner-error" role="alert">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg("")}>
              Dismiss
            </button>
          </div>
        )}

        {activeView === "landing" && (
          <LandingPage
            language={language}
            engineMode={engineMode}
            persistenceMode={persistenceMode}
            submittedCount={submittedApps.length}
            searchResults={searchResults}
            searchLoading={searchLoading}
            onSelectLanguageAndStart={handleSelectLanguageAndStart}
            onNavigate={setActiveView}
            onSearchQuery={querySchemes}
          />
        )}

        {activeView === "workspace" && (
          <div className="vs-workspace-view">
            <TelemetryPanel metrics={metrics} />
            <main className="vs-split-grid">
              <VoiceAssistant
                language={language}
                onLanguageChange={changeLanguage}
                connectionState={connectionState}
                micActive={micActive}
                aiSpeaking={aiSpeaking}
                audioLevel={audioLevel}
                bargeInFlash={bargeInFlash}
                noisyTestMode={noisyTestMode}
                onToggleNoisyMode={setNoisyTestMode}
                transcript={transcript}
                searchResults={searchResults}
                searchSource={searchSource}
                searchLoading={searchLoading}
                onStartVoice={connectLiveSocket}
                onStopVoice={disconnectLive}
                onBargeIn={triggerManualBargeIn}
                onSendText={sendUserUtterance}
                onSearchQuery={querySchemes}
              />

              <ApplicationForm
                formState={formState}
                highlightedFields={highlightedFields}
                submittedApps={submittedApps}
                onEditField={editFormField}
                onScanDocument={scanDocument}
                onConfirmDocument={confirmScannedDocument}
                onSubmitForm={submitForm}
              />
            </main>
          </div>
        )}

        {activeView === "schemes" && (
          <SchemesView
            searchResults={searchResults}
            searchSource={searchSource}
            searchLoading={searchLoading}
            onSearchQuery={querySchemes}
            onStartEnrollment={() => setActiveView("workspace")}
          />
        )}

        {activeView === "metrics" && (
          <div className="vs-metrics-page">
            <div className="vs-panel">
              <div className="vs-panel-header">
                <div>
                  <h2>Real-Time Latency, Barge-In &amp; Unit Economics</h2>
                  <p className="vs-muted">
                    Live telemetry measured across active WebSocket voice turns and cloud calls.
                  </p>
                </div>
                <button
                  type="button"
                  className="vs-btn vs-btn-gradient"
                  onClick={() => setActiveView("workspace")}
                >
                  Open Live Workspace
                </button>
              </div>
              <TelemetryPanel metrics={metrics} />
            </div>

            {submittedApps.length > 0 && (
              <div className="vs-panel">
                <h3>Submitted Application Records ({submittedApps.length})</h3>
                <div className="vs-recent-list">
                  {submittedApps.map((app) => (
                    <div key={app.applicationId} className="vs-recent-item">
                      <div>
                        <strong>{app.applicantName}</strong> · {app.village}, {app.district}
                        <div className="vs-muted vs-small">
                          {app.applicationId} · {app.preferredLanguage} · {app.documentStatus}
                        </div>
                      </div>
                      <span className="vs-badge vs-badge-teal">{app.applicationStatus}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
