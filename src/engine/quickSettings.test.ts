import { describe, expect, it } from 'vitest'
import {
  DEFAULT_QUICK_SETTINGS,
  ACTION_CATALOG,
  actionForPress,
  applyDeadzone,
  clampSpeed,
  cursorGain,
  effectiveSpeed,
  filterActions,
  intentTarget,
  nextCursorMode,
  normalizePressAction,
  stepCursor,
} from './quickSettings'

describe('quick settings cursor engine', () => {
  it('clamps speed and ignores motion inside the deadzone', () => {
    expect(clampSpeed(0.1)).toBe(0.25)
    expect(clampSpeed(4)).toBe(3)
    expect(applyDeadzone(0.02, 0.04)).toBe(0)
    expect(applyDeadzone(0.2, 0.04)).toBe(0.2)
  })

  it('moves faster with a higher speed and acceleration curve', () => {
    const slow = stepCursor(
      { x: 0.2, y: 0.2, velocity: 0 },
      { x: 0.8, y: 0.2 },
      { ...DEFAULT_QUICK_SETTINGS, speed: 0.25, acceleration: false, smoothing: 0.1, deadzone: 0 },
      0.05,
    )
    const fast = stepCursor(
      { x: 0.2, y: 0.2, velocity: 0 },
      { x: 0.8, y: 0.2 },
      { ...DEFAULT_QUICK_SETTINGS, speed: 3, acceleration: true, smoothing: 0.1, deadzone: 0 },
      0.05,
    )
    expect(fast.x).toBeGreaterThan(slow.x)
    expect(cursorGain(1, true, 1.2)).toBeGreaterThan(cursorGain(1, false, 1.2))
  })

  it('freezes the cursor when movement is off', () => {
    const held = stepCursor(
      { x: 0.4, y: 0.5, velocity: 0.2 },
      { x: 0.9, y: 0.1 },
      { ...DEFAULT_QUICK_SETTINGS, movementOn: false },
      0.05,
    )
    expect(held).toEqual({ x: 0.4, y: 0.5, velocity: 0 })
  })

  it('maps each movement source onto a normalized intent target', () => {
    const signals = {
      gazeX: 0.2,
      gazeY: 0.3,
      yaw: 0,
      pitch: 0,
      handX: 0.7,
      handY: 0.6,
      pointerX: 500,
      pointerY: 250,
      viewportWidth: 1000,
      viewportHeight: 500,
      bciFocus: 0.8,
      bciChannel: 8,
    }
    expect(intentTarget('gaze-head', signals)).toEqual({ x: 0.2, y: 0.3 })
    expect(intentTarget('finger-hand', signals)).toEqual({ x: 0.7, y: 0.6 })
    expect(intentTarget('trackpad-mouse', signals)).toEqual({ x: 0.5, y: 0.5 })
    expect(intentTarget('bci-hid', signals).y).toBeCloseTo(0.2)
  })
})

describe('finger press mappings', () => {
  it('defaults index to left click and middle to mode switching', () => {
    expect(actionForPress(DEFAULT_QUICK_SETTINGS, 'index')).toBe('left-click')
    expect(actionForPress(DEFAULT_QUICK_SETTINGS, 'middle')).toBe('mode-switching')
    expect(actionForPress(DEFAULT_QUICK_SETTINGS, 'ring')).toBe('right-click')
    expect(nextCursorMode('cursor')).toBe('scroll')
    expect(nextCursorMode('dwell')).toBe('precision')
    expect(nextCursorMode('precision')).toBe('cursor')
  })

  it('lists every requested action and searches the shared catalog', () => {
    const labels = ACTION_CATALOG.map((action) => action.label)
    for (const label of [
      'Mode Switching',
      'Precision Mode',
      'Pause / Resume Movement',
      'Recenter Gaze & Head',
      'Left Click',
      'Right Click',
      'Double Click',
      'Middle Click',
      'Click & Drag Lock',
      'Dwell Click Toggle',
      'Scroll Mode Toggle',
      'Scroll Up',
      'Scroll Down',
      'Zoom In',
      'Zoom Out',
      'Reset Zoom',
      'Back',
      'Forward',
      'Switch App (Cmd+Tab / Alt+Tab)',
      'Mission Control / Task View',
      'Show Desktop / Home',
      'Close Tab',
      'Open Command Palette (Cmd/Ctrl+K)',
      'Toggle Predictive HUD',
      'Voice Push-to-Talk',
      'Next / Approve Intent',
      'Fail-Closed Emergency Stop',
      'Copy',
      'Paste',
      'Undo',
      'Redo',
      'Play / Pause Media',
      'Mute / Unmute',
      'Capture Screenshot',
      'None (Disabled)',
    ]) {
      expect(labels).toContain(label)
    }
    expect(filterActions('zoom').map((action) => action.id)).toEqual([
      'scroll-mode-toggle',
      'scroll-up',
      'scroll-down',
      'zoom-in',
      'zoom-out',
      'reset-zoom',
    ])
    expect(filterActions('Zoom In').map((action) => action.id)).toEqual(['zoom-in'])
    expect(normalizePressAction('dwell-select', 'left-click')).toBe('dwell-click-toggle')
    expect(effectiveSpeed(DEFAULT_QUICK_SETTINGS, 'precision', false)).toBeLessThan(DEFAULT_QUICK_SETTINGS.speed)
  })
})
