import type { LoopStage, OrganismTelemetry, PolicyDecision } from './types'

export function createOrganism(): OrganismTelemetry {
  return {
    stages: [
      { id: 'sensors', label: 'Sensors', latencyMs: 0, ok: true },
      { id: 'fusion', label: 'Fusion Engine', latencyMs: 0, ok: true },
      { id: 'validator', label: 'First-Principles Validator', latencyMs: 0, ok: true },
      { id: 'gate', label: 'Fail-Closed Policy Gate', latencyMs: 0, ok: true },
      { id: 'execution', label: 'Execution Rail', latencyMs: 0, ok: true },
      { id: 'feedback', label: 'Feedback Loop', latencyMs: 0, ok: true },
    ],
    completionRate: 1,
    loopLatencyMs: 0,
    cycles: 0,
    completed: 0,
  }
}

export function measureOrganism(
  previous: OrganismTelemetry,
  latencies: Record<LoopStage['id'], number>,
  decision: PolicyDecision,
  validatorOk: boolean,
): OrganismTelemetry {
  const stages: LoopStage[] = previous.stages.map((stage) => {
    const latencyMs = latencies[stage.id]
    const ok =
      stage.id === 'validator'
        ? validatorOk
        : stage.id === 'gate'
          ? decision !== 'abort'
          : stage.id === 'execution'
            ? decision === 'auto' || decision === 'gate' || decision === 'hold'
            : true
    return { ...stage, latencyMs, ok }
  })
  const cycles = previous.cycles + 1
  const completed = previous.completed + (validatorOk && decision !== 'abort' ? 1 : 0)
  const loopLatencyMs = stages.reduce((sum, stage) => sum + stage.latencyMs, 0)
  return {
    stages,
    completionRate: completed / cycles,
    loopLatencyMs,
    cycles,
    completed,
  }
}
