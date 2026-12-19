import { useMemo, useState } from 'react'
import { POLICY_CLASSES, type PolicyMode } from '../engine/controlPanel'
import { ACTION_CATEGORIES, actionLabel, filterActions, type PressAction } from '../engine/quickSettings'
import { CHANNELS, type ChannelId, type PluginAdapterId } from '../engine/types'
import type { AppController } from '../hooks/useHomeSetup'

const MAPPING_ROWS: Array<{ id: keyof AppController['settings']['mappings']; label: string }> = [
  { id: 'index', label: 'Index Press' },
  { id: 'middle', label: 'Middle Press' },
  { id: 'ring', label: 'Ring Press' },
  { id: 'blinkDwell', label: 'Blink / Dwell' },
  { id: 'headNod', label: 'Head Nod' },
  { id: 'globalHotkey', label: 'Global Hotkey' },
]

const ADAPTERS: Array<{ id: PluginAdapterId; label: string }> = [
  { id: 'openbci', label: 'OpenBCI' },
  { id: 'muse', label: 'Muse' },
  { id: 'lsl', label: 'LSL' },
  { id: 'tobii', label: 'Tobii' },
  { id: 'apple-watch', label: 'Apple Watch' },
  { id: 'airpods', label: 'AirPods' },
]

const VOICE_LANGS = ['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP', 'zh-CN']

function matchesQuery(query: string, text: string): boolean {
  const needle = query.trim().toLowerCase()
  return !needle || text.toLowerCase().includes(needle)
}

