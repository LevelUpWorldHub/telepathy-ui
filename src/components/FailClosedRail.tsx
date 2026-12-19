import type { TelepathyController } from '../hooks/useTelepathy'

export function FailClosedRail({ app }: { app: TelepathyController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Fail-Closed Execution Rail</h2>
        <p>The policy matrix decides auto-execute, human confirm, or block for each action class.</p>
      </div>
      <p className="policy">
        Decision <strong>{app.policy.decision}</strong> · {app.policy.reason}
      </p>
      {app.gated ? (
        <div className="gate">
          <strong>{app.gated.intent.title}</strong>
          <p>{app.gated.intent.detail}</p>
          <div className="card-actions">
            <button type="button" className="btn amber" onClick={app.approveGate}>
              Approve
            </button>
            <button type="button" className="btn" onClick={app.abortGate}>
              Abort
            </button>
          </div>
        </div>
      ) : (
        <p className="muted">No high-consequence intent is waiting at the gate.</p>
      )}
      <ol className="audit">
        {app.audit.map((entry) => (
          <li key={entry.id}>
            <span>{new Date(entry.at).toLocaleTimeString()}</span>
            <strong>{entry.title}</strong>
            <em>
              {entry.decision} · {(entry.confidence * 100).toFixed(0)}%
            </em>
          </li>
        ))}
      </ol>
    </section>
  )
}
