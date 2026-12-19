import { clamp } from './math'
import { CHANNELS, CHANNEL_WEIGHTS, type ChannelId, type IntentDefinition } from './types'
import { clampSpeed, normalizePressAction, type PressAction } from './quickSettings'

export const CONTROL_SETTINGS_KEY = 'telepathy.control.v1'

export type ProfileId = 'daily' | 'pitch-safe' | 'hands-free' | string
export type PolicyClass =
  | 'navigation'
  | 'window'
  | 'editing'
  | 'messaging'
  | 'deploy'
  | 'trading'
export type PolicyMode = 'auto' | 'confirm' | 'blocked'
export type HidBridge = 'macos-accessibility' | 'windows-uia' | 'bluetooth-hid'
export type VoiceMode = 'push-to-talk' | 'continuous'
export type CameraFacing = 'user' | 'environment'

export interface ControlProfile {
  id: ProfileId
  name: string
  builtIn: boolean
}

export interface ControlSettings {
  version: 1
  profileId: ProfileId
  profiles: ControlProfile[]
  alwaysOnTop: boolean
  framelessHud: boolean
  hudOpacity: number
  compactMode: boolean
  highContrast: boolean
  soundFeedback: boolean
  hapticFeedback: boolean
  movementOn: boolean
  cursorSpeed: number
  acceleration: boolean
  smoothing: number
  deadzone: number
  precisionFactor: number
  dwellMs: number
  scrollSensitivity: number
  mappings: {
    index: PressAction
    middle: PressAction
    ring: PressAction
    blinkDwell: PressAction
    headNod: PressAction
    globalHotkey: PressAction
  }
  globalHotkey: string
  channelEnabled: Record<ChannelId, boolean>
  channelWeights: Record<ChannelId, number>
  cameraFacing: CameraFacing
  cameraFps: number
  cameraMirror: boolean
  voiceLang: string
  voiceMode: VoiceMode
  noiseFloor: number
  autoAdaptCalibration: boolean
  targetOs: 'windows' | 'macos' | 'browser'
  hidBridge: HidBridge
  hidTargets: string[]
  pluginEndpoint: string
  pluginAutoReconnect: boolean
  adapterEnabled: Record<string, boolean>
  ollamaEndpoint: string
  ollamaModel: string
  ollamaTimeoutMs: number
  ollamaFallback: boolean
  policyMatrix: Record<PolicyClass, PolicyMode>
  autoThreshold: number
  holdThreshold: number
  emergencyHotkey: string
  localOnly: boolean
  dataOptIn: boolean
  retentionLimit: number
  updateChannel: 'stable' | 'beta' | 'local-dev'
  customSnapshots: Record<string, ControlSettings>
}

export interface SettingsHit {
  section: string
  label: string
  keywords: string
}

export const POLICY_CLASSES: Array<{ id: PolicyClass; label: string }> = [
  { id: 'navigation', label: 'Navigation / Read' },
  { id: 'window', label: 'Window / OS Control' },
  { id: 'editing', label: 'Editing / Clipboard' },
  { id: 'messaging', label: 'External Messaging' },
  { id: 'deploy', label: 'Code / Deploy' },
  { id: 'trading', label: 'Financial / Trading' },
]

export const CONTROL_SECTIONS = [
  { id: 'general', label: 'General & Profiles' },
  { id: 'input', label: 'Input & Cursor Control' },
  { id: 'sensors', label: 'Sensors & Signal Fusion' },
  { id: 'devices', label: 'Devices, OS Bridges & Local AI' },
  { id: 'safety', label: 'Safety & Autonomous Rails' },
  { id: 'privacy', label: 'Privacy & Data' },
  { id: 'updates', label: 'Updates & Diagnostics' },
] as const

export type ControlSectionId = (typeof CONTROL_SECTIONS)[number]['id']

