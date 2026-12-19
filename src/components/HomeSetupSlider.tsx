import { useEffect, useRef } from 'react'
import { HOME_MODULES, LEARN_DRILLS, canRecord, moduleFromGaze } from '../engine/homeSetup'
import type { AppController } from '../hooks/useHomeSetup'
import type { PluginAdapterId } from '../engine/types'

const ADAPTER_LABELS: Record<PluginAdapterId, string> = {
  airpods: 'AirPods',
  'apple-watch': 'Apple Watch',
  tobii: 'Tobii',
  openbci: 'OpenBCI',
  muse: 'Muse',
  lsl: 'LSL',
}

export function HomeSetupSlider({ app }: { app: AppController }) {
  const dwellTimer = useRef<number | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      if (app.pitchOpen || app.wizardOpen) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        app.stepModule(1)
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        app.stepModule(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [app])

  useEffect(() => {
    if (app.vision.zone !== 'dwell' || app.activeModule === 'learn') return
    const hovered = document.querySelector<HTMLElement>('.home-card:hover')
    const id = hovered?.dataset.module
    if (id === 'calibrate' || id === 'learn' || id === 'device' || id === 'data' || id === 'charging' || id === 'update' || id === 'settings') {
      app.openModule(id)
      return
    }
    if (app.modes.gaze === 'live') app.openModule(moduleFromGaze(app.vision.gazeX < 0.33 ? 'left' : app.vision.gazeX > 0.66 ? 'right' : 'center', true, app.activeModule))
  }, [app, app.vision.zone, app.vision.dwellMs])

  const armDwell = (id: (typeof HOME_MODULES)[number]['id']) => {
    if (dwellTimer.current) window.clearTimeout(dwellTimer.current)
    const wait = Math.max(450, app.calibration?.dwellMs ?? 700)
    dwellTimer.current = window.setTimeout(() => app.openModule(id), wait)
  }

  const clearDwell = () => {
    if (dwellTimer.current) window.clearTimeout(dwellTimer.current)
    dwellTimer.current = null
  }

  return (
    <section className="home-setup" aria-label="Home Setup Slider">
      <div className="home-setup-head">
        <div>
          <p className="eyebrow">Home Setup</p>
          <h2>Setup slider</h2>
          <p className="muted">Arrow keys, pill dots, click, or gaze/dwell hover opens a working module.</p>
        </div>
        <div className="home-pills" role="tablist" aria-label="Setup modules">
          {HOME_MODULES.map((module) => (
            <button
              key={module.id}
              type="button"
              role="tab"
              aria-selected={app.activeModule === module.id}
              className={app.activeModule === module.id ? 'pill on' : 'pill'}
              onClick={() => app.openModule(module.id)}
            >
              {module.title}
            </button>
          ))}
        </div>
      </div>
      <div
        className="home-track"
        tabIndex={0}
      >
        {HOME_MODULES.map((module) => (
          <button
            key={module.id}
            id={`home-card-${module.id}`}
            data-module={module.id}
            type="button"
            className={app.activeModule === module.id ? 'home-card on' : 'home-card'}
            onClick={() => app.openModule(module.id)}
            onMouseEnter={() => armDwell(module.id)}
            onMouseLeave={clearDwell}
            onFocus={() => app.openModule(module.id)}
          >
            <span className="eyebrow">{module.title}</span>
            <strong>{module.blurb}</strong>
            <ModulePeek app={app} id={module.id} />
          </button>
        ))}
      </div>
      <div id="home-workspace" className="home-workspace">
        <HomeWorkspace app={app} />
      </div>
    </section>
  )
}

