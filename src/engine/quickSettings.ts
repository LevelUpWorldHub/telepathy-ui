import { clamp } from './math'

export const QUICK_SETTINGS_KEY = 'telepathy.quick.settings.v1'

export type MovementSource = 'gaze-head' | 'finger-hand' | 'trackpad-mouse' | 'bci-hid'
export type CursorMode = 'cursor' | 'scroll' | 'hud' | 'dwell' | 'precision'
export type FingerPress = 'index' | 'middle' | 'ring'
export type ActionCategory =
  | 'Mode & Cursor'
  | 'Clicks & Drag'
  | 'Scroll & Zoom'
  | 'Navigation & OS Windows'
  | 'Telepathy HUD & Safety'
  | 'Editing & Media'
  | 'Disabled'

export type PressAction =
  | 'mode-switching'
  | 'precision-mode'
  | 'pause-resume-movement'
  | 'recenter-gaze-head'
  | 'left-click'
  | 'right-click'
  | 'double-click'
  | 'middle-click'
  | 'click-drag-lock'
  | 'dwell-click-toggle'
  | 'scroll-mode-toggle'
  | 'scroll-up'
  | 'scroll-down'
  | 'zoom-in'
  | 'zoom-out'
  | 'reset-zoom'
  | 'back'
  | 'forward'
  | 'switch-app'
  | 'mission-control'
  | 'show-desktop'
  | 'close-tab'
  | 'open-command-palette'
  | 'toggle-predictive-hud'
  | 'voice-ptt'
  | 'next-approve-intent'
  | 'emergency-stop'
  | 'copy'
  | 'paste'
  | 'undo'
  | 'redo'
  | 'play-pause-media'
  | 'mute-unmute'
  | 'capture-screenshot'
  | 'none'

export interface QuickSettings {
  movementOn: boolean
  source: MovementSource
  smoothing: number
  deadzone: number
  speed: number
  acceleration: boolean
  indexPress: PressAction
  middlePress: PressAction
  ringPress: PressAction
}

export interface CursorPose {
  x: number
  y: number
  velocity: number
}

export interface IntentSignals {
  gazeX: number
  gazeY: number
  yaw: number
  pitch: number
  handX: number
  handY: number
  pointerX: number
  pointerY: number
  viewportWidth: number
  viewportHeight: number
  bciFocus: number
  bciChannel: number
}

export const MOVEMENT_SOURCES: Array<{ id: MovementSource; label: string }> = [
  { id: 'gaze-head', label: 'Camera Gaze/Head' },
  { id: 'finger-hand', label: 'Finger/Hand' },
  { id: 'trackpad-mouse', label: 'Trackpad/Mouse' },
  { id: 'bci-hid', label: 'BCI/HID' },
]

export interface ActionDefinition {
  id: PressAction
  label: string
  category: ActionCategory
}