const enabledAll = Object.fromEntries(CHANNELS.map((id) => [id, true])) as Record<ChannelId, boolean>

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  version: 1,
  profileId: 'daily',
  profiles: [
    { id: 'daily', name: 'Daily Driver', builtIn: true },
    { id: 'pitch-safe', name: 'Investor Pitch Safe', builtIn: true },
    { id: 'hands-free', name: 'Hands-Free Accessibility', builtIn: true },
  ],
  alwaysOnTop: false,
  framelessHud: false,
  hudOpacity: 1,
  compactMode: false,
  highContrast: false,
  soundFeedback: false,
  hapticFeedback: false,
  movementOn: true,
  cursorSpeed: 1,
  acceleration: true,
  smoothing: 0.35,
  deadzone: 0.04,
  precisionFactor: 0.35,
  dwellMs: 750,
  scrollSensitivity: 1,
  mappings: {
    index: 'left-click',
    middle: 'mode-switching',
    ring: 'right-click',
    blinkDwell: 'dwell-click-toggle',
    headNod: 'next-approve-intent',
    globalHotkey: 'open-command-palette',
  },
  globalHotkey: 'Control+Shift+K',
  channelEnabled: enabledAll,
  channelWeights: { ...CHANNEL_WEIGHTS },
  cameraFacing: 'user',
  cameraFps: 24,
  cameraMirror: true,
  voiceLang: 'en-US',
  voiceMode: 'continuous',
  noiseFloor: 0.2,
  autoAdaptCalibration: true,
  targetOs: 'browser',
  hidBridge: 'macos-accessibility',
  hidTargets: ['Built-in trackpad', 'Bluetooth HID pointer'],
  pluginEndpoint: 'ws://localhost:8766',
  pluginAutoReconnect: true,
  adapterEnabled: {
    openbci: true,
    muse: true,
    lsl: true,
    tobii: true,
    'apple-watch': true,
    airpods: true,
  },
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
  ollamaTimeoutMs: 4000,
  ollamaFallback: true,
  policyMatrix: {
    navigation: 'auto',
    window: 'confirm',
    editing: 'auto',
    messaging: 'confirm',
    deploy: 'confirm',
    trading: 'confirm',
  },
  autoThreshold: 0.78,
  holdThreshold: 0.42,
  emergencyHotkey: 'Escape+Escape',
  localOnly: true,
  dataOptIn: false,
  retentionLimit: 8,
  updateChannel: 'local-dev',
  customSnapshots: {},
}

export const SETTINGS_INDEX: SettingsHit[] = [
  { section: 'general', label: 'Profiles', keywords: 'daily driver investor pitch hands-free custom rename' },
  { section: 'general', label: 'Always-on-Top', keywords: 'window hud' },
  { section: 'general', label: 'Frameless HUD Mode', keywords: 'window decorations' },
  { section: 'general', label: 'HUD Opacity', keywords: 'transparency' },
  { section: 'general', label: 'Compact Mode', keywords: 'layout density' },
  { section: 'general', label: 'High-Contrast Accessibility Mode', keywords: 'contrast vision' },
  { section: 'general', label: 'Sound Feedback', keywords: 'beep audio' },
  { section: 'general', label: 'Haptic Feedback', keywords: 'vibrate' },
  { section: 'general', label: 'Export Import Reset', keywords: 'json config defaults' },
  { section: 'input', label: 'Movement', keywords: 'cursor speed acceleration smoothing deadzone' },
  { section: 'input', label: 'Precision Slow-Factor', keywords: 'precision' },
  { section: 'input', label: 'Dwell-Click Timer', keywords: 'dwell blink' },
  { section: 'input', label: 'Scroll Sensitivity', keywords: 'scroll' },
  { section: 'input', label: 'Action Mapping Matrix', keywords: 'index middle ring blink nod hotkey' },
  { section: 'sensors', label: 'Channel weights', keywords: 'keyboard hands gaze face voice bci fusion' },
  { section: 'sensors', label: 'Camera', keywords: 'source fps mirror' },
  { section: 'sensors', label: 'Voice', keywords: 'language push-to-talk continuous' },
  { section: 'sensors', label: 'Calibration', keywords: 'noise floor auto-adapt' },
  { section: 'devices', label: 'Target OS', keywords: 'macos windows accessibility uia bluetooth hid' },
  { section: 'devices', label: 'Plugin Bus', keywords: 'websocket openbci muse lsl tobii watch airpods' },
  { section: 'devices', label: 'Ollama', keywords: 'local llm tailscale timeout fallback' },
  { section: 'safety', label: 'Policy Matrix', keywords: 'auto confirm blocked deploy trade' },
  { section: 'safety', label: 'Emergency Stop', keywords: 'escape hotkey' },
  { section: 'safety', label: 'Audit Log', keywords: 'export filter' },
  { section: 'privacy', label: 'Local-Only Mode', keywords: 'cloud upload recording retention' },
  { section: 'privacy', label: 'Permission Diagnostics', keywords: 'camera microphone battery websocket' },
  { section: 'updates', label: 'Release Channel', keywords: 'stable beta diagnostics fps' },
]