function ModulePeek({ app, id }: { app: AppController; id: (typeof HOME_MODULES)[number]['id'] }) {
  switch (id) {
    case 'calibrate':
      return <span>{app.calibration ? `Last ${new Date(app.calibration.calibratedAt).toLocaleString()}` : 'Not calibrated'}</span>
    case 'learn':
      return <span>{Math.round(app.learnProgress * 100)}% complete</span>
    case 'device':
      return <span>{app.devices.targetOs} · {app.devices.bridgeMode}</span>
    case 'data':
      return <span>{app.recording ? 'Recording' : `${app.recordings.length} local traces`}</span>
    case 'charging':
      return <span>{app.batteries[0]?.source === 'browser' ? `${Math.round((app.batteries[0]?.level ?? 0) * 100)}% host` : 'Host battery unavailable'}</span>
    case 'update':
      return <span>v{app.appVersion} · {app.settings.updateChannel}</span>
    case 'settings':
      return <span>Ollama {app.ollama.endpoint.replace('http://', '')}</span>
    default: {
      const exhaustive: never = id
      return exhaustive
    }
  }
}

function HomeWorkspace({ app }: { app: AppController }) {
  switch (app.activeModule) {
    case 'calibrate':
      return <CalibrateWorkspace app={app} />
    case 'learn':
      return <LearnWorkspace app={app} />
    case 'device':
      return <DeviceWorkspace app={app} />
    case 'data':
      return <DataWorkspace app={app} />
    case 'charging':
      return <ChargingWorkspace app={app} />
    case 'update':
      return <UpdateWorkspace app={app} />
    case 'settings':
      return <SettingsWorkspace app={app} />
    default: {
      const exhaustive: never = app.activeModule
      return exhaustive
    }
  }
}

function CalibrateWorkspace({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Calibrate</h2>
        <p>Measures typing cadence, blink/dwell rhythm, neutral head angle, and EEG/camera noise floor.</p>
      </div>
      <div className="card-actions">
        <button type="button" className="btn" onClick={() => app.startWizard('full')}>Start 30s calibration</button>
        <button type="button" className="btn amber" onClick={() => app.startWizard('demo')}>Demo 5s</button>
      </div>
      {app.calibration ? (
        <dl className="zone-readout">
          <div><dt>Status</dt><dd>Calibrated</dd></div>
          <div><dt>When</dt><dd>{new Date(app.calibration.calibratedAt).toLocaleString()}</dd></div>
          <div><dt>WPM</dt><dd>{app.calibration.typingWpm.toFixed(0)}</dd></div>
          <div><dt>Noise</dt><dd>{app.calibration.noiseFloor.toFixed(2)}</dd></div>
        </dl>
      ) : (
        <p className="muted">Status: waiting for the first calibration. Default thresholds are active.</p>
      )}
    </section>
  )
}