export function ControlPanel({ app }: { app: AppController }) {
  if (!app.panelOpen) return null
  return (
    <div className="control-overlay" role="dialog" aria-modal="true" aria-label="Full Control Panel">
      <div className="control-shell">
        <header className="control-head">
          <div>
            <p className="eyebrow">Full Control Panel</p>
            <h2>Settings workspace</h2>
            <p className="muted">Every control writes live app state and persists in this browser.</p>
          </div>
          <label className="context">
            Search settings
            <input
              value={app.settingsQuery}
              onChange={(event) => app.setSettingsQuery(event.target.value)}
              placeholder="Filter profiles, dwell, Ollama, policy…"
              aria-label="Search settings"
            />
          </label>
          <button type="button" className="btn" onClick={() => app.setPanelOpen(false)}>Close</button>
        </header>
        <div className="control-body">
          <nav className="control-nav" aria-label="Settings sections">
            {app.visibleSections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={app.section === section.id ? 'btn on' : 'btn'}
                onClick={() => app.setSection(section.id)}
              >
                {section.label}
              </button>
            ))}
          </nav>
          <div className="control-main">
            {app.settingsQuery.trim() ? (
              <div>
                <p className="muted">{app.hits.length} matching settings</p>
                <ul className="audit">
                  {app.hits.map((hit) => (
                    <li key={`${hit.section}-${hit.label}`}>
                      <strong>{hit.label}</strong>
                      <em>{hit.section}</em>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <SectionBody app={app} />
          </div>
        </div>
      </div>
    </div>
  )
}

function SectionBody({ app }: { app: AppController }) {
  switch (app.section) {
    case 'general':
      return <GeneralSection app={app} />
    case 'input':
      return <InputSection app={app} />
    case 'sensors':
      return <SensorsSection app={app} />
    case 'devices':
      return <DevicesSection app={app} />
    case 'safety':
      return <SafetySection app={app} />
    case 'privacy':
      return <PrivacySection app={app} />
    case 'updates':
      return <UpdatesSection app={app} />
    default: {
      const exhaustive: never = app.section
      return exhaustive
    }
  }
}

function GeneralSection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>General & Profiles</h3>
      {matchesQuery(q, 'profiles daily driver investor pitch hands-free custom rename') ? (
        <div className="control-block" data-search="profiles">
          <h4>Profiles</h4>
          <div className="card-actions">
            {app.settings.profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className={app.settings.profileId === profile.id ? 'btn tiny on' : 'btn tiny'}
                onClick={() => app.applyProfile(profile.id)}
              >
                {profile.name}
              </button>
            ))}
          </div>
          <label className="context">
            Custom profile name
            <input value={app.profileName} onChange={(event) => app.setProfileName(event.target.value)} />
          </label>
          <div className="card-actions">
            <button type="button" className="btn tiny" onClick={app.createProfile}>Create Custom Profile</button>
            <button type="button" className="btn tiny" onClick={app.renameProfile}>Rename Custom Profile</button>
          </div>
        </div>
      ) : null}
      {matchesQuery(q, 'always-on-top frameless hud opacity compact high-contrast sound haptic') ? (
        <div className="control-block">
          <h4>Window & HUD</h4>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.alwaysOnTop} onChange={(event) => app.updateSettings({ alwaysOnTop: event.target.checked })} />
            Always-on-Top
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.framelessHud} onChange={(event) => app.updateSettings({ framelessHud: event.target.checked })} />
            Frameless HUD Mode
          </label>
          <label className="context">
            HUD Opacity {app.settings.hudOpacity.toFixed(2)}
            <input type="range" min={0.4} max={1} step={0.05} value={app.settings.hudOpacity} onChange={(event) => app.updateSettings({ hudOpacity: Number(event.target.value) })} />
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.compactMode} onChange={(event) => app.updateSettings({ compactMode: event.target.checked })} />
            Compact Mode
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.highContrast} onChange={(event) => app.updateSettings({ highContrast: event.target.checked })} />
            High-Contrast Accessibility Mode
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.soundFeedback} onChange={(event) => app.updateSettings({ soundFeedback: event.target.checked })} />
            Sound Feedback
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.hapticFeedback} onChange={(event) => app.updateSettings({ hapticFeedback: event.target.checked })} />
            Haptic Feedback
          </label>
        </div>
      ) : null}
      {matchesQuery(q, 'export import reset json config defaults') ? (
        <div className="control-block">
          <h4>Config</h4>
          <div className="card-actions">
            <button type="button" className="btn" onClick={app.exportConfig}>Export JSON</button>
            <label className="btn">
              Import JSON
              <input
                type="file"
                accept="application/json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void app.importConfig(file)
                  event.target.value = ''
                }}
              />
            </label>
            <button type="button" className="btn amber" onClick={app.confirmReset}>
              {app.resetArmed ? 'Confirm Reset to Defaults' : 'Reset to Defaults'}
            </button>
            {app.resetArmed ? <button type="button" className="btn tiny" onClick={app.cancelReset}>Cancel</button> : null}
          </div>
          {app.importError ? <p className="error">{app.importError}</p> : null}
          {app.exportNotice ? <p className="ok">{app.exportNotice}</p> : null}
        </div>
      ) : null}
    </section>
  )
}

function InputSection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Input & Cursor Control</h3>
      {matchesQuery(q, 'movement cursor speed acceleration smoothing deadzone precision dwell scroll') ? (
        <div className="control-block">
          <label className="toggle">
            <input type="checkbox" checked={app.settings.movementOn} onChange={(event) => app.updateSettings({ movementOn: event.target.checked })} />
            Movement master toggle
          </label>
          <label className="context">
            Cursor Speed {app.settings.cursorSpeed.toFixed(2)}x
            <input type="range" min={0.25} max={3} step={0.05} value={app.settings.cursorSpeed} onChange={(event) => app.updateSettings({ cursorSpeed: Number(event.target.value) })} />
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.acceleration} onChange={(event) => app.updateSettings({ acceleration: event.target.checked })} />
            Acceleration Curve
          </label>
          <label className="context">
            Smoothing {app.settings.smoothing.toFixed(2)}
            <input type="range" min={0} max={0.9} step={0.05} value={app.settings.smoothing} onChange={(event) => app.updateSettings({ smoothing: Number(event.target.value) })} />
          </label>
          <label className="context">
            Deadzone {app.settings.deadzone.toFixed(2)}
            <input type="range" min={0} max={0.2} step={0.01} value={app.settings.deadzone} onChange={(event) => app.updateSettings({ deadzone: Number(event.target.value) })} />
          </label>
          <label className="context">
            Precision Slow-Factor {app.settings.precisionFactor.toFixed(2)}
            <input type="range" min={0.15} max={1} step={0.05} value={app.settings.precisionFactor} onChange={(event) => app.updateSettings({ precisionFactor: Number(event.target.value) })} />
          </label>
          <label className="context">
            Dwell-Click Timer {app.settings.dwellMs} ms
            <input type="range" min={200} max={2000} step={50} value={app.settings.dwellMs} onChange={(event) => app.updateSettings({ dwellMs: Number(event.target.value) })} />
          </label>
          <label className="context">
            Scroll Sensitivity {app.settings.scrollSensitivity.toFixed(2)}x
            <input type="range" min={0.25} max={3} step={0.05} value={app.settings.scrollSensitivity} onChange={(event) => app.updateSettings({ scrollSensitivity: Number(event.target.value) })} />
          </label>
        </div>
      ) : null}
      {matchesQuery(q, 'action mapping matrix index middle ring blink nod hotkey') ? (
        <ActionMatrix app={app} />
      ) : null}
    </section>
  )
}

