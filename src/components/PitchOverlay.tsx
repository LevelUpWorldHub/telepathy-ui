import type { TelepathyController } from '../hooks/useTelepathy'

const STEPS = [
  {
    title: 'Vision & Honest Thesis',
    body: 'Telepathy is a multi-modal intent and BCI-ready interface. Standard hardware cannot read thoughts. The HUD fuses voice, keyboard dynamics, hands, gaze, face/head pose, workspace context, and optional OpenBCI/LSL streams. Simulated channels are labeled Simulated. Live sensors are labeled Live Hardware.',
  },
  {
    title: 'Live Sensor Fusion',
    body: 'Camera, voice, keyboard, hands, gaze, face, and the BCI/LSL stream are visible together. Pitch Safe Mode keeps every channel in deterministic Simulated mode so a demo does not depend on permissions or missing hardware.',
  },
  {
    title: 'First-Principles & Organism Loop',
    body: 'Every prediction opens a Feynman card: physical mechanism, weighted fusion equation with live values, and a falsification condition. The organism view tracks Sensors → Fusion → Validator → Gate → Execution → Feedback by completion rate and latency.',
  },
  {
    title: 'Fail-Closed Safety Rail',
    body: 'Safe navigation can auto-execute after confidence and a confirm signal. Deploy, Merge, Send External Message, and Execute Trade always stop at Approve / Abort and write an audit log.',
  },
  {
    title: 'Cross-OS Windows & macOS Deployment',
    body: 'The same React HUD ships as a browser preview and as a Tauri v2 desktop app for Windows 11 NSIS/MSI and macOS Apple Silicon plus Universal DMG, with frameless always-on-top HUD mode and CmdOrCtrl+Shift+Space.',
  },
]

export function PitchOverlay({ app }: { app: TelepathyController }) {
  if (!app.pitchOpen) return null
  const step = STEPS[app.pitchStep] ?? STEPS[0]
  return (
    <div className="pitch-overlay" role="dialog" aria-modal="true" aria-label="Investor pitch walkthrough">
      <div className="pitch-card">
        <p className="eyebrow">
          Step {app.pitchStep + 1} / {STEPS.length}
        </p>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="card-actions">
          <button type="button" className="btn" onClick={() => app.setPitchStep(Math.max(0, app.pitchStep - 1))}>
            Prev
          </button>
          <button
            type="button"
            className="btn on"
            onClick={() => {
              if (app.pitchStep >= STEPS.length - 1) app.setPitchOpen(false)
              else app.setPitchStep(app.pitchStep + 1)
            }}
          >
            {app.pitchStep >= STEPS.length - 1 ? 'Done' : 'Next'}
          </button>
          <button type="button" className="btn" onClick={() => app.setPitchOpen(false)}>
            Exit
          </button>
        </div>
      </div>
    </div>
  )
}