function LearnWorkspace({ app }: { app: AppController }) {
  const completeLearn = app.completeLearn
  const gesture = app.vision.gesture
  const zone = app.vision.zone
  const gazeX = app.vision.gazeX
  const spoken = `${app.voice.lastCommand} ${app.query}`.toLowerCase()
  const learned = app.learn.completed

  useEffect(() => {
    const liveVision = app.modes.gaze === 'live' || app.modes.hands === 'live'
    if (liveVision && (gesture === 'pinch' || gesture === 'swipe-left' || gesture === 'point') && !learned['hand-gesture']?.includes(gesture)) {
      completeLearn('hand-gesture', gesture, `Gesture locked: ${gesture}`)
    }
    if (liveVision && zone === 'dwell') {
      const target = gazeX < 0.33 ? 'left' : gazeX > 0.66 ? 'right' : 'center'
      if (!learned['gaze-dwell']?.includes(target)) completeLearn('gaze-dwell', target, `Dwell locked: ${target}`)
    }
    if (app.modes.voice === 'live' && spoken.includes('open failing test') && !learned['voice-chord']?.includes('voice')) {
      completeLearn('voice-chord', 'voice', 'Voice intent locked')
    }
  }, [app.modes.gaze, app.modes.hands, app.modes.voice, completeLearn, gesture, zone, gazeX, spoken, learned])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        app.completeLearn('voice-chord', 'chord', 'Command chord locked')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [completeLearn])

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Learn</h2>
        <p>Hands-on drills with instant feedback. Progress stays in this browser.</p>
      </div>
      <div className="meter tall"><span style={{ width: `${Math.round(app.learnProgress * 100)}%` }} /></div>
      <p className="ok">{app.learnFeedback}</p>
      <div className="learn-grid">
        {LEARN_DRILLS.map((drill) => (
          <article key={drill.id} className="sensor-card">
            <h3>{drill.title}</h3>
            <p className="muted">{drill.detail}</p>
            <div className="card-actions">
              {drill.targets.map((target) => {
                const done = app.learn.completed[drill.id]?.includes(target.id)
                return (
                  <button
                    key={target.id}
                    type="button"
                    className={done ? 'btn tiny on' : 'btn tiny'}
                    onClick={() => app.completeLearn(drill.id, target.id, `${target.label} locked`)}
                    onMouseEnter={() => {
                      if (drill.id === 'gaze-dwell') {
                        window.setTimeout(() => app.completeLearn(drill.id, target.id, `Dwell locked: ${target.label}`), 650)
                      }
                    }}
                  >
                    {done ? `${target.label} · done` : target.label}
                  </button>
                )
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function DeviceWorkspace({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Device Control</h2>
        <p>Choose the target OS and the cursor / intent bridge. Browser preview stays local.</p>
      </div>
      <button type="button" className="btn" onClick={() => app.openControlPanel('devices')}>Open Control Panel</button>
      <button type="button" className="btn" onClick={app.openQuickSettings}>Open Quick Settings</button>
      <div className="card-actions">
        {(['windows', 'macos', 'browser'] as const).map((os) => (
          <button key={os} type="button" className={app.devices.targetOs === os ? 'btn tiny on' : 'btn tiny'} onClick={() => app.setTargetOs(os)}>
            {os === 'windows' ? 'Windows 11' : os === 'macos' ? 'macOS' : 'Browser'}
          </button>
        ))}
      </div>
      <dl className="zone-readout">
        <div><dt>Target OS</dt><dd>{app.devices.targetOs}</dd></div>
        <div><dt>Runtime</dt><dd>{app.isTauri ? 'Tauri desktop' : 'Browser preview'}</dd></div>
        <div><dt>Bridge</dt><dd>{app.isTauri ? 'Native intent bridge' : 'Browser intent bridge'}</dd></div>
        <div><dt>Mode</dt><dd>{app.devices.bridgeMode}</dd></div>
      </dl>
      <div className="card-actions">
        {(['cursor', 'scroll', 'hud', 'dwell', 'precision'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            className={app.devices.bridgeMode === mode ? 'btn tiny on' : 'btn tiny'}
            onClick={() => {
              app.setBridgeMode(mode)
              if (mode === 'hud' && !app.hudMode) app.toggleHud()
              if (mode !== 'hud' && app.hudMode) app.toggleHud()
            }}
          >
            {mode}
          </button>
        ))}
        <button type="button" className={app.modes.bci === 'live' ? 'btn tiny on' : 'btn tiny'} onClick={() => app.setChannelMode('bci', 'live')}>Pair LSL</button>
        <button type="button" className={app.modes.bci === 'simulated' ? 'btn tiny on' : 'btn tiny'} onClick={() => app.setChannelMode('bci', 'simulated')}>Simulate BCI</button>
      </div>
      <p className={app.bci.error ? 'error' : 'muted'}>
        BCI bridge {app.modes.bci} · {app.bci.status}
        {app.bci.error ? ` · ${app.bci.error}` : app.modes.bci === 'live' ? ` · ${app.endpoint}` : ' · simulated stream'}
      </p>
      <div className="learn-grid">
        {(Object.keys(ADAPTER_LABELS) as PluginAdapterId[]).map((id) => (
          <article key={id} className="sensor-card">
            <header>
              <h3>{ADAPTER_LABELS[id]}</h3>
              <span className={`tag ${app.devices.adapters[id] === 'connected' ? 'live' : 'sim'}`}>{app.devices.adapters[id]}</span>
            </header>
            <div className="card-actions">
              {(['connected', 'simulated', 'offline'] as const).map((status) => (
                <button key={status} type="button" className="btn tiny" onClick={() => app.setAdapterLink(id, status)}>
                  {status}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function DataWorkspace({ app }: { app: AppController }) {
  const allowed = canRecord(app.settings)
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Data Collection</h2>
        <p>Opt-in local recorder. Traces never leave this machine.</p>
      </div>
      <p className="privacy">LOCAL ONLY · ZERO CLOUD UPLOAD</p>
      <label className="toggle">
        <input
          type="checkbox"
          checked={app.settings.localOnly}
          onChange={(event) => app.updateHomeSettings({ localOnly: event.target.checked })}
        />
        Local-only privacy lock
      </label>
      <label className="toggle">
        <input
          type="checkbox"
          checked={app.settings.dataOptIn}
          disabled={!app.settings.localOnly}
          onChange={(event) => app.updateHomeSettings({ dataOptIn: event.target.checked })}
        />
        Opt in to local session recording
      </label>
      <div className="card-actions">
        <button type="button" className="btn" disabled={!allowed || app.recording} onClick={app.startRecording}>Start recording</button>
        <button type="button" className="btn amber" disabled={!app.recording} onClick={app.stopRecording}>Stop recording</button>
        <button type="button" className="btn" onClick={() => app.exportRecordings('json')}>Export JSON</button>
        <button type="button" className="btn" onClick={() => app.exportRecordings('csv')}>Export CSV</button>
      </div>
      <p className="muted">
        {app.recording
          ? `Recording ${app.activeTrace?.events.length ?? 0} local events`
          : allowed
            ? 'Recorder armed. Nothing is uploaded.'
            : 'Enable the local-only lock and opt in before recording.'}
      </p>
      <label className="context">
        Replay selection
        <select value={app.selectedTraceId ?? ''} onChange={(event) => app.setSelectedTraceId(event.target.value)}>
          {app.recordings.length === 0 ? <option value="">No local trace yet</option> : null}
          {app.recordings.map((trace) => (
            <option key={trace.id} value={trace.id}>
              {trace.id} · {trace.events.length} events
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={app.traceReplayOn ? 'btn on' : 'btn'}
        disabled={!app.selectedTrace}
        onClick={() => app.setTraceReplayOn(!app.traceReplayOn)}
      >
        {app.traceReplayOn ? 'Stop trace replay' : 'Replay selected trace'}
      </button>
      {app.traceReplayEvent ? <p className="transcript">Replay · {app.traceReplayEvent.channel} · {app.traceReplayEvent.label}</p> : null}
    </section>
  )
}

function ChargingWorkspace({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Charging</h2>
        <p>Host battery uses the browser Battery API when the runtime exposes it. Wearable rows are labeled SIMULATED in demo mode.</p>
      </div>
      <div className="learn-grid">
        {app.batteries.map((battery) => (
          <article key={battery.id} className="sensor-card">
            <header>
              <h3>{battery.label}</h3>
              <span className={`tag ${battery.simulated ? 'sim' : battery.source === 'browser' ? 'live' : 'off'}`}>
                {battery.simulated ? 'SIMULATED' : battery.source === 'browser' ? 'Live Hardware' : 'Unavailable'}
              </span>
            </header>
            <div className="meter"><span style={{ width: `${Math.round(battery.level * 100)}%` }} /></div>
            <p className="summary">
              {battery.source === 'unavailable' && !battery.simulated
                ? 'Battery API is not available in this browser.'
                : `${Math.round(battery.level * 100)}% · ${battery.charging ? 'Charging' : 'On battery'}`}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

function UpdateWorkspace({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Update</h2>
        <p>Version manager for the web preview and Tauri Windows / macOS channels.</p>
      </div>
      <dl className="zone-readout">
        <div><dt>App</dt><dd>v{app.appVersion}</dd></div>
        <div><dt>Runtime</dt><dd>{app.isTauri ? 'Tauri desktop' : 'Web preview'}</dd></div>
        <div><dt>Channel</dt><dd>{app.settings.updateChannel}</dd></div>
        <div><dt>Schema</dt><dd>telepathy.signal.v1</dd></div>
      </dl>
      <div className="card-actions">
        {(['stable', 'beta', 'local-dev'] as const).map((channel) => (
          <button
            key={channel}
            type="button"
            className={app.settings.updateChannel === channel ? 'btn tiny on' : 'btn tiny'}
            onClick={() => app.setUpdateChannel(channel)}
          >
            {channel}
          </button>
        ))}
        <button type="button" className="btn" onClick={() => void app.runUpdateCheck()} disabled={app.checkingUpdates}>
          {app.checkingUpdates ? 'Checking…' : 'Check for Updates'}
        </button>
      </div>
      {app.updateCheck ? <p className="ok">{app.updateCheck.detail} Current build {app.updateCheck.currentVersion} is current on {app.updateCheck.channel}.</p> : null}
      <ul className="audit">
        {app.adapterCompatibility.map((item) => (
          <li key={item.id}>
            <strong>{item.id}</strong>
            <em>{item.schema} · {item.compatible ? 'compatible' : 'blocked'}</em>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SettingsWorkspace({ app }: { app: AppController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Settings</h2>
        <p>Local configuration for Ollama, the plugin bus, hotkeys, privacy defaults, HUD, and fail-closed thresholds.</p>
      </div>
      <button type="button" className="btn" onClick={() => app.openControlPanel('general')}>Open Full Control Panel</button>
      <button type="button" className="btn" onClick={app.openQuickSettings}>Open Quick Settings</button>
      <div className="settings-grid">
        <label>
          Ollama endpoint
          <input value={app.ollama.endpoint} onChange={(event) => app.setOllamaEndpoint(event.target.value)} />
        </label>
        <label>
          Ollama model
          <input value={app.ollama.model} onChange={(event) => app.setOllamaModel(event.target.value)} />
        </label>
        <label>
          Plugin bus / LSL WebSocket
          <input value={app.pluginEndpoint} onChange={(event) => app.setPluginEndpoint(event.target.value)} />
        </label>
        <label>
          BCI WebSocket
          <input value={app.endpoint} onChange={(event) => app.setEndpoint(event.target.value)} />
        </label>
        <label>
          HUD hotkey
          <input value={app.settings.hudShortcut} onChange={(event) => app.updateHomeSettings({ hudShortcut: event.target.value })} />
        </label>
        <label>
          Command hotkey
          <input value={app.settings.commandShortcut} onChange={(event) => app.updateHomeSettings({ commandShortcut: event.target.value })} />
        </label>
        <label>
          HUD opacity
          <input
            type="range"
            min={0.45}
            max={1}
            step={0.05}
            value={app.settings.hudOpacity}
            onChange={(event) => app.updateHomeSettings({ hudOpacity: Number(event.target.value) })}
          />
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.settings.alwaysOnTop}
            onChange={(event) => app.updateHomeSettings({ alwaysOnTop: event.target.checked })}
          />
          Always on top
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.settings.cameraDefaultLive}
            onChange={(event) => app.updateHomeSettings({ cameraDefaultLive: event.target.checked })}
          />
          Camera live by default
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.settings.micDefaultLive}
            onChange={(event) => app.updateHomeSettings({ micDefaultLive: event.target.checked })}
          />
          Mic live by default
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={app.settings.bciDefaultLive}
            onChange={(event) => app.updateHomeSettings({ bciDefaultLive: event.target.checked })}
          />
          BCI live by default
        </label>
        <label>
          Auto threshold {app.thresholds.auto.toFixed(2)}
          <input
            type="range"
            min={0.7}
            max={0.95}
            step={0.01}
            value={app.settings.autoThreshold ?? app.thresholds.auto}
            onChange={(event) => app.updateHomeSettings({ autoThreshold: Number(event.target.value) })}
          />
        </label>
        <label>
          Hold threshold {(app.settings.holdThreshold ?? app.thresholds.hold).toFixed(2)}
          <input
            type="range"
            min={0.3}
            max={0.6}
            step={0.01}
            value={app.settings.holdThreshold ?? app.thresholds.hold}
            onChange={(event) => app.updateHomeSettings({ holdThreshold: Number(event.target.value) })}
          />
        </label>
      </div>
      <div className="card-actions">
        <button type="button" className="btn tiny" onClick={() => void app.pingOllama()}>Ping Ollama</button>
        <span className="muted">{app.ollama.reachable ? `Reachable · ${app.ollama.latencyMs} ms` : 'Deterministic fusion fallback'}</span>
      </div>
    </section>
  )
}
