import { clamp } from './math'
import type { PluginAdapterId } from './types'

export const HOME_SETTINGS_KEY = 'telepathy.home.settings.v1'
export const LEARN_PROGRESS_KEY = 'telepathy.learn.v1'
export const RECORDINGS_KEY = 'telepathy.recordings.v1'
export const DEVICE_STATE_KEY = 'telepathy.devices.v1'
export const APP_VERSION = '0.1.0'
export const SIGNAL_SCHEMA_VERSION = 'telepathy.signal.v1'

export type HomeModuleId =
  | 'calibrate'
  | 'learn'
  | 'device'
  | 'data'
  | 'charging'
  | 'update'
  | 'settings'

export type TargetOs = 'windows' | 'macos' | 'browser'
export type BridgeMode = 'cursor' | 'scroll' | 'hud' | 'dwell' | 'precision'
export type UpdateChannel = 'stable' | 'beta' | 'local-dev'
export type LearnDrillId = 'gaze-dwell' | 'hand-gesture' | 'voice-chord'

export interface HomeModule {
  id: HomeModuleId
  title: string
  blurb: string
}

export interface HomeSettings {
  hudOpacity: number
  alwaysOnTop: boolean
  hudShortcut: string
  commandShortcut: string
  cameraDefaultLive: boolean
  micDefaultLive: boolean
  bciDefaultLive: boolean
  autoThreshold: number | null
  holdThreshold: number | null
  updateChannel: UpdateChannel
  localOnly: boolean
  dataOptIn: boolean
}

export interface LearnTarget {
  id: string
  label: string
  hint: string
}

export interface LearnDrill {
  id: LearnDrillId
  title: string
  detail: string
  targets: LearnTarget[]
}

export interface LearnProgress {
  completed: Record<LearnDrillId, string[]>
  updatedAt: number
}

export interface TraceEvent {
  at: number
  channel: string
  label: string
  payload: Record<string, number | string>
}

export interface SessionTrace {
  id: string
  startedAt: number
  endedAt: number | null
  events: TraceEvent[]
}

export interface BatteryReading {
  id: string
  label: string
  level: number
  charging: boolean
  source: 'browser' | 'simulated' | 'unavailable'
  simulated: boolean
}

export interface UpdateCheck {
  checkedAt: number
  channel: UpdateChannel
  currentVersion: string
  latestVersion: string
  status: 'current' | 'checking'
  detail: string
}

export interface DeviceState {
  targetOs: TargetOs
  bridgeMode: BridgeMode
  adapters: Record<PluginAdapterId, 'connected' | 'simulated' | 'offline'>
}

export const HOME_MODULES: HomeModule[] = [
  { id: 'calibrate', title: 'Calibrate', blurb: '30s personal baseline, or Demo 5s' },
  { id: 'learn', title: 'Learn', blurb: 'Gaze, gesture, voice, and chord drills' },
  { id: 'device', title: 'Device Control', blurb: 'Windows 11, macOS, and paired bridges' },
  { id: 'data', title: 'Data Collection', blurb: 'Local-only opt-in session recorder' },
  { id: 'charging', title: 'Charging', blurb: 'Battery and charging telemetry' },
  { id: 'update', title: 'Update', blurb: 'App, channel, and adapter versions' },
  { id: 'settings', title: 'Settings', blurb: 'Ollama, plugin bus, privacy, and safety' },
]

export const LEARN_DRILLS: LearnDrill[] = [
  {
    id: 'gaze-dwell',
    title: 'Gaze dwell targets',
    detail: 'Hold gaze or hover-dwell on each target until it locks.',
    targets: [
      { id: 'left', label: 'Left', hint: 'Dwell on the left target' },
      { id: 'center', label: 'Center', hint: 'Dwell on the center target' },
      { id: 'right', label: 'Right', hint: 'Dwell on the right target' },
    ],
  },
  {
    id: 'hand-gesture',
    title: 'Finger / hand gestures',
    detail: 'Pinch, swipe left, or point. Click a target if the camera is simulated.',
    targets: [
      { id: 'pinch', label: 'Pinch', hint: 'Pinch to select' },
      { id: 'swipe-left', label: 'Swipe left', hint: 'Swipe left across the camera' },
      { id: 'point', label: 'Point', hint: 'Point at the target' },
    ],
  },
  {
    id: 'voice-chord',
    title: 'Voice + chord shortcuts',
    detail: 'Press Cmd/Ctrl+K, then say or type “open failing test”.',
    targets: [
      { id: 'chord', label: 'Cmd/Ctrl+K', hint: 'Open the command chord' },
      { id: 'voice', label: 'open failing test', hint: 'Speak or type the intent' },
    ],
  },
]

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  hudOpacity: 1,
  alwaysOnTop: false,
  hudShortcut: 'CommandOrControl+Shift+Space',
  commandShortcut: 'CommandOrControl+K',
  cameraDefaultLive: false,
  micDefaultLive: false,
  bciDefaultLive: false,
  autoThreshold: null,
  holdThreshold: null,
  updateChannel: 'local-dev',
  localOnly: true,
  dataOptIn: false,
}

