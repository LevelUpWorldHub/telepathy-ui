import type { AppController } from '../hooks/usePass2'

const STEPS = ['Typing cadence', 'Blink / dwell rhythm', 'Neutral head angle', 'Noise floor']

export function CalibrationWizard({ app }: { app: AppController }) {
  if (!app.wizardOpen) return null
  return (
    <div className="pitch-overlay" role="dialog" aria-modal="true" aria-label="Personal calibration">
      <div className="pitch-card">
        <p className="eyebrow">{app.wizardMode === 'demo' ? 'Demo 5s calibration' : '30-second personal calibration'}</p>
        <h2>{STEPS[app.wizardStep]}</h2>
        <p>
          Measuring baseline typing, blink/dwell, head rest angle, and noise floor. The HUD uses this profile to raise
          thresholds and debounce timers so predictions stay calm.
        </p>
        <div className="meter tall">
          <span style={{ width: `${Math.round(app.wizardProgress * 100)}%` }} />
        </div>
        <p className="muted">
          Step {app.wizardStep + 1} / 4 · {Math.round(app.wizardProgress * 100)}%
        </p>
        <button type="button" className="btn" onClick={app.closeWizard}>
          Cancel
        </button>
      </div>
    </div>
  )
}