export function classifyIntent(intent: Pick<IntentDefinition, 'id' | 'risk'>): PolicyClass {
  if (intent.id === 'execute-trade' || intent.id === 'inspect-risk') return 'trading'
  if (intent.id === 'deploy-staging' || intent.id === 'merge-pr' || intent.id === 'run-local-build') return 'deploy'
  if (intent.id === 'send-desk-message' || intent.id === 'share-doc') return 'messaging'
  if (intent.id === 'save-doc' || intent.id === 'insert-heading' || intent.id === 'sync-notes') return 'editing'
  if (intent.id === 'switch-mac' || intent.id === 'switch-windows') return 'window'
  if (intent.risk === 'high') return 'deploy'
  return 'navigation'
}

export function filterSettings(query: string): SettingsHit[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return SETTINGS_INDEX
  return SETTINGS_INDEX.filter(
    (item) => item.label.toLowerCase().includes(needle) || item.keywords.includes(needle) || item.section.includes(needle),
  )
}

export function clampControlSettings(settings: ControlSettings): ControlSettings {
  return {
    ...settings,
    hudOpacity: clamp(settings.hudOpacity, 0.4, 1),
    cursorSpeed: clampSpeed(settings.cursorSpeed),
    smoothing: clamp(settings.smoothing, 0, 0.9),
    deadzone: clamp(settings.deadzone, 0, 0.2),
    precisionFactor: clamp(settings.precisionFactor, 0.15, 1),
    dwellMs: Math.round(clamp(settings.dwellMs, 200, 2000)),
    scrollSensitivity: clamp(settings.scrollSensitivity, 0.25, 3),
    cameraFps: Math.round(clamp(settings.cameraFps, 8, 60)),
    noiseFloor: clamp(settings.noiseFloor, 0, 1),
    ollamaTimeoutMs: Math.round(clamp(settings.ollamaTimeoutMs, 500, 20000)),
    autoThreshold: clamp(settings.autoThreshold, 0.55, 0.98),
    holdThreshold: clamp(settings.holdThreshold, 0.2, 0.7),
    retentionLimit: Math.round(clamp(settings.retentionLimit, 1, 40)),
    mappings: {
      index: normalizePressAction(settings.mappings.index, DEFAULT_CONTROL_SETTINGS.mappings.index),
      middle: normalizePressAction(settings.mappings.middle, DEFAULT_CONTROL_SETTINGS.mappings.middle),
      ring: normalizePressAction(settings.mappings.ring, DEFAULT_CONTROL_SETTINGS.mappings.ring),
      blinkDwell: normalizePressAction(settings.mappings.blinkDwell, DEFAULT_CONTROL_SETTINGS.mappings.blinkDwell),
      headNod: normalizePressAction(settings.mappings.headNod, DEFAULT_CONTROL_SETTINGS.mappings.headNod),
      globalHotkey: normalizePressAction(settings.mappings.globalHotkey, DEFAULT_CONTROL_SETTINGS.mappings.globalHotkey),
    },
  }
}

