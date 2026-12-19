import type { BenchmarkState, ReplayEvent } from './types'

export const DEMO_REPLAY: ReplayEvent[] = [
  { t: 0, channel: 'keyboard', label: 'Typing burst 52 WPM', payload: { wpm: 52, iki: 118 } },
  { t: 700, channel: 'gaze', label: 'Gaze locks failing-test row', payload: { zone: 'right', dwellMs: 240 } },
  { t: 1400, channel: 'face', label: 'Neutral head rest, slight nod', payload: { pitch: -0.18 } },
  { t: 2100, channel: 'hands', label: 'Index point + dwell select', payload: { gesture: 'dwell' } },
  { t: 2800, channel: 'voice', label: 'Voice: open failing test', payload: { text: 'open failing test' } },
  { t: 3500, channel: 'bci', label: 'Focus rise, dwell-to-select', payload: { focus: 0.81 } },
  { t: 4300, channel: 'system', label: 'Fusion ranks Open failing test at 0.86', payload: { confidence: 0.86 } },
  { t: 5000, channel: 'system', label: 'Safe intent auto-executes after confirm', payload: { decision: 'auto' } },
  { t: 6200, channel: 'keyboard', label: 'Chord Cmd+K command bar', payload: { chord: 1 } },
  { t: 7000, channel: 'voice', label: 'Voice: deploy staging', payload: { text: 'deploy staging' } },
  { t: 7800, channel: 'system', label: 'High-consequence intent stops at Approve/Abort', payload: { decision: 'gate' } },
]

export function emptyBenchmark(): BenchmarkState {
  return {
    manualClicks: 0,
    telepathyActions: 0,
    clicksSaved: 0,
    manualMs: 0,
    telepathyMs: 0,
    samples: 0,
  }
}

export function recordBenchmark(previous: BenchmarkState, telepathyMs: number, manualClicks = 7, manualMs = 12400): BenchmarkState {
  const samples = previous.samples + 1
  const telepathyActions = previous.telepathyActions + 1
  const nextManualClicks = previous.manualClicks + manualClicks
  const clicksSaved = nextManualClicks - telepathyActions
  return {
    manualClicks: nextManualClicks,
    telepathyActions,
    clicksSaved,
    manualMs: previous.manualMs + manualMs,
    telepathyMs: previous.telepathyMs + telepathyMs,
    samples,
  }
}

export function averageTimeSaved(state: BenchmarkState): number {
  if (state.samples === 0) return 0
  return state.manualMs / state.samples - state.telepathyMs / state.samples
}

export function replayEventAt(elapsedMs: number): ReplayEvent {
  const loop = DEMO_REPLAY[DEMO_REPLAY.length - 1]?.t ?? 1
  const t = elapsedMs % (loop + 800)
  return [...DEMO_REPLAY].reverse().find((event) => event.t <= t) ?? DEMO_REPLAY[0]
}
