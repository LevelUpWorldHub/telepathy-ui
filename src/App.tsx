import { useEffect } from 'react'
import { BciPanel } from './components/BciPanel'
import { CalibrationWizard } from './components/CalibrationWizard'
import { CameraStage } from './components/CameraStage'
import { HomeSetupSlider } from './components/HomeSetupSlider'
import { FailClosedRail } from './components/FailClosedRail'
import { FeynmanInspector } from './components/FeynmanInspector'
import { IntentHud } from './components/IntentHud'
import { OrganismLoop } from './components/OrganismLoop'
import {
  BciOnboarding,
  CalibrationCard,
  OllamaPanel,
  OsContextPanel,
  PluginBusInspector,
  ProofBenchmark,
} from './components/Pass2Panels'
import { ControlPanel } from './components/ControlPanel'
import { QuickSettings } from './components/QuickSettings'
import { PitchOverlay } from './components/PitchOverlay'
import { SensorFusionPanel } from './components/SensorFusionPanel'
import { TelemetryFeed } from './components/TelemetryFeed'
import { TopBar } from './components/TopBar'
import { useControlPanel } from './hooks/useControlPanel'
import { useControlSettings } from './hooks/useControlSettings'
import { useHomeSetup } from './hooks/useHomeSetup'
import { useQuickSettings } from './hooks/useQuickSettings'
import { usePass2 } from './hooks/usePass2'
import { useTelepathy } from './hooks/useTelepathy'

