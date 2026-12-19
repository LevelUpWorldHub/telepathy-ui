import { clamp, hashNoise } from './math'
import type { BciState, EegBands, EegPacket } from './types'

const CHANNEL_COUNT = 8
const HISTORY = 240

export function emptyBands(): EegBands {
  return { delta: 0.2, theta: 0.2, alpha: 0.3, beta: 0.2, gamma: 0.1 }
}

export function createBciState(endpoint: string): BciState {
  return {
    connected: false,
    status: 'simulated',
    endpoint,
    channels: Array.from({ length: CHANNEL_COUNT }, () => Array.from({ length: HISTORY }, () => 0)),
    latest: Array.from({ length: CHANNEL_COUNT }, () => 0),
    bands: emptyBands(),
    focus: 0.42,
    dwell: 0,
    spike: false,
    mode: 'focus',
    error: null,
  }
}

export function bandsFromFocus(focus: number, mode: BciState['mode']): EegBands {
  const f = clamp(focus)
  if (mode === 'relax') {
    return {
      delta: 0.18,
      theta: 0.22,
      alpha: clamp(0.46 + (1 - f) * 0.2),
      beta: 0.12,
      gamma: 0.06,
    }
  }
  if (mode === 'spike') {
    return {
      delta: 0.1,
      theta: 0.12,
      alpha: 0.16,
      beta: 0.28,
      gamma: clamp(0.34 + f * 0.2),
    }
  }
  return {
    delta: 0.12,
    theta: 0.16,
    alpha: clamp(0.22 + (1 - f) * 0.1),
    beta: clamp(0.34 + f * 0.28),
    gamma: clamp(0.12 + f * 0.16),
  }
}

export function simulateEegSample(now: number, channel: number, focus: number, mode: BciState['mode']): number {
  const t = now / 1000
  const base =
    Math.sin(t * (6 + channel) + channel) * 12 +
    Math.sin(t * (10 + channel * 0.4)) * 8 +
    (hashNoise(now * 0.01 + channel * 17) - 0.5) * 6
  const focusGain = mode === 'relax' ? 0.7 : 1 + focus * 0.6
  const spike = mode === 'spike' && Math.sin(t * 9) > 0.92 ? 38 : 0
  return base * focusGain + spike
}

export function pushSample(state: BciState, sample: number[]): BciState {
  const channels = state.channels.map((history, index) => {
    const next = history.slice(1)
    next.push(sample[index] ?? 0)
    return next
  })
  return { ...state, channels, latest: sample.slice(0, CHANNEL_COUNT) }
}

export function tickSimulatedBci(state: BciState, now: number): BciState {
  const focusTarget = state.mode === 'relax' ? 0.28 : state.mode === 'spike' ? 0.86 : 0.72
  const focus = clamp(state.focus * 0.86 + focusTarget * 0.14)
  const sample = Array.from({ length: CHANNEL_COUNT }, (_, channel) =>
    simulateEegSample(now, channel, focus, state.mode),
  )
  const next = pushSample(state, sample)
  const dwell = focus > 0.68 ? clamp(state.dwell + 0.045) : clamp(state.dwell - 0.08)
  return {
    ...next,
    status: 'simulated',
    connected: false,
    bands: bandsFromFocus(focus, state.mode),
    focus,
    dwell,
    spike: state.mode === 'spike',
    error: null,
  }
}

export function applyLivePacket(state: BciState, packet: EegPacket): BciState {
  const sample = Array.from({ length: CHANNEL_COUNT }, (_, index) => packet.channels[index] ?? 0)
  const next = pushSample(state, sample)
  const bands = packet.bands ?? estimateBands(next.channels)
  const focus = packet.focus ?? clamp(bands.beta / Math.max(0.08, bands.alpha + bands.beta))
  const dwell = focus > 0.68 ? clamp(state.dwell + 0.05) : clamp(state.dwell - 0.07)
  return {
    ...next,
    connected: true,
    status: 'live',
    bands,
    focus,
    dwell,
    spike: Math.max(...sample.map((value) => Math.abs(value))) > 45,
    error: null,
    mode: state.mode,
    endpoint: state.endpoint,
    channels: next.channels,
    latest: next.latest,
  }
}

export function estimateBands(channels: number[][]): EegBands {
  const latest = channels.map((history) => history[history.length - 1] ?? 0)
  const energy = latest.reduce((sum, value) => sum + Math.abs(value), 0) / Math.max(1, latest.length)
  const n = clamp(energy / 40)
  return {
    delta: clamp(0.18 + (1 - n) * 0.1),
    theta: 0.16,
    alpha: clamp(0.28 - n * 0.08),
    beta: clamp(0.22 + n * 0.2),
    gamma: clamp(0.1 + n * 0.16),
  }
}

export function parseEegPacket(raw: unknown): EegPacket | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (!Array.isArray(value.channels)) return null
  const channels = value.channels.filter((item): item is number => typeof item === 'number')
  if (channels.length === 0) return null
  const bandsRaw = value.bands
  let bands: EegBands | undefined
  if (bandsRaw && typeof bandsRaw === 'object') {
    const b = bandsRaw as Record<string, unknown>
    bands = {
      delta: Number(b.delta ?? 0),
      theta: Number(b.theta ?? 0),
      alpha: Number(b.alpha ?? 0),
      beta: Number(b.beta ?? 0),
      gamma: Number(b.gamma ?? 0),
    }
  }
  return {
    type: 'eeg',
    timestamp: typeof value.timestamp === 'number' ? value.timestamp : Date.now(),
    channels,
    sampleRate: typeof value.sampleRate === 'number' ? value.sampleRate : 250,
    bands,
    focus: typeof value.focus === 'number' ? value.focus : undefined,
    source: typeof value.source === 'string' ? value.source : undefined,
  }
}

export const LSL_SCHEMA_DOC = `{
  "type": "eeg",
  "timestamp": 1710000000.123,
  "channels": [12.1, -4.0, 8.8, 1.2, -9.4, 3.3, 0.7, -2.2],
  "sampleRate": 250,
  "bands": { "delta": 0.18, "theta": 0.16, "alpha": 0.22, "beta": 0.31, "gamma": 0.13 },
  "focus": 0.72,
  "source": "openbci-lsl-bridge"
}`
