import Header from "./components/Header";
import TelemetryPanel from "./components/TelemetryPanel";
import VoiceAssistant from "./components/VoiceAssistant";
import ApplicationForm from "./components/ApplicationForm";
import { useVoiceAssistant } from "./hooks/useVoiceAssistant";
import "./App.css";

export default function App() {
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

  return (
    <div className="vs-shell">
      <Header
        language={language}
        onLanguageChange={changeLanguage}
        connectionState={connectionState}
        engineMode={engineMode}
        persistenceMode={persistenceMode}
        onReset={resetDemo}
      />

      {errorMsg && (
        <div className="vs-banner-error" role="alert">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg("")}>
            Dismiss
          </button>
        </div>
      )}

      <TelemetryPanel metrics={metrics} />

      <main className="vs-split-grid">
        <VoiceAssistant
          connectionState={connectionState}
          micActive={micActive}
          aiSpeaking={aiSpeaking}
          audioLevel={audioLevel}
          bargeInFlash={bargeInFlash}
          noisyTestMode={noisyTestMode}
          onToggleNoisyMode={setNoisyTestMode}
          transcript={transcript}
          searchResults={searchResults}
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
  );
}

