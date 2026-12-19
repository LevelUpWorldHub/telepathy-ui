import { useEffect, useRef } from 'react'
import { LSL_SCHEMA_DOC } from '../engine/eeg'
import type { TelepathyController } from '../hooks/useTelepathy'

const BANDS = ['delta', 'theta', 'alpha', 'beta', 'gamma'] as const

export function BciPanel({ app }: { app: TelepathyController }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const channelsRef = useRef(app.bci.channels)
  channelsRef.current = app.bci.channels

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let frame = 0
    const draw = () => {
      const { width, height } = canvas
      ctx.fillStyle = '#070b10'
      ctx.fillRect(0, 0, width, height)
      const colors = ['#7ee0d6', '#e8b15a', '#9ad0ff', '#ff8f8f', '#c6f59a', '#d7b4ff', '#f0d48a', '#8ad4c8']
      channelsRef.current.forEach((series, index) => {
        ctx.strokeStyle = colors[index] ?? '#7ee0d6'
        ctx.beginPath()
        series.forEach((value, i) => {
          const x = (i / Math.max(1, series.length - 1)) * width
          const y = ((index + 0.5) / 8) * height + value * 0.35
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()
      })
      frame = window.requestAnimationFrame(draw)
    }
    frame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>BCI / LSL Bridge</h2>
        <p>OpenBCI or LSL JSON over WebSocket. Simulated stream is deterministic and labeled.</p>
      </div>
      <div className="bci-toolbar">
        <span className={`tag ${app.bci.status === 'live' ? 'live' : 'sim'}`}>
          {app.bci.status === 'live' ? 'LIVE' : 'SIMULATED'}
        </span>
        <span className="muted">{app.bci.status}</span>
        <input
          value={app.endpoint}
          onChange={(event) => app.setEndpoint(event.target.value)}
          aria-label="BCI WebSocket endpoint"
        />
        <button type="button" className="btn tiny" onClick={() => app.setChannelMode('bci', 'live')}>
          Connect
        </button>
        <button type="button" className="btn tiny" onClick={() => app.setChannelMode('bci', 'simulated')}>
          Simulated
        </button>
      </div>
      {app.bci.error ? <p className="error">{app.bci.error}</p> : null}
      <canvas ref={canvasRef} className="eeg" width={640} height={180} />
      <div className="bands">
        {BANDS.map((band) => (
          <div key={band}>
            <span>{band}</span>
            <div className="meter">
              <span style={{ width: `${Math.round(app.bci.bands[band] * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="focus-row">
        <label>
          Focus / Dwell-to-Select
          <div className="meter tall">
            <span style={{ width: `${Math.round(app.bci.focus * 100)}%` }} />
          </div>
        </label>
        <div className="card-actions">
          <button type="button" className="btn tiny" onClick={() => app.setBci((current) => ({ ...current, mode: 'focus' }))}>
            Focus
          </button>
          <button type="button" className="btn tiny" onClick={() => app.setBci((current) => ({ ...current, mode: 'relax' }))}>
            Relax
          </button>
          <button type="button" className="btn tiny" onClick={() => app.setBci((current) => ({ ...current, mode: 'spike' }))}>
            Trigger Spike
          </button>
        </div>
      </div>
      <details>
        <summary>JSON packet schema</summary>
        <pre>{LSL_SCHEMA_DOC}</pre>
      </details>
    </section>
  )
}
