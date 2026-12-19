import { useMemo, useState } from 'react'
import {
  ACTION_CATEGORIES,
  MOVEMENT_SOURCES,
  actionLabel,
  filterActions,
  type FingerPress,
  type MovementSource,
  type PressAction,
} from '../engine/quickSettings'
import type { AppController } from '../hooks/useHomeSetup'

export function QuickSettings({ app }: { app: AppController }) {
  if (!app.quickOpen) return null
  return (
    <div className="quick-overlay" role="dialog" aria-modal="true" aria-label="Quick Settings">
      <aside className="quick-drawer">
        <div className="panel-head">
          <p className="eyebrow">Quick Settings</p>
          <h2>Cursor and intent</h2>
          <p>Live controls for movement, speed, and finger-press mappings. Saved in this browser.</p>
        </div>
        <button type="button" className="btn tiny" onClick={() => app.setQuickOpen(false)}>Close</button>

        <section className="quick-block">
          <h3>Movement</h3>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.quick.movementOn}
              onChange={(event) => app.updateQuick({ movementOn: event.target.checked })}
            />
            Movement {app.quick.movementOn ? 'ON' : 'OFF'}
          </label>
          <label className="context">
            Active movement source
            <select
              value={app.quick.source}
              onChange={(event) => app.updateQuick({ source: event.target.value as MovementSource })}
            >
              {MOVEMENT_SOURCES.map((source) => (
                <option key={source.id} value={source.id}>{source.label}</option>
              ))}
            </select>
          </label>
          <label className="context">
            Smoothing {app.quick.smoothing.toFixed(2)}
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.05}
              value={app.quick.smoothing}
              onChange={(event) => app.updateQuick({ smoothing: Number(event.target.value) })}
            />
          </label>
          <label className="context">
            Deadzone {app.quick.deadzone.toFixed(2)}
            <input
              type="range"
              min={0}
              max={0.2}
              step={0.01}
              value={app.quick.deadzone}
              onChange={(event) => app.updateQuick({ deadzone: Number(event.target.value) })}
            />
          </label>
        </section>

        <section className="quick-block">
          <h3>Cursor Speed</h3>
          <label className="context">
            Speed {app.quick.speed.toFixed(2)}x
            <input
              type="range"
              min={0.25}
              max={3}
              step={0.05}
              value={app.quick.speed}
              onChange={(event) => app.updateQuick({ speed: Number(event.target.value) })}
            />
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={app.quick.acceleration}
              onChange={(event) => app.updateQuick({ acceleration: event.target.checked })}
            />
            Acceleration curve
          </label>
        </section>

        <section className="quick-block">
          <h3>Clicks and finger-press mappings</h3>
          <div className="card-actions">
            {(['index', 'middle', 'ring'] as const).map((press) => (
              <button
                key={press}
                type="button"
                className={app.mappingTarget === press ? 'btn tiny on' : 'btn tiny'}
                onClick={() => app.setMappingTarget(press)}
              >
                {press} · {actionLabel(press === 'index' ? app.quick.indexPress : press === 'middle' ? app.quick.middlePress : app.quick.ringPress)}
              </button>
            ))}
          </div>
          <p className="ok">Current mode · {app.cursorMode}{app.precision ? ' · precision' : ''}{app.emergencyStop ? ' · emergency stop' : ''}</p>
          <ActionPicker app={app} />
        </section>

        <section className="quick-block">
          <h3>Live test strip</h3>
          <p className="muted">Press the buttons or keys 1 / 2 / 3, or I / M / R. The pad follows the live cursor engine.</p>
          <div className="card-actions">
            {(['index', 'middle', 'ring'] as const).map((press) => (
              <button
                key={press}
                type="button"
                className={app.lastPress === press ? 'btn on' : 'btn'}
                onClick={() => app.firePress(press)}
              >
                {press} press
              </button>
            ))}
          </div>
          <div
            className="cursor-pad"
            aria-label="Cursor speed test pad"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect()
              app.aimPad(
                (event.clientX - box.left) / Math.max(1, box.width),
                (event.clientY - box.top) / Math.max(1, box.height),
              )
            }}
            onPointerLeave={() => app.releasePad()}
          >
            <span
              className={app.dragLock ? 'cursor-dot locked' : 'cursor-dot'}
              style={{ left: `${app.cursor.x * 100}%`, top: `${app.cursor.y * 100}%` }}
            />
            <span className="cursor-readout">
              {app.emergencyStop || !app.quick.movementOn ? 'paused' : 'moving'} · {app.quick.speed.toFixed(2)}x · {app.cursor.velocity.toFixed(2)} · {app.cursorMode}
              {app.dragLock ? ' · drag lock' : ''}
              {app.dwellClick ? ' · dwell click' : ''}
              {app.zoom !== 1 ? ` · zoom ${app.zoom.toFixed(2)}` : ''}
              {app.mediaPlaying ? ' · media playing' : ' · media paused'}
              {app.muted ? ' · muted' : ''}
            </span>
          </div>
          <p className="ok">{app.actionBanner}</p>
          {app.clickFlash ? <p className="transcript">{app.clickFlash}</p> : null}
          <ul className="audit">
            {app.actionEvents.map((event) => (
              <li key={`${event.at}-${event.press}-${event.action}`}>
                <strong>{event.press} · {event.action}</strong>
                <em>{event.detail}</em>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}

function ActionPicker({ app }: { app: AppController }) {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => filterActions(query), [query])
  const selected: PressAction =
    app.mappingTarget === 'index' ? app.quick.indexPress : app.mappingTarget === 'middle' ? app.quick.middlePress : app.quick.ringPress
  return (
    <div className="action-picker">
      <label className="context">
        Search {app.mappingTarget} actions
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search actions"
        />
      </label>
      {matches.length === 0 ? <p className="muted">No matching actions</p> : null}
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
                  onClick={() => app.assignAction(app.mappingTarget as FingerPress, action.id)}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
