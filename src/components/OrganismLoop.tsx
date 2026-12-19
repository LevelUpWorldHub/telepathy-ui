import type { TelepathyController } from '../hooks/useTelepathy'

export function OrganismLoop({ app }: { app: TelepathyController }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Measure the Organism</h2>
        <p>Closed-loop completion and latency, not module count.</p>
      </div>
      <div className="loop">
        {app.organism.stages.map((stage, index) => (
          <div key={stage.id} className={stage.ok ? 'stage ok' : 'stage bad'}>
            <span>{index + 1}</span>
            <strong>{stage.label}</strong>
            <em>{stage.latencyMs.toFixed(1)} ms</em>
          </div>
        ))}
      </div>
      <div className="loop-stats">
        <div>
          <span>Completion</span>
          <strong>{(app.organism.completionRate * 100).toFixed(1)}%</strong>
        </div>
        <div>
          <span>Loop latency</span>
          <strong>{app.organism.loopLatencyMs.toFixed(1)} ms</strong>
        </div>
        <div>
          <span>Cycles</span>
          <strong>{app.organism.cycles}</strong>
        </div>
      </div>
    </section>
  )
}
