import { SIGNAL_SCHEMA_DOC } from '../engine/pluginBus'
import type { AppController } from '../hooks/usePass2'

export function CalibrationCard({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Personal Calibration</h2>
        <p>30-second baseline, or Demo 5s for investor pitches. Profile persists in localStorage.</p>
      </div>
      <div className="card-actions">
        <button type="button" className="btn" onClick={() => app.startWizard('full')}>
          Start 30s calibration
        </button>
        <button type="button" className="btn amber" onClick={() => app.startWizard('demo')}>
          Demo 5s
        </button>
      </div>
      {app.calibration ? (
        <p className="muted">
          Last calibrated {new Date(app.calibration.calibratedAt).toLocaleString()} · WPM {app.calibration.typingWpm.toFixed(0)} ·
          dwell {Math.round(app.calibration.dwellMs)}ms · noise {app.calibration.noiseFloor.toFixed(2)} · auto{' '}
          {app.thresholds.auto.toFixed(2)} · debounce {app.thresholds.debounceMs}ms
        </p>
      ) : (
        <p className="muted">No calibration profile yet. Default thresholds are active.</p>
      )}
    </section>
  )
}

export function OsContextPanel({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Native OS Context</h2>
        <p>Tauri reads window title, focused app, and clipboard type. Browser preview uses a safe fallback.</p>
      </div>
      <label className="toggle">
        <input type="checkbox" checked={app.autoContext} onChange={(event) => app.setAutoContext(event.target.checked)} />
        Auto-switch Engineering / Trading Desk / Writing / Docs / Home Lab
      </label>
      <dl className="zone-readout">
        <div>
          <dt>App</dt>
          <dd>{app.osContext.appName}</dd>
        </div>
        <div>
          <dt>Window</dt>
          <dd>{app.osContext.windowTitle}</dd>
        </div>
        <div>
          <dt>Clipboard</dt>
          <dd>{app.osContext.clipboardKind}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>{app.osContext.source}</dd>
        </div>
      </dl>
    </section>
  )
}

export function OllamaPanel({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Local Ollama Intent Engine</h2>
        <p>Default localhost:11434. Point this at a Tailscale or LAN M5 MacBook Pro endpoint when needed.</p>
      </div>
      <div className="bci-toolbar">
        <input
          value={app.ollama.endpoint}
          onChange={(event) => app.setOllamaEndpoint(event.target.value)}
          aria-label="Ollama endpoint"
        />
        <select value={app.ollama.model} onChange={(event) => app.setOllamaModel(event.target.value)}>
          {[app.ollama.model, ...app.ollama.models.filter((model) => model !== app.ollama.model)].map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </select>
        <button type="button" className="btn tiny" onClick={() => void app.pingOllama()}>
          Ping
        </button>
      </div>
      <p className={app.ollama.reachable ? 'ok' : 'muted'}>
        {app.ollama.latencyMs === null
          ? 'Not checked yet · deterministic fusion fallback is active'
          : app.ollama.reachable
            ? `Reachable · ${app.ollama.latencyMs} ms · ${app.ollama.usingFallback ? 'fallback ranker' : 'Ollama ranking live'}`
            : `Offline · deterministic fusion fallback${app.ollama.lastError ? ` · ${app.ollama.lastError}` : ''}`}
      </p>
    </section>
  )
}

export function ProofBenchmark({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Investor Proof & Benchmark</h2>
        <p>Replay a recorded multi-modal session and compare manual clicks vs the intent rail.</p>
      </div>
      <div className="card-actions">
        <button type="button" className={app.replayOn ? 'btn on' : 'btn'} onClick={() => app.setReplayOn(!app.replayOn)}>
          {app.replayOn ? 'Stop replay' : 'Play recorded session'}
        </button>
      </div>
      {app.replayEvent ? (
        <p className="transcript">
          Replay · {app.replayEvent.channel} · {app.replayEvent.label}
        </p>
      ) : null}
      <div className="loop-stats">
        <div>
          <span>Clicks saved</span>
          <strong>{app.benchmark.clicksSaved}</strong>
        </div>
        <div>
          <span>Telepathy actions</span>
          <strong>{app.benchmark.telepathyActions}</strong>
        </div>
        <div>
          <span>Time saved</span>
          <strong>{Math.round(app.timeSavedMs)} ms</strong>
        </div>
      </div>
    </section>
  )
}

export function PluginBusInspector({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Plugin Bus Inspector</h2>
        <p>Versioned telepathy.signal.v1 adapters. UI stays the same when a new wearable is dropped in.</p>
      </div>
      <input
        value={app.pluginEndpoint}
        onChange={(event) => app.setPluginEndpoint(event.target.value)}
        aria-label="Plugin bus WebSocket"
      />
      <div className="sensor-grid">
        {app.adapters.map((adapter) => (
          <article key={adapter.id} className="sensor-card">
            <header>
              <h3>{adapter.label}</h3>
              <span className={`tag ${adapter.status === 'connected' ? 'live' : 'sim'}`}>{adapter.status}</span>
            </header>
            <pre>{adapter.lastEvent ? JSON.stringify(adapter.lastEvent, null, 2) : 'Waiting for event'}</pre>
          </article>
        ))}
      </div>
      <details>
        <summary>telepathy.signal.v1 schema</summary>
        <pre>{SIGNAL_SCHEMA_DOC}</pre>
      </details>
    </section>
  )
}

export function BciOnboarding({ app }: { app: AppController }) {
  const quality = app.bci.latest.map((value) => Math.min(1, Math.abs(value) / 40))
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>BCI Onboarding</h2>
        <p>Live non-invasive pairing for OpenBCI, Muse, and LSL. Clinical implant flow is a labeled simulation.</p>
      </div>
      <div className="card-actions">
        {(['openbci', 'muse', 'lsl'] as const).map((device) => (
          <button
            key={device}
            type="button"
            className={app.bciDevice === device ? 'btn tiny on' : 'btn tiny'}
            onClick={() => app.setBciDevice(device)}
          >
            {device}
          </button>
        ))}
        <button type="button" className="btn tiny" onClick={() => app.setChannelMode('bci', 'live')}>
          Pair live stream
        </button>
        <button type="button" className="btn tiny" onClick={() => app.startWizard('demo')}>
          Calibrate headset
        </button>
      </div>
      <div className="bands">
        {quality.map((value, index) => (
          <div key={index}>
            <span>CH{index + 1}</span>
            <div className="meter">
              <span style={{ width: `${Math.round((1 - value) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="muted">Signal quality / impedance proxy from live or simulated channel amplitude. Lower bars mean quieter channels.</p>
      <button type="button" className="btn" onClick={() => app.setClinicalOpen(!app.clinicalOpen)}>
        {app.clinicalOpen ? 'Hide clinical profile' : 'Show clinical adapter profile'}
      </button>
      {app.clinicalOpen ? (
        <article className="gate">
          <strong>SIMULATED CLINICAL PROFILE (DEMO ONLY)</strong>
          <p>
            This panel shows how the same OS Accessibility / Bluetooth HID intent bridge could later accept a clinical BCI.
            Telepathy is not pairing with a real medical implant.
          </p>
        </article>
      ) : null}
    </section>
  )
}
