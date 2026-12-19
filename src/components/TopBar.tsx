import type { AppController } from '../hooks/useHomeSetup'
import type { ContextId } from '../engine/types'

export function TopBar({ app }: { app: AppController }) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="mark" aria-hidden="true" />
        <div>
          <strong>TELEPATHY</strong>
          <p>Level Up World LLC · multi-modal intent HUD</p>
        </div>
      </div>
      <label className="context">
        Active context
        <select
          value={app.context}
          onChange={(event) => app.setContext(event.target.value as ContextId)}
        >
          {app.contexts.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <div className="top-actions">
        <span className="privacy">LOCAL ONLY · ZERO CLOUD UPLOAD</span>
        <button type="button" className={app.pitchOpen ? 'btn on' : 'btn'} onClick={() => app.setPitchOpen(true)}>
          Investor Pitch Mode
        </button>
        <button type="button" className={app.pitchSafe ? 'btn amber on' : 'btn amber'} onClick={app.activatePitchSafe}>
          Pitch Safe Mode {app.pitchSafe ? 'ON' : 'OFF'}
        </button>
        <button type="button" className="btn" onClick={() => app.openModule('calibrate')}>
          Home Setup
        </button>
        <button type="button" className={app.quickOpen ? 'btn on' : 'btn'} onClick={app.openQuickSettings}>
          Quick Settings
        </button>
        <button type="button" className={app.panelOpen ? 'btn on' : 'btn'} onClick={() => app.openControlPanel('general')}>
          Control Panel
        </button>
        <button type="button" className="btn" onClick={() => app.startWizard('demo')}>
          Calibrate
        </button>
        <button type="button" className={app.hudMode ? 'btn on' : 'btn'} onClick={app.toggleHud}>
          HUD {app.hudMode ? 'ON' : 'OFF'}
        </button>
        <span className="runtime">{app.isTauri ? 'Tauri desktop' : 'Browser preview'}</span>
      </div>
    </header>
  )
}
