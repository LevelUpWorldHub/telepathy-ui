import type { TelepathyController } from '../hooks/useTelepathy'

export function FeynmanInspector({ app }: { app: TelepathyController }) {
  const card = app.validation.card
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Feynman Inspector</h2>
        <p>Click any intent or sensor-backed prediction to inspect the physical claim.</p>
      </div>
      <article className="reason">
        <h3>{card.title}</h3>
        <h4>1. Physical / Signal Mechanism</h4>
        <p>{card.mechanism}</p>
        <h4>2. Mathematical Derivation</h4>
        <p>{card.derivation}</p>
        <h4>3. Falsification Condition</h4>
        <p>{card.falsification}</p>
        <p className={app.validation.ok ? 'ok' : 'error'}>
          {app.validation.ok ? 'Validator passed' : app.validation.reasons.join(' ')}
        </p>
      </article>
    </section>
  )
}
