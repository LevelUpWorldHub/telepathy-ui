import { clamp, hashNoise } from './math'
import type { PluginAdapterId, PluginAdapterState, TelepathySignalV1 } from './types'

export const SIGNAL_SCHEMA = 'telepathy.signal.v1'

export const PLUGIN_ADAPTERS: Array<{ id: PluginAdapterId; label: string }> = [
  { id: 'airpods', label: 'AirPods head-nods' },
  { id: 'apple-watch', label: 'Apple Watch gestures' },
  { id: 'tobii', label: 'Tobii eye-tracker' },
  { id: 'openbci', label: 'OpenBCI headset' },
  { id: 'muse', label: 'Muse headband' },
  { id: 'lsl', label: 'LSL stream' },
]

export const SIGNAL_SCHEMA_DOC = `{
  "schema": "telepathy.signal.v1",
  "adapter": "airpods" | "apple-watch" | "tobii" | "openbci" | "muse",
  "timestamp": 1710000000123,
  "kind": "head-nod" | "gesture" | "gaze" | "eeg" | "battery",
  "payload": { "yaw": 0.12, "nod": true },
  "quality": 0.91,
  "simulated": true
}`

export function createAdapterStates(): PluginAdapterState[] {
  return PLUGIN_ADAPTERS.map((adapter) => ({
    id: adapter.id,
    label: adapter.label,
    status: 'simulated',
    lastEvent: null,
  }))
}

export function parseSignalV1(raw: unknown): TelepathySignalV1 | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (value.schema !== SIGNAL_SCHEMA) return null
  const adapter = value.adapter
  const kind = value.kind
  if (!PLUGIN_ADAPTERS.some((item) => item.id === adapter)) return null
  if (kind !== 'head-nod' && kind !== 'gesture' && kind !== 'gaze' && kind !== 'eeg' && kind !== 'battery') {
    return null
  }
  const payload =
    value.payload && typeof value.payload === 'object' ? (value.payload as Record<string, number | string | boolean>) : {}
  return {
    schema: 'telepathy.signal.v1',
    adapter: adapter as PluginAdapterId,
    timestamp: typeof value.timestamp === 'number' ? value.timestamp : Date.now(),
    kind,
    payload,
    quality: clamp(typeof value.quality === 'number' ? value.quality : 0.5),
    simulated: Boolean(value.simulated),
  }
}

export function simulateAdapterEvent(adapter: PluginAdapterId, now: number): TelepathySignalV1 {
  const wave = hashNoise(now / 400 + adapter.length)
  switch (adapter) {
    case 'airpods':
      return event(adapter, now, 'head-nod', { nod: wave > 0.72, pitch: Number((wave - 0.5).toFixed(2)) }, wave)
    case 'apple-watch':
      return event(adapter, now, 'gesture', { gesture: wave > 0.66 ? 'pinch' : 'idle', battery: 0.74 }, wave)
    case 'tobii':
      return event(adapter, now, 'gaze', { x: Number((0.5 + (wave - 0.5) * 0.4).toFixed(2)), y: 0.42 }, wave)
    case 'openbci':
      return event(adapter, now, 'eeg', { focus: Number((0.45 + wave * 0.4).toFixed(2)), channels: 8 }, wave)
    case 'muse':
      return event(adapter, now, 'eeg', { alpha: Number((0.3 + wave * 0.3).toFixed(2)), quality: 0.8 }, wave)
    case 'lsl':
      return event(adapter, now, 'eeg', { focus: Number((0.4 + wave * 0.45).toFixed(2)), stream: 'lsl' }, wave)
    default: {
      const exhaustive: never = adapter
      return exhaustive
    }
  }
}

function event(
  adapter: PluginAdapterId,
  now: number,
  kind: TelepathySignalV1['kind'],
  payload: Record<string, number | string | boolean>,
  quality: number,
): TelepathySignalV1 {
  return {
    schema: 'telepathy.signal.v1',
    adapter,
    timestamp: now,
    kind,
    payload,
    quality: clamp(0.55 + quality * 0.4),
    simulated: true,
  }
}
