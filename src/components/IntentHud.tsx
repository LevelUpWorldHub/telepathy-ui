import type { TelepathyController } from '../hooks/useTelepathy'

export function IntentHud({ app }: { app: TelepathyController }) {
  return (
    <section className="panel intent-panel">
      <div className="panel-head">
        <h2>Predictive Intent HUD</h2>
        <p>Cmd/Ctrl+K focuses the command bar. Voice, typing, and ranked predictions share one queue.</p>
      </div>
      <form
        className="command"
        onSubmit={(event) => {
          event.preventDefault()
          if (app.fusion.ranked[0]) app.setSelectedId(app.fusion.ranked[0].intent.id)
        }}
      >
        <input
          id="command-bar"
          value={app.query}
          onChange={(event) => app.setQuery(event.target.value)}
          placeholder="Type a command, or speak after enabling the mic"
        />
        <button
          type="button"
          className={app.voice.listening ? 'btn on' : 'btn'}
          onClick={() => (app.voice.listening ? app.stopVoice() : app.startVoice())}
        >
          Mic {app.voice.listening ? 'ON' : 'OFF'}
        </button>
      </form>
      {!app.voice.supported ? <p className="muted">Web Speech API unavailable. Typing and shortcuts still work.</p> : null}
      {app.voice.error ? <p className="error">{app.voice.error}</p> : null}
      {app.voice.transcript ? <p className="transcript">Voice: {app.voice.transcript}</p> : null}
      <ol className="intent-queue">
        {app.fusion.ranked.map((item) => (
          <li key={item.intent.id}>
            <button
              type="button"
              className={app.selected?.intent.id === item.intent.id ? 'intent on' : 'intent'}
              onClick={() => {
                app.setSelectedId(item.intent.id)
                if (item.intent.risk === 'high') app.setGated(item)
              }}
            >
              <span>
                <strong>{item.intent.title}</strong>
                <em>{item.intent.detail}</em>
              </span>
              <span className="score">{(item.confidence * 100).toFixed(0)}%</span>
              <span className="sources">{item.sources.join(' · ') || 'context prior'}</span>
              <span className={item.intent.risk === 'high' ? 'tag high' : 'tag safe'}>{item.intent.risk}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
