import type { AppController } from '../hooks/useHomeSetup'

export function TelemetryFeed({ app }: { app: AppController }) {
  return (
    <footer className="telemetry">
      <div>
        <strong>Keyboard</strong> {app.keyboard.wpm.toFixed(0)} WPM · flow {app.keyboard.flow.toFixed(2)}
      </div>
      <div>
        <strong>Hands</strong> {app.vision.gesture} · {app.pointer.velocity.toFixed(0)} px/s
      </div>
      <div>
        <strong>Gaze</strong> {app.vision.zone} · stability {app.vision.focusStability.toFixed(2)}
      </div>
      <div>
        <strong>Face</strong> yaw {app.vision.yaw.toFixed(2)}
      </div>
      <div>
        <strong>BCI</strong> focus {app.bci.focus.toFixed(2)} · {app.bci.status}
      </div>
      <div className="feed">{app.actionEvents[0] ? `${app.actionEvents[0].action} · ${app.actionEvents[0].detail}` : app.feed[0] ?? 'Waiting for fused intent'}</div>
    </footer>
  )
}