export const ACTION_CATALOG: ActionDefinition[] = [
  { id: 'mode-switching', label: 'Mode Switching', category: 'Mode & Cursor' },
  { id: 'precision-mode', label: 'Precision Mode', category: 'Mode & Cursor' },
  { id: 'pause-resume-movement', label: 'Pause / Resume Movement', category: 'Mode & Cursor' },
  { id: 'recenter-gaze-head', label: 'Recenter Gaze & Head', category: 'Mode & Cursor' },
  { id: 'left-click', label: 'Left Click', category: 'Clicks & Drag' },
  { id: 'right-click', label: 'Right Click', category: 'Clicks & Drag' },
  { id: 'double-click', label: 'Double Click', category: 'Clicks & Drag' },
  { id: 'middle-click', label: 'Middle Click', category: 'Clicks & Drag' },
  { id: 'click-drag-lock', label: 'Click & Drag Lock', category: 'Clicks & Drag' },
  { id: 'dwell-click-toggle', label: 'Dwell Click Toggle', category: 'Clicks & Drag' },
  { id: 'scroll-mode-toggle', label: 'Scroll Mode Toggle', category: 'Scroll & Zoom' },
  { id: 'scroll-up', label: 'Scroll Up', category: 'Scroll & Zoom' },
  { id: 'scroll-down', label: 'Scroll Down', category: 'Scroll & Zoom' },
  { id: 'zoom-in', label: 'Zoom In', category: 'Scroll & Zoom' },
  { id: 'zoom-out', label: 'Zoom Out', category: 'Scroll & Zoom' },
  { id: 'reset-zoom', label: 'Reset Zoom', category: 'Scroll & Zoom' },
  { id: 'back', label: 'Back', category: 'Navigation & OS Windows' },
  { id: 'forward', label: 'Forward', category: 'Navigation & OS Windows' },
  { id: 'switch-app', label: 'Switch App (Cmd+Tab / Alt+Tab)', category: 'Navigation & OS Windows' },
  { id: 'mission-control', label: 'Mission Control / Task View', category: 'Navigation & OS Windows' },
  { id: 'show-desktop', label: 'Show Desktop / Home', category: 'Navigation & OS Windows' },
  { id: 'close-tab', label: 'Close Tab', category: 'Navigation & OS Windows' },
  { id: 'open-command-palette', label: 'Open Command Palette (Cmd/Ctrl+K)', category: 'Telepathy HUD & Safety' },
  { id: 'toggle-predictive-hud', label: 'Toggle Predictive HUD', category: 'Telepathy HUD & Safety' },
  { id: 'voice-ptt', label: 'Voice Push-to-Talk', category: 'Telepathy HUD & Safety' },
  { id: 'next-approve-intent', label: 'Next / Approve Intent', category: 'Telepathy HUD & Safety' },
  { id: 'emergency-stop', label: 'Fail-Closed Emergency Stop', category: 'Telepathy HUD & Safety' },
  { id: 'copy', label: 'Copy', category: 'Editing & Media' },
  { id: 'paste', label: 'Paste', category: 'Editing & Media' },
  { id: 'undo', label: 'Undo', category: 'Editing & Media' },
  { id: 'redo', label: 'Redo', category: 'Editing & Media' },
  { id: 'play-pause-media', label: 'Play / Pause Media', category: 'Editing & Media' },
  { id: 'mute-unmute', label: 'Mute / Unmute', category: 'Editing & Media' },
  { id: 'capture-screenshot', label: 'Capture Screenshot', category: 'Editing & Media' },
  { id: 'none', label: 'None (Disabled)', category: 'Disabled' },
]

export const ACTION_CATEGORIES: ActionCategory[] = [
  'Mode & Cursor',
  'Clicks & Drag',
  'Scroll & Zoom',
  'Navigation & OS Windows',
  'Telepathy HUD & Safety',
  'Editing & Media',
  'Disabled',
]

export const CURSOR_MODES: CursorMode[] = ['cursor', 'scroll', 'hud', 'dwell', 'precision']

const LEGACY_ACTIONS: Record<string, PressAction> = {
  'dwell-select': 'dwell-click-toggle',
  'drag-lock': 'click-drag-lock',
  'back-undo': 'undo',
  'quick-hud': 'toggle-predictive-hud',
}

export function isPressAction(value: string): value is PressAction {
  return ACTION_CATALOG.some((action) => action.id === value)
}

export function normalizePressAction(value: string | undefined, fallback: PressAction): PressAction {
  if (!value) return fallback
  const mapped = LEGACY_ACTIONS[value] ?? value
  return isPressAction(mapped) ? mapped : fallback
}

export function actionLabel(id: PressAction): string {
  return ACTION_CATALOG.find((action) => action.id === id)?.label ?? id
}

export function filterActions(query: string): ActionDefinition[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return ACTION_CATALOG
  return ACTION_CATALOG.filter(
    (action) => action.label.toLowerCase().includes(needle) || action.category.toLowerCase().includes(needle),
  )
}

export const DEFAULT_QUICK_SETTINGS: QuickSettings = {
  movementOn: true,
  source: 'gaze-head',
  smoothing: 0.35,
  deadzone: 0.04,
  speed: 1,
  acceleration: true,
  indexPress: 'left-click',
  middlePress: 'mode-switching',
  ringPress: 'right-click',
}


export function clampSpeed(speed: number): number {
  return clamp(speed, 0.25, 3)
}

export function nextCursorMode(mode: CursorMode): CursorMode {
  const index = CURSOR_MODES.indexOf(mode)
  return CURSOR_MODES[(index + 1) % CURSOR_MODES.length] ?? 'cursor'
}