function ActionMatrix({ app }: { app: AppController }) {
  const [target, setTarget] = useState<(typeof MAPPING_ROWS)[number]['id']>('index')
  const [query, setQuery] = useState('')
  const matches = useMemo(() => filterActions(query), [query])
  const selected = app.settings.mappings[target]
  return (
    <div className="control-block">
      <h4>Action Mapping Matrix</h4>
      <div className="card-actions">
        {MAPPING_ROWS.map((row) => (
          <button
            key={row.id}
            type="button"
            className={target === row.id ? 'btn tiny on' : 'btn tiny'}
            onClick={() => setTarget(row.id)}
          >
            {row.label} · {actionLabel(app.settings.mappings[row.id])}
          </button>
        ))}
      </div>
      <div className="action-picker">
        <label className="context">
          Search actions
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the full action catalog" />
        </label>
        {ACTION_CATEGORIES.map((category) => {
          const items = matches.filter((action) => action.category === category)
          if (items.length === 0) return null
          return (
            <section key={category} className="action-group">
              <h4>{category}</h4>
              <div className="card-actions">
                {items.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className={selected === action.id ? 'btn tiny on' : 'btn tiny'}
                    onClick={() => app.setMapping(target, action.id as PressAction)}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function SensorsSection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Sensors & Signal Fusion</h3>
      {matchesQuery(q, 'channel weights keyboard hands gaze face voice bci fusion enable') ? (
        <div className="control-block">
          {CHANNELS.map((id: ChannelId) => (
            <div key={id} className="channel-row">
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={app.settings.channelEnabled[id]}
                  onChange={(event) => app.setChannel(id, event.target.checked)}
                />
                {app.channelLabels[id]}
              </label>
              <label className="context">
                Fusion weight {Math.round(app.settings.channelWeights[id] * 100)}%
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={app.settings.channelWeights[id]}
                  onChange={(event) => app.setWeight(id, Number(event.target.value))}
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}
      {matchesQuery(q, 'camera source fps mirror') ? (
        <div className="control-block">
          <h4>Camera</h4>
          <label className="context">
            Source
            <select
              value={app.settings.cameraFacing}
              onChange={(event) => app.updateSettings({ cameraFacing: event.target.value as 'user' | 'environment' })}
            >
              <option value="user">Front / user</option>
              <option value="environment">Rear / environment</option>
            </select>
          </label>
          <label className="context">
            FPS {app.settings.cameraFps}
            <input type="range" min={8} max={60} step={1} value={app.settings.cameraFps} onChange={(event) => app.updateSettings({ cameraFps: Number(event.target.value) })} />
          </label>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.cameraMirror} onChange={(event) => app.updateSettings({ cameraMirror: event.target.checked })} />
            Mirror camera
          </label>
        </div>
      ) : null}
      {matchesQuery(q, 'voice language push-to-talk continuous') ? (
        <div className="control-block">
          <h4>Voice</h4>
          <label className="context">
            Language
            <select value={app.settings.voiceLang} onChange={(event) => app.updateSettings({ voiceLang: event.target.value })}>
              {VOICE_LANGS.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </label>
          <div className="card-actions">
            <button
              type="button"
              className={app.settings.voiceMode === 'push-to-talk' ? 'btn tiny on' : 'btn tiny'}
              onClick={() => app.updateSettings({ voiceMode: 'push-to-talk' })}
            >
              Push-to-talk
            </button>
            <button
              type="button"
              className={app.settings.voiceMode === 'continuous' ? 'btn tiny on' : 'btn tiny'}
              onClick={() => app.updateSettings({ voiceMode: 'continuous' })}
            >
              Continuous
            </button>
          </div>
        </div>
      ) : null}
      {matchesQuery(q, 'calibration noise floor auto-adapt') ? (
        <div className="control-block">
          <h4>Calibration</h4>
          <label className="context">
            Noise Floor {app.settings.noiseFloor.toFixed(2)}
            <input type="range" min={0} max={1} step={0.01} value={app.settings.noiseFloor} onChange={(event) => app.updateSettings({ noiseFloor: Number(event.target.value) })} />
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.settings.autoAdaptCalibration}
              onChange={(event) => app.updateSettings({ autoAdaptCalibration: event.target.checked })}
            />
            Auto-Adapt Calibration
          </label>
          <button type="button" className="btn" onClick={() => app.startWizard('full')}>Relaunch 30-second Calibration Wizard</button>
        </div>
      ) : null}
    </section>
  )
}

function DevicesSection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Devices, OS Bridges & Local AI</h3>
      {matchesQuery(q, 'target os macos windows accessibility uia bluetooth hid') ? (
        <div className="control-block">
          <h4>Target OS & HID Bridge</h4>
          <div className="card-actions">
            {(['windows', 'macos', 'browser'] as const).map((os) => (
              <button
                key={os}
                type="button"
                className={app.settings.targetOs === os ? 'btn tiny on' : 'btn tiny'}
                onClick={() => app.updateSettings({ targetOs: os })}
              >
                {os === 'windows' ? 'Windows 11' : os === 'macos' ? 'macOS' : 'Browser'}
              </button>
            ))}
          </div>
          <div className="card-actions">
            {([
              ['macos-accessibility', 'macOS Accessibility'],
              ['windows-uia', 'Windows 11 UIA'],
              ['bluetooth-hid', 'Bluetooth HID'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={app.settings.hidBridge === id ? 'btn tiny on' : 'btn tiny'}
                onClick={() => app.updateSettings({ hidBridge: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <ul className="audit">
            {app.settings.hidTargets.map((target) => (
              <li key={target}><strong>{target}</strong><em>{app.settings.hidBridge}</em></li>
            ))}
          </ul>
          <button
            type="button"
            className="btn tiny"
            onClick={() => app.updateSettings({ hidTargets: [...app.settings.hidTargets, `Paired HID ${app.settings.hidTargets.length + 1}`] })}
          >
            Add paired HID target
          </button>
        </div>
      ) : null}
      {matchesQuery(q, 'plugin bus websocket openbci muse lsl tobii watch airpods reconnect') ? (
        <div className="control-block">
          <h4>telepathy.signal.v1 Plugin Bus</h4>
          <label className="context">
            Local WebSocket endpoint
            <input value={app.settings.pluginEndpoint} onChange={(event) => app.updateSettings({ pluginEndpoint: event.target.value })} />
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.settings.pluginAutoReconnect}
              onChange={(event) => app.updateSettings({ pluginAutoReconnect: event.target.checked })}
            />
            Auto-reconnect
          </label>
          <div className="card-actions">
            {ADAPTERS.map((adapter) => (
              <button
                key={adapter.id}
                type="button"
                className={app.settings.adapterEnabled[adapter.id] !== false ? 'btn tiny on' : 'btn tiny'}
                onClick={() =>
                  app.updateSettings({
                    adapterEnabled: {
                      ...app.settings.adapterEnabled,
                      [adapter.id]: app.settings.adapterEnabled[adapter.id] === false,
                    },
                  })
                }
              >
                {adapter.label} {app.settings.adapterEnabled[adapter.id] !== false ? 'ON' : 'OFF'}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {matchesQuery(q, 'ollama local llm tailscale timeout fallback') ? (
        <div className="control-block">
          <h4>Local Ollama Intent Engine</h4>
          <label className="context">
            Base URL
            <input value={app.settings.ollamaEndpoint} onChange={(event) => app.updateSettings({ ollamaEndpoint: event.target.value })} />
          </label>
          <label className="context">
            Model
            <input value={app.settings.ollamaModel} onChange={(event) => app.updateSettings({ ollamaModel: event.target.value })} />
          </label>
          <label className="context">
            Timeout {app.settings.ollamaTimeoutMs} ms
            <input type="range" min={500} max={20000} step={100} value={app.settings.ollamaTimeoutMs} onChange={(event) => app.updateSettings({ ollamaTimeoutMs: Number(event.target.value) })} />
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.settings.ollamaFallback}
              onChange={(event) => app.updateSettings({ ollamaFallback: event.target.checked })}
            />
            Automatic local fallback
          </label>
          <button type="button" className="btn" onClick={() => void app.testOllama()}>Connection Test</button>
          <p className="muted">{app.ollamaTest ?? (app.ollama.reachable ? 'Ollama reachable' : 'Local fusion fallback ready')}</p>
        </div>
      ) : null}
    </section>
  )
}

function SafetySection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Safety & Autonomous Rails</h3>
      {matchesQuery(q, 'policy matrix auto confirm blocked deploy trade threshold') ? (
        <div className="control-block">
          <h4>Fail-Closed Policy Matrix</h4>
          {POLICY_CLASSES.map((item) => (
            <label key={item.id} className="context">
              {item.label}
              <select
                value={app.settings.policyMatrix[item.id]}
                onChange={(event) => app.setPolicy(item.id, event.target.value as PolicyMode)}
              >
                <option value="auto">Auto-Execute Above Threshold</option>
                <option value="confirm">Require Human Confirm</option>
                <option value="blocked">Blocked</option>
              </select>
            </label>
          ))}
          <label className="context">
            Auto threshold {app.settings.autoThreshold.toFixed(2)}
            <input type="range" min={0.55} max={0.98} step={0.01} value={app.settings.autoThreshold} onChange={(event) => app.updateSettings({ autoThreshold: Number(event.target.value) })} />
          </label>
          <label className="context">
            Hold threshold {app.settings.holdThreshold.toFixed(2)}
            <input type="range" min={0.2} max={0.7} step={0.01} value={app.settings.holdThreshold} onChange={(event) => app.updateSettings({ holdThreshold: Number(event.target.value) })} />
          </label>
        </div>
      ) : null}
      {matchesQuery(q, 'emergency stop escape hotkey') ? (
        <div className="control-block">
          <h4>Emergency Stop</h4>
          <label className="context">
            Hotkey
            <input value={app.settings.emergencyHotkey} onChange={(event) => app.updateSettings({ emergencyHotkey: event.target.value })} />
          </label>
          <label className="context">
            Global action hotkey
            <input value={app.settings.globalHotkey} onChange={(event) => app.updateSettings({ globalHotkey: event.target.value })} />
          </label>
          <p className="muted">Default emergency chord is Esc+Esc. Current rail: {app.emergencyStop ? 'stopped' : 'armed'}.</p>
        </div>
      ) : null}
      {matchesQuery(q, 'audit log export filter') ? (
        <div className="control-block">
          <h4>Audit Log</h4>
          <label className="context">
            Filter
            <input value={app.auditFilter} onChange={(event) => app.setAuditFilter(event.target.value)} placeholder="Filter decision, title, or note" />
          </label>
          <button type="button" className="btn tiny" onClick={app.exportAudit}>Export audit JSON</button>
          <ol className="audit">
            {app.filteredAudit.map((entry) => (
              <li key={entry.id}>
                <span>{new Date(entry.at).toLocaleTimeString()}</span>
                <strong>{entry.title}</strong>
                <em>{entry.decision} · {(entry.confidence * 100).toFixed(0)}% · {entry.note}</em>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}

function PrivacySection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Privacy & Data</h3>
      {matchesQuery(q, 'local-only cloud upload recording retention') ? (
        <div className="control-block">
          <p className="privacy">LOCAL ONLY · ZERO CLOUD UPLOAD</p>
          <label className="toggle">
            <input type="checkbox" checked={app.settings.localOnly} onChange={(event) => app.updateSettings({ localOnly: event.target.checked })} />
            Strict Local-Only Mode lock
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.settings.dataOptIn}
              disabled={!app.settings.localOnly}
              onChange={(event) => app.updateSettings({ dataOptIn: event.target.checked })}
            />
            Opt-In Data Collection
          </label>
          <label className="context">
            Local Recording Retention {app.settings.retentionLimit}
            <input type="range" min={1} max={40} step={1} value={app.settings.retentionLimit} onChange={(event) => app.updateSettings({ retentionLimit: Number(event.target.value) })} />
          </label>
          <button type="button" className="btn amber" onClick={app.clearRecordings}>Clear All Local Recordings</button>
          <p className="muted">{app.recordings.length} local recordings stored.</p>
        </div>
      ) : null}
      {matchesQuery(q, 'permission diagnostics camera microphone battery websocket') ? (
        <div className="control-block">
          <h4>Permission Diagnostics</h4>
          <button type="button" className="btn tiny" onClick={() => void app.runPermissionDiagnostics()}>Refresh diagnostics</button>
          <div className="learn-grid">
            {app.diagnostics.map((item) => (
              <article key={item.id} className="sensor-card">
                <header>
                  <h3>{item.label}</h3>
                  <span className="tag sim">{item.state}</span>
                </header>
                <p className="summary">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function UpdatesSection({ app }: { app: AppController }) {
  const q = app.settingsQuery
  return (
    <section className="control-section">
      <h3>Updates & Diagnostics</h3>
      {matchesQuery(q, 'release channel stable beta diagnostics fps versions') ? (
        <div className="control-block">
          <dl className="zone-readout">
            <div><dt>App</dt><dd>v{app.appVersion}</dd></div>
            <div><dt>Runtime</dt><dd>{app.isTauri ? 'Tauri desktop' : 'Browser preview'}</dd></div>
            <div><dt>Channel</dt><dd>{app.settings.updateChannel === 'local-dev' ? 'Local Dev' : app.settings.updateChannel === 'beta' ? 'Beta' : 'Stable'}</dd></div>
            <div><dt>Schema</dt><dd>telepathy.signal.v1</dd></div>
            <div><dt>Adapters</dt><dd>{app.adapters.map((adapter) => `${adapter.id}:${adapter.status}`).join(' · ')}</dd></div>
          </dl>
          <div className="card-actions">
            {([
              ['stable', 'Stable'],
              ['beta', 'Beta'],
              ['local-dev', 'Local Dev'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={app.settings.updateChannel === id ? 'btn tiny on' : 'btn tiny'}
                onClick={() => app.updateSettings({ updateChannel: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <dl className="zone-readout">
            <div><dt>FPS</dt><dd>{app.fps}</dd></div>
            <div><dt>Fusion latency</dt><dd>{app.organism.loopLatencyMs.toFixed(1)} ms</dd></div>
            <div><dt>Active sensors</dt><dd>{CHANNELS.filter((id) => app.settings.channelEnabled[id]).length}</dd></div>
          </dl>
          <button type="button" className="btn" onClick={app.exportDiagnostics}>Export Diagnostics Bundle</button>
          {app.exportNotice ? <p className="ok">{app.exportNotice}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