export function profileSettings(profileId: ProfileId, current: ControlSettings): ControlSettings {
  if (profileId === 'pitch-safe') {
    return clampControlSettings({
      ...current,
      profileId,
      movementOn: true,
      soundFeedback: false,
      hapticFeedback: false,
      voiceMode: 'push-to-talk',
      localOnly: true,
      dataOptIn: false,
      policyMatrix: {
        ...current.policyMatrix,
        messaging: 'confirm',
        deploy: 'confirm',
        trading: 'confirm',
      },
    })
  }
  if (profileId === 'hands-free') {
    return clampControlSettings({
      ...current,
      profileId,
      movementOn: true,
      cursorSpeed: 0.85,
      voiceMode: 'continuous',
      hapticFeedback: true,
      mappings: { ...current.mappings, blinkDwell: 'left-click', headNod: 'next-approve-intent' },
    })
  }
  if (profileId === 'daily') {
    return clampControlSettings({
      ...DEFAULT_CONTROL_SETTINGS,
      profiles: current.profiles,
      customSnapshots: current.customSnapshots,
      profileId: 'daily',
    })
  }
  const snapshot = current.customSnapshots[profileId]
  return clampControlSettings(snapshot ? { ...snapshot, profiles: current.profiles, customSnapshots: current.customSnapshots, profileId } : { ...current, profileId })
}

export function snapshotForProfile(settings: ControlSettings): ControlSettings {
  return { ...settings, customSnapshots: {} }
}

export function matchesChord(event: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }, chord: string): boolean {
  const parts = chord.split('+').map((part) => part.trim().toLowerCase()).filter(Boolean)
  if (parts.length === 0) return false
  const key = parts[parts.length - 1] ?? ''
  const needsCtrl = parts.includes('control') || parts.includes('ctrl') || parts.includes('cmd') || parts.includes('command') || parts.includes('meta')
  const needsShift = parts.includes('shift')
  const needsAlt = parts.includes('alt') || parts.includes('option')
  const eventKey = event.key.toLowerCase() === ' ' ? 'space' : event.key.toLowerCase()
  const wanted = key === 'escape' || key === 'esc' ? 'escape' : key
  return (
    eventKey === wanted &&
    (event.ctrlKey || event.metaKey) === needsCtrl &&
    event.shiftKey === needsShift &&
    event.altKey === needsAlt
  )
}

export function isEscapeChord(chord: string): boolean {
  const normalized = chord.replaceAll(' ', '').toLowerCase()
  return normalized === 'escape+escape' || normalized === 'esc+esc'
}

export function loadControlSettings(): ControlSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_CONTROL_SETTINGS
  try {
    const raw = localStorage.getItem(CONTROL_SETTINGS_KEY)
    if (!raw) return DEFAULT_CONTROL_SETTINGS
    const parsed = JSON.parse(raw) as Partial<ControlSettings>
    if (parsed.version !== 1) return DEFAULT_CONTROL_SETTINGS
    return clampControlSettings({
      ...DEFAULT_CONTROL_SETTINGS,
      ...parsed,
      profiles: parsed.profiles?.length ? parsed.profiles : DEFAULT_CONTROL_SETTINGS.profiles,
      mappings: { ...DEFAULT_CONTROL_SETTINGS.mappings, ...parsed.mappings },
      channelEnabled: { ...DEFAULT_CONTROL_SETTINGS.channelEnabled, ...parsed.channelEnabled },
      channelWeights: { ...DEFAULT_CONTROL_SETTINGS.channelWeights, ...parsed.channelWeights },
      adapterEnabled: { ...DEFAULT_CONTROL_SETTINGS.adapterEnabled, ...parsed.adapterEnabled },
      policyMatrix: { ...DEFAULT_CONTROL_SETTINGS.policyMatrix, ...parsed.policyMatrix },
      customSnapshots: parsed.customSnapshots ?? {},
    })
  } catch {
    return DEFAULT_CONTROL_SETTINGS
  }
}

export function saveControlSettings(settings: ControlSettings): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(CONTROL_SETTINGS_KEY, JSON.stringify(settings))
}

export function parseControlImport(text: string): ControlSettings | null {
  try {
    const parsed = JSON.parse(text) as Partial<ControlSettings>
    if (parsed.version !== 1) return null
    return clampControlSettings({
      ...DEFAULT_CONTROL_SETTINGS,
      ...parsed,
      version: 1,
      mappings: { ...DEFAULT_CONTROL_SETTINGS.mappings, ...parsed.mappings },
      policyMatrix: { ...DEFAULT_CONTROL_SETTINGS.policyMatrix, ...parsed.policyMatrix },
      customSnapshots: parsed.customSnapshots ?? {},
    })
  } catch {
    return null
  }
}