export default function App() {
  const store = useControlSettings()
  const base = useTelepathy(store.settings)
  const home = useHomeSetup(base, store.settings)
  const quick = useQuickSettings(base, home, store.settings)
  const pass2 = usePass2(
    base,
    {
      autoThreshold: store.settings.autoThreshold,
      holdThreshold: store.settings.holdThreshold,
    },
    store.settings,
    store.panelOpen,
  )
  const panel = useControlPanel(store, base, home, quick, pass2)
  const app = {
    ...base,
    ...pass2,
    ...home,
    ...quick,
    ...panel,
    fusion: pass2.fusion,
    selected: pass2.selected,
    validation: pass2.validation,
    policy: pass2.policy,
    settings: { ...home.settings, ...store.settings },
    updateHomeSettings: (patch: Parameters<typeof home.updateSettings>[0]) => {
      home.updateSettings(patch)
      store.updateSettings({
        ...(patch.hudOpacity !== undefined ? { hudOpacity: patch.hudOpacity } : {}),
        ...(patch.alwaysOnTop !== undefined ? { alwaysOnTop: patch.alwaysOnTop } : {}),
        ...(patch.localOnly !== undefined ? { localOnly: patch.localOnly } : {}),
        ...(patch.dataOptIn !== undefined ? { dataOptIn: patch.dataOptIn } : {}),
        ...(patch.updateChannel !== undefined ? { updateChannel: patch.updateChannel } : {}),
        ...(patch.autoThreshold !== undefined && patch.autoThreshold !== null ? { autoThreshold: patch.autoThreshold } : {}),
        ...(patch.holdThreshold !== undefined && patch.holdThreshold !== null ? { holdThreshold: patch.holdThreshold } : {}),
      })
    },
    updateQuick: (patch: Parameters<typeof quick.updateQuick>[0]) => {
      quick.updateQuick(patch)
      store.updateSettings({
        ...(patch.movementOn !== undefined ? { movementOn: patch.movementOn } : {}),
        ...(patch.speed !== undefined ? { cursorSpeed: patch.speed } : {}),
        ...(patch.acceleration !== undefined ? { acceleration: patch.acceleration } : {}),
        ...(patch.smoothing !== undefined ? { smoothing: patch.smoothing } : {}),
        ...(patch.deadzone !== undefined ? { deadzone: patch.deadzone } : {}),
        ...(patch.indexPress || patch.middlePress || patch.ringPress
          ? {
              mappings: {
                ...store.settings.mappings,
                ...(patch.indexPress ? { index: patch.indexPress } : {}),
                ...(patch.middlePress ? { middle: patch.middlePress } : {}),
                ...(patch.ringPress ? { ring: patch.ringPress } : {}),
              },
            }
          : {}),
      })
    },
    assignAction: (press: Parameters<typeof quick.assignAction>[0], action: Parameters<typeof quick.assignAction>[1]) => {
      quick.assignAction(press, action)
      store.updateSettings({
        mappings: {
          ...store.settings.mappings,
          ...(press === 'index' ? { index: action } : {}),
          ...(press === 'middle' ? { middle: action } : {}),
          ...(press === 'ring' ? { ring: action } : {}),
        },
      })
    },
    setTargetOs: (targetOs: Parameters<typeof home.setTargetOs>[0]) => {
      home.setTargetOs(targetOs)
      store.updateSettings({ targetOs })
    },
    setUpdateChannel: (updateChannel: Parameters<typeof home.setUpdateChannel>[0]) => {
      home.setUpdateChannel(updateChannel)
      store.updateSettings({ updateChannel })
    },
    setOllamaEndpoint: (endpoint: string) => {
      pass2.setOllamaEndpoint(endpoint)
      store.updateSettings({ ollamaEndpoint: endpoint })
    },
    setOllamaModel: (model: string) => {
      pass2.setOllamaModel(model)
      store.updateSettings({ ollamaModel: model })
    },
    setPluginEndpoint: (endpoint: string) => {
      pass2.setPluginEndpoint(endpoint)
      store.updateSettings({ pluginEndpoint: endpoint })
    },
    toggleChannel: (id: (typeof base.channels)[number]) => {
      store.updateSettings({
        channelEnabled: { ...store.settings.channelEnabled, [id]: !store.settings.channelEnabled[id] },
      })
    },
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        document.getElementById('command-bar')?.focus()
      }
      if (event.key === 'Escape') app.setPitchOpen(false)
      if (!app.pitchOpen) return
      if (event.key === 'ArrowRight') app.setPitchStep(Math.min(4, app.pitchStep + 1))
      if (event.key === 'ArrowLeft') app.setPitchStep(Math.max(0, app.pitchStep - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [app])

  return (
    <div
      className={[
        'shell',
        app.hudMode || app.settings.framelessHud ? 'hud' : '',
        app.settings.compactMode ? 'compact' : '',
        app.settings.highContrast ? 'contrast' : '',
      ].filter(Boolean).join(' ')}
      style={{
        ['--hud-opacity' as string]: String(app.settings.hudOpacity),
        ['--hud-zoom' as string]: String(app.zoom),
      }}
    >
      <div className="shell-scroll">
        {app.emergencyStop ? <div className="stop-banner">FAIL-CLOSED EMERGENCY STOP · movement frozen · outgoing actions blocked</div> : null}
        <TopBar app={app} />
        <section className="action-feed" aria-label="Action Event Feed">
          <div className="action-feed-head">
            <strong>Action Event Feed</strong>
            <span className="action-feed-status">{app.actionBanner}</span>
          </div>
          <ol>
            {app.actionEvents.slice(0, 4).map((event) => (
              <li key={`${event.at}-${event.press}-${event.action}`}>{event.press} · {event.action} · {event.detail}</li>
            ))}
          </ol>
        </section>
        <p className="thesis">
          Honest thesis: Telepathy does not read thoughts. It fuses available signals into one low-friction HUD and stays
          BCI-ready for OpenBCI / LSL hardware.
        </p>
        <HomeSetupSlider app={app} />
        <div className="pass2-strip">
          <CalibrationCard app={app} />
          <OsContextPanel app={app} />
          <OllamaPanel app={app} />
          <ProofBenchmark app={app} />
        </div>
        <main className="layout">
          <div className="col">
            <SensorFusionPanel app={app} />
            <CameraStage app={app} />
            <BciPanel app={app} />
            <BciOnboarding app={app} />
          </div>
          <div className="col">
            <IntentHud app={app} />
            <OrganismLoop app={app} />
            <PluginBusInspector app={app} />
          </div>
          <div className="col">
            <FeynmanInspector app={app} />
            <FailClosedRail app={app} />
          </div>
        </main>
      </div>
      <TelemetryFeed app={app} />
      <PitchOverlay app={app} />
      <CalibrationWizard app={app} />
      <QuickSettings app={app} />
      <ControlPanel app={app} />
      {app.missionOpen ? (
        <div className="pitch-overlay action-overlay" role="dialog" aria-label="Mission Control">
          <div className="pitch-card">
            <p className="eyebrow">Mission Control / Task View</p>
            <h2>Open workspaces</h2>
            <div className="card-actions">
              {app.contexts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={app.context === item.id ? 'btn on' : 'btn'}
                  onClick={() => {
                    app.setContext(item.id)
                    app.setMissionOpen(false)
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn" onClick={() => app.setMissionOpen(false)}>Close</button>
          </div>
        </div>
      ) : null}
      {app.screenshot ? (
        <div className="pitch-overlay action-overlay" role="dialog" aria-label="Local screenshot">
          <div className="pitch-card">
            <p className="eyebrow">LOCAL ONLY · SCREENSHOT</p>
            <h2>Captured {new Date(app.screenshot.at).toLocaleTimeString()}</h2>
            <p>Context {app.screenshot.context} · mode {app.screenshot.mode}</p>
            <p>Command {app.screenshot.query}</p>
            <p>Cursor {app.screenshot.cursor}</p>
            <button type="button" className="btn" onClick={() => app.setScreenshot(null)}>Close capture</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
