import { CHANNEL_LABELS, type CaptureMode, type ChannelId } from '../engine/types'
import type { TelepathyController } from '../hooks/useTelepathy'

const MODE_CYCLE: CaptureMode[] = ['simulated', 'live', 'off']

export function SensorFusionPanel({ app }: { app: TelepathyController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Sensor Fusion</h2>
        <p>Six independent channels. Each card is toggleable and labeled Live Hardware or Simulated.</p>
      </div>
      <div className="sensor-grid">
        {app.snapshots.map((channel) => (
          <article key={channel.id} className={`sensor-card ${channel.enabled ? 'liveish' : 'dim'}`}>
            <header>
              <h3>{CHANNEL_LABELS[channel.id]}</h3>
              <span className={`tag ${channel.sourceLabel === 'Live Hardware' ? 'live' : channel.sourceLabel === 'Simulated' ? 'sim' : 'off'}`}>
                {channel.sourceLabel}
              </span>
            </header>
            <p className="summary">{channel.summary}</p>
            <div className="meter">
              <span style={{ width: `${Math.round(channel.quality * 100)}%` }} />
            </div>
            <div className="card-actions">
              <button type="button" className="btn tiny" onClick={() => app.toggleChannel(channel.id)}>
                {channel.enabled ? 'Enabled' : 'Disabled'}
              </button>
              {MODE_CYCLE.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={app.modes[channel.id] === mode ? 'btn tiny on' : 'btn tiny'}
                  onClick={() => app.setChannelMode(channel.id as ChannelId, mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