export function effectiveSpeed(
  settings: QuickSettings,
  mode: CursorMode,
  precision: boolean,
  precisionFactor = 0.35,
): number {
  const slowed = mode === 'precision' || precision ? clamp(precisionFactor, 0.15, 1) : 1
  return clampSpeed(settings.speed * slowed)
}

export function applyDeadzone(delta: number, deadzone: number): number {
  return Math.abs(delta) < deadzone ? 0 : delta
}

export function cursorGain(speed: number, acceleration: boolean, velocity: number): number {
  const base = clampSpeed(speed)
  if (!acceleration) return base
  return clamp(base * (1 + clamp(velocity / 1.4, 0, 1.2)), 0.25, 4.5)
}

export function intentTarget(source: MovementSource, signals: IntentSignals): { x: number; y: number } {
  switch (source) {
    case 'gaze-head':
      return {
        x: clamp(signals.gazeX + signals.yaw * 0.08),
        y: clamp(signals.gazeY + signals.pitch * 0.08),
      }
    case 'finger-hand':
      return { x: clamp(signals.handX), y: clamp(signals.handY) }
    case 'trackpad-mouse':
      return {
        x: clamp(signals.pointerX / Math.max(1, signals.viewportWidth)),
        y: clamp(signals.pointerY / Math.max(1, signals.viewportHeight)),
      }
    case 'bci-hid':
      return {
        x: clamp(0.5 + signals.bciChannel / 80),
        y: clamp(1 - signals.bciFocus),
      }
    default: {
      const exhaustive: never = source
      return exhaustive
    }
  }
}

export function stepCursor(
  current: CursorPose,
  target: { x: number; y: number },
  settings: QuickSettings,
  dt: number,
): CursorPose {
  if (!settings.movementOn) return { ...current, velocity: 0 }
  const dx = applyDeadzone(target.x - current.x, settings.deadzone)
  const dy = applyDeadzone(target.y - current.y, settings.deadzone)
  const distance = Math.hypot(dx, dy)
  const gain = cursorGain(settings.speed, settings.acceleration, distance / Math.max(dt, 0.008))
  const follow = clamp((1 - clamp(settings.smoothing, 0, 0.92)) * gain * Math.min(1, dt * 8), 0.02, 1)
  const x = clamp(current.x + dx * follow)
  const y = clamp(current.y + dy * follow)
  return {
    x,
    y,
    velocity: Math.hypot(x - current.x, y - current.y) / Math.max(dt, 0.008),
  }
}

export function actionForPress(settings: QuickSettings, press: FingerPress): PressAction {
  switch (press) {
    case 'index':
      return settings.indexPress
    case 'middle':
      return settings.middlePress
    case 'ring':
      return settings.ringPress
    default: {
      const exhaustive: never = press
      return exhaustive
    }
  }
}

export function loadQuickSettings(): QuickSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_QUICK_SETTINGS
  try {
    const raw = localStorage.getItem(QUICK_SETTINGS_KEY)
    if (!raw) return DEFAULT_QUICK_SETTINGS
    const parsed = JSON.parse(raw) as Partial<QuickSettings>
    return {
      ...DEFAULT_QUICK_SETTINGS,
      ...parsed,
      speed: clampSpeed(parsed.speed ?? DEFAULT_QUICK_SETTINGS.speed),
      smoothing: clamp(parsed.smoothing ?? DEFAULT_QUICK_SETTINGS.smoothing, 0, 0.9),
      deadzone: clamp(parsed.deadzone ?? DEFAULT_QUICK_SETTINGS.deadzone, 0, 0.2),
      indexPress: normalizePressAction(parsed.indexPress, DEFAULT_QUICK_SETTINGS.indexPress),
      middlePress: normalizePressAction(parsed.middlePress, DEFAULT_QUICK_SETTINGS.middlePress),
      ringPress: normalizePressAction(parsed.ringPress, DEFAULT_QUICK_SETTINGS.ringPress),
    }
  } catch {
    return DEFAULT_QUICK_SETTINGS
  }
}

export function saveQuickSettings(settings: QuickSettings): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(QUICK_SETTINGS_KEY, JSON.stringify(settings))
}