export function defaultDeviceState(platform = 'browser'): DeviceState {
  const targetOs: TargetOs = platform.includes('win') ? 'windows' : platform.includes('mac') ? 'macos' : 'browser'
  return {
    targetOs,
    bridgeMode: 'cursor',
    adapters: {
      airpods: 'simulated',
      'apple-watch': 'simulated',
      tobii: 'simulated',
      openbci: 'simulated',
      muse: 'simulated',
      lsl: 'simulated',
    },
  }
}

export function emptyLearnProgress(now = Date.now()): LearnProgress {
  return {
    completed: { 'gaze-dwell': [], 'hand-gesture': [], 'voice-chord': [] },
    updatedAt: now,
  }
}

export function wrapModuleIndex(index: number, delta: number, length = HOME_MODULES.length): number {
  return (index + delta + length) % length
}

export function moduleFromGaze(zone: string, dwell: boolean, current: HomeModuleId): HomeModuleId {
  if (!dwell) return current
  if (zone === 'left') return 'calibrate'
  if (zone === 'center') return 'learn'
  if (zone === 'right') return 'device'
  if (zone === 'up') return 'settings'
  return current
}

export function markLearnTarget(progress: LearnProgress, drill: LearnDrillId, targetId: string, now = Date.now()): LearnProgress {
  const current = progress.completed[drill] ?? []
  if (current.includes(targetId)) return progress
  return {
    completed: { ...progress.completed, [drill]: [...current, targetId] },
    updatedAt: now,
  }
}

export function learnCompletion(progress: LearnProgress): number {
  const total = LEARN_DRILLS.reduce((sum, drill) => sum + drill.targets.length, 0)
  const done = LEARN_DRILLS.reduce((sum, drill) => sum + (progress.completed[drill.id]?.length ?? 0), 0)
  return total === 0 ? 0 : done / total
}

export function canRecord(settings: Pick<HomeSettings, 'localOnly' | 'dataOptIn'>): boolean {
  return settings.localOnly && settings.dataOptIn
}

export function appendTrace(session: SessionTrace, event: TraceEvent, limit = 400): SessionTrace {
  return { ...session, events: [...session.events, event].slice(-limit) }
}

export function tracesToJson(sessions: SessionTrace[]): string {
  return JSON.stringify({ schema: 'telepathy.trace.v1', localOnly: true, sessions }, null, 2)
}

export function tracesToCsv(sessions: SessionTrace[]): string {
  const rows = ['sessionId,startedAt,at,channel,label']
  for (const session of sessions) {
    for (const event of session.events) {
      const label = event.label.replaceAll('"', '""')
      rows.push(`${session.id},${session.startedAt},${event.at},${event.channel},"${label}"`)
    }
  }
  return rows.join('\n')
}

export function replayTraceEvent(session: SessionTrace, elapsedMs: number): TraceEvent | null {
  if (session.events.length === 0) return null
  const start = session.events[0]?.at ?? session.startedAt
  let current = session.events[0] ?? null
  for (const event of session.events) {
    if (event.at - start <= elapsedMs) current = event
    else break
  }
  return current
}

export function browserBatteryReading(level: number, charging: boolean): BatteryReading {
  return {
    id: 'host',
    label: 'This computer',
    level: clamp(level),
    charging,
    source: 'browser',
    simulated: false,
  }
}

export function simulatedDeviceBatteries(now: number, adapters: DeviceState['adapters']): BatteryReading[] {
  return (Object.keys(adapters) as PluginAdapterId[]).map((id, index) => {
    const wave = (Math.sin(now / 8000 + index) + 1) / 2
    const offline = adapters[id] === 'offline'
    return {
      id,
      label: id,
      level: offline ? 0 : clamp(0.42 + wave * 0.5),
      charging: !offline && wave > 0.62,
      source: offline ? 'unavailable' : 'simulated',
      simulated: true,
    }
  })
}

export function checkForUpdates(channel: UpdateChannel, now = Date.now()): UpdateCheck {
  return {
    checkedAt: now,
    channel,
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    status: 'current',
    detail: 'Local check only. No update server was contacted, and no cloud upload occurred.',
  }
}

export function adapterCompatibility(): Array<{ id: PluginAdapterId; schema: string; compatible: boolean }> {
  return (['airpods', 'apple-watch', 'tobii', 'openbci', 'muse', 'lsl'] as PluginAdapterId[]).map((id) => ({
    id,
    schema: SIGNAL_SCHEMA_VERSION,
    compatible: true,
  }))
}

export function loadJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : fallback
  } catch {
    return fallback
  }
}

export function saveJson(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadRecordings(): SessionTrace[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(RECORDINGS_KEY)
    const parsed = raw ? (JSON.parse(raw) as SessionTrace[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
