import { useCallback, useEffect, useRef, useState } from 'react'
import { CONTEXTS } from '../engine/catalog'
import type { BridgeMode } from '../engine/homeSetup'
import {
  actionForPress,
  actionLabel,
  effectiveSpeed,
  intentTarget,
  loadQuickSettings,
  nextCursorMode,
  saveQuickSettings,
  stepCursor,
  type CursorMode,
  type CursorPose,
  type FingerPress,
  type PressAction,
  type QuickSettings,
} from '../engine/quickSettings'
import type { ContextId } from '../engine/types'
import { DEFAULT_CONTROL_SETTINGS, type ControlSettings } from '../engine/controlPanel'
import type { HomeSetupController } from './useHomeSetup'
import type { TelepathyController } from './useTelepathy'

export interface ActionEvent {
  at: number
  press: FingerPress | 'system'
  action: string
  detail: string
}

export interface ScreenshotStamp {
  at: number
  context: string
  mode: string
  query: string
  cursor: string
}

interface ActionMemory {
  query: string
  mode: CursorMode
  zoom: number
  movementOn: boolean
  mediaPlaying: boolean
  muted: boolean
}

function asCursorMode(mode: BridgeMode): CursorMode {
  return mode
}

export function useQuickSettings(
  base: TelepathyController,
  home: HomeSetupController,
  control: ControlSettings = DEFAULT_CONTROL_SETTINGS,
) {
  const [quickOpen, setQuickOpen] = useState(false)
  const [quick, setQuick] = useState<QuickSettings>(() => loadQuickSettings())
  const [cursor, setCursor] = useState<CursorPose>({ x: 0.5, y: 0.5, velocity: 0 })
  const [dragLock, setDragLock] = useState(false)
  const [dwellClick, setDwellClick] = useState(false)
  const [precision, setPrecision] = useState(false)
  const [emergencyStop, setEmergencyStop] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [mediaPlaying, setMediaPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [clipboard, setClipboard] = useState('')
  const [actionBanner, setActionBanner] = useState('Action rail ready')
  const [clickFlash, setClickFlash] = useState<string | null>(null)
  const [missionOpen, setMissionOpen] = useState(false)
  const [screenshot, setScreenshot] = useState<ScreenshotStamp | null>(null)
  const [actionEvents, setActionEvents] = useState<ActionEvent[]>([])
  const [lastPress, setLastPress] = useState<FingerPress | null>(null)
  const [padTarget, setPadTarget] = useState<{ x: number; y: number } | null>(null)
  const [mappingTarget, setMappingTarget] = useState<FingerPress>('middle')
  const padRef = useRef(padTarget)
  const quickRef = useRef(quick)
  const cursorRef = useRef(cursor)
  const baseRef = useRef(base)
  const homeRef = useRef(home)
  const controlRef = useRef(control)
  const emergencyRef = useRef(emergencyStop)
  const precisionRef = useRef(precision)
  const historyRef = useRef<ActionMemory[]>([])
  const futureRef = useRef<ActionMemory[]>([])
  const navRef = useRef<{ stack: ContextId[]; index: number }>({ stack: [base.context], index: 0 })
  padRef.current = padTarget
  quickRef.current = quick
  cursorRef.current = cursor
  baseRef.current = base
  homeRef.current = home
  controlRef.current = control
  emergencyRef.current = emergencyStop
  precisionRef.current = precision

  useEffect(() => {
    saveQuickSettings(quick)
  }, [quick])

  const updateQuick = useCallback((patch: Partial<QuickSettings>) => {
    setQuick((current) => ({ ...current, ...patch }))
  }, [])

  useEffect(() => {
    let frame = 0
    let previous = performance.now()
    const tick = (stamp: number) => {
      const dt = Math.min(0.05, (stamp - previous) / 1000)
      previous = stamp
      const live = baseRef.current
      const mode = asCursorMode(homeRef.current.devices.bridgeMode)
      const settings = {
        ...quickRef.current,
        movementOn: quickRef.current.movementOn && !emergencyRef.current,
        speed: effectiveSpeed(quickRef.current, mode, precisionRef.current, controlRef.current.precisionFactor),
      }
      const target = padRef.current ?? intentTarget(settings.source, {
        gazeX: live.vision.gazeX,
        gazeY: live.vision.gazeY,
        yaw: live.vision.yaw,
        pitch: live.vision.pitch,
        handX: live.vision.handX,
        handY: live.vision.handY,
        pointerX: live.pointer.x,
        pointerY: live.pointer.y,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        bciFocus: live.bci.focus,
        bciChannel: live.bci.latest[0] ?? 0,
      })
      const next = stepCursor(cursorRef.current, target, settings, dt)
      cursorRef.current = next
      setCursor(next)
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (!precision) return
    const timer = window.setTimeout(() => {
      setPrecision(false)
      if (homeRef.current.devices.bridgeMode === 'precision') homeRef.current.setBridgeMode('cursor')
      setActionBanner((current) => (current.startsWith('Precision Mode') ? 'Precision Mode ended' : current))
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [precision])

  const remember = useCallback(() => {
    historyRef.current = [
      ...historyRef.current,
      {
        query: baseRef.current.query,
        mode: asCursorMode(homeRef.current.devices.bridgeMode),
        zoom,
        movementOn: quickRef.current.movementOn,
        mediaPlaying,
        muted,
      },
    ].slice(-20)
    futureRef.current = []
  }, [mediaPlaying, muted, zoom])

  const applyMemory = useCallback((memory: ActionMemory) => {
    baseRef.current.setQuery(memory.query)
    homeRef.current.setBridgeMode(memory.mode)
    setZoom(memory.zoom)
    setQuick((current) => ({ ...current, movementOn: memory.movementOn }))
    setMediaPlaying(memory.mediaPlaying)
    setMuted(memory.muted)
  }, [])

  const pushAction = useCallback((press: FingerPress | 'system', action: string, detail: string) => {
    if (press !== 'system') setLastPress(press)
    setActionBanner(detail)
    setActionEvents((current) => [{ at: Date.now(), press, action, detail }, ...current].slice(0, 12))
    if (controlRef.current.soundFeedback && typeof AudioContext !== 'undefined') {
      const audio = new AudioContext()
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.frequency.value = 740
      gain.gain.value = 0.04
      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start()
      oscillator.stop(audio.currentTime + 0.05)
      window.setTimeout(() => void audio.close(), 120)
    }
    if (controlRef.current.hapticFeedback) navigator.vibrate?.(18)
  }, [])

  const setMode = useCallback((mode: CursorMode) => {
    const live = baseRef.current
    homeRef.current.setBridgeMode(mode)
    if (mode === 'hud' && !live.hudMode) live.toggleHud()
    if (mode !== 'hud' && live.hudMode) live.toggleHud()
    setPrecision(mode === 'precision')
  }, [])

  const executeAction = useCallback(
    (action: PressAction, press: FingerPress | 'system') => {
      const live = baseRef.current
      const label = actionLabel(action)
      if (emergencyRef.current && action !== 'emergency-stop') {
        pushAction(press, label, `Blocked by fail-closed emergency stop · ${label}`)
        return
      }
      if (action !== 'undo' && action !== 'redo') remember()
      switch (action) {
        case 'mode-switching': {
          const mode = nextCursorMode(asCursorMode(homeRef.current.devices.bridgeMode))
          setMode(mode)
          pushAction(press, label, `Mode ${mode}`)
          return
        }
        case 'precision-mode':
          setMode('precision')
          pushAction(press, label, 'Precision Mode · slow cursor for 4 seconds')
          return
        case 'pause-resume-movement': {
          const next = !quickRef.current.movementOn
          setQuick((current) => ({ ...current, movementOn: next }))
          pushAction(press, label, next ? 'Movement resumed' : 'Movement paused')
          return
        }
        case 'recenter-gaze-head':
          cursorRef.current = { x: 0.5, y: 0.5, velocity: 0 }
          setCursor(cursorRef.current)
          pushAction(press, label, 'Gaze and head recentered to 0.50, 0.50')
          return
        case 'left-click':
        case 'right-click':
        case 'double-click':
        case 'middle-click': {
          const mark = `${label} · ${cursorRef.current.x.toFixed(2)}, ${cursorRef.current.y.toFixed(2)}`
          setClickFlash(mark)
          pushAction(press, label, mark)
          return
        }
        case 'click-drag-lock':
          setDragLock((current) => {
            const next = !current
            pushAction(press, label, next ? 'Drag lock on' : 'Drag lock off')
            return next
          })
          return
        case 'dwell-click-toggle':
          setDwellClick((current) => {
            const next = !current
            if (next) setMode('dwell')
            const top = live.fusion.ranked[0]
            if (next && top) live.setSelectedId(top.intent.id)
            pushAction(press, label, next ? `Dwell click armed · ${top?.intent.title ?? 'waiting'}` : 'Dwell click off')
            return next
          })
          return
        case 'scroll-mode-toggle': {
          const next = homeRef.current.devices.bridgeMode === 'scroll' ? 'cursor' : 'scroll'
          setMode(next)
          pushAction(press, label, `Scroll mode ${next === 'scroll' ? 'on' : 'off'}`)
          return
        }
        case 'scroll-up':
          window.scrollBy({ top: -180 * controlRef.current.scrollSensitivity, behavior: 'smooth' })
          pushAction(press, label, 'Scrolled up')
          return
        case 'scroll-down':
          window.scrollBy({ top: 180 * controlRef.current.scrollSensitivity, behavior: 'smooth' })
          pushAction(press, label, 'Scrolled down')
          return
        case 'zoom-in':
          setZoom((current) => {
            const next = Math.min(1.6, Number((current + 0.1).toFixed(2)))
            pushAction(press, label, `Zoom ${next.toFixed(2)}x`)
            return next
          })
          return
        case 'zoom-out':
          setZoom((current) => {
            const next = Math.max(0.7, Number((current - 0.1).toFixed(2)))
            pushAction(press, label, `Zoom ${next.toFixed(2)}x`)
            return next
          })
          return
        case 'reset-zoom':
          setZoom(1)
          pushAction(press, label, 'Zoom reset to 1.00x')
          return
        case 'back': {
          const nav = navRef.current
          if (nav.index > 0) {
            nav.index -= 1
            const context = nav.stack[nav.index]
            if (context) live.setContext(context)
            pushAction(press, label, `Back to ${context ?? live.context}`)
          } else {
            pushAction(press, label, 'Already at the first workspace')
          }
          return
        }
        case 'forward': {
          const nav = navRef.current
          if (nav.index < nav.stack.length - 1) {
            nav.index += 1
            const context = nav.stack[nav.index]
            if (context) live.setContext(context)
            pushAction(press, label, `Forward to ${context ?? live.context}`)
          } else {
            pushAction(press, label, 'Already at the latest workspace')
          }
          return
        }
        case 'switch-app': {
          const index = CONTEXTS.findIndex((item) => item.id === live.context)
          const next = CONTEXTS[(index + 1) % CONTEXTS.length]
          if (next) {
            live.setContext(next.id)
            navRef.current.stack = [...navRef.current.stack.slice(0, navRef.current.index + 1), next.id]
            navRef.current.index += 1
            pushAction(press, label, `Switched app to ${next.label}`)
          }
          return
        }
        case 'mission-control':
          setMissionOpen(true)
          pushAction(press, label, 'Mission Control opened')
          return
        case 'show-desktop':
          setQuickOpen(false)
          setMissionOpen(false)
          live.setPitchOpen(false)
          homeRef.current.openModule('calibrate')
          window.scrollTo({ top: 0, behavior: 'smooth' })
          pushAction(press, label, 'Showing Telepathy home')
          return
        case 'close-tab':
          setQuickOpen(false)
          setMissionOpen(false)
          setScreenshot(null)
          live.setPitchOpen(false)
          pushAction(press, label, 'Closed the active overlay')
          return
        case 'open-command-palette':
          document.getElementById('command-bar')?.focus()
          document.getElementById('command-bar')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          pushAction(press, label, 'Command palette focused')
          return
        case 'toggle-predictive-hud':
          live.toggleHud()
          pushAction(press, label, live.hudMode ? 'Predictive HUD off' : 'Predictive HUD on')
          return
        case 'voice-ptt':
          if (live.voice.listening) live.stopVoice()
          else live.startVoice()
          pushAction(press, label, live.voice.listening ? 'Voice push-to-talk stopped' : 'Voice push-to-talk started')
          return
        case 'next-approve-intent': {
          if (live.gated) {
            live.approveGate()
            pushAction(press, label, `Approved ${live.gated.intent.title}`)
            return
          }
          const ranked = live.fusion.ranked
          const index = ranked.findIndex((item) => item.intent.id === live.selected?.intent.id)
          const next = ranked[(index + 1) % Math.max(1, ranked.length)]
          if (next) live.setSelectedId(next.intent.id)
          pushAction(press, label, `Selected ${next?.intent.title ?? 'no intent'}`)
          return
        }
        case 'emergency-stop':
          setEmergencyStop((current) => {
            const next = !current
            setQuick((settings) => ({ ...settings, movementOn: !next }))
            pushAction(press, label, next ? 'Fail-closed emergency stop · movement frozen' : 'Emergency stop released')
            return next
          })
          return
        case 'copy': {
          const text = live.selected?.intent.title || live.query || 'Telepathy'
          setClipboard(text)
          void navigator.clipboard?.writeText(text).catch(() => undefined)
          pushAction(press, label, `Copied “${text}”`)
          return
        }
        case 'paste': {
          const apply = (text: string) => {
            const next = text || clipboard || 'Pasted Telepathy clipboard'
            live.setQuery(next)
            pushAction(press, label, `Pasted “${next}”`)
          }
          if (navigator.clipboard?.readText) {
            void navigator.clipboard.readText().then(apply).catch(() => apply(clipboard))
          } else {
            apply(clipboard)
          }
          return
        }
        case 'undo': {
          const previous = historyRef.current.pop()
          if (!previous) {
            pushAction(press, label, 'Nothing to undo')
            return
          }
          futureRef.current.push({
            query: live.query,
            mode: asCursorMode(homeRef.current.devices.bridgeMode),
            zoom,
            movementOn: quickRef.current.movementOn,
            mediaPlaying,
            muted,
          })
          applyMemory(previous)
          pushAction(press, label, 'Undid the last action')
          return
        }
        case 'redo': {
          const next = futureRef.current.pop()
          if (!next) {
            pushAction(press, label, 'Nothing to redo')
            return
          }
          applyMemory(next)
          pushAction(press, label, 'Redid the last undone action')
          return
        }
        case 'play-pause-media':
          setMediaPlaying((current) => {
            const next = !current
            pushAction(press, label, next ? 'Media playing' : 'Media paused')
            return next
          })
          return
        case 'mute-unmute':
          setMuted((current) => {
            const next = !current
            pushAction(press, label, next ? 'Media muted' : 'Media unmuted')
            return next
          })
          return
        case 'capture-screenshot':
          setScreenshot({
            at: Date.now(),
            context: live.context,
            mode: homeRef.current.devices.bridgeMode,
            query: live.query || 'empty command',
            cursor: `${cursorRef.current.x.toFixed(2)}, ${cursorRef.current.y.toFixed(2)}`,
          })
          pushAction(press, label, 'Screenshot captured locally')
          return
        case 'none':
          pushAction(press, label, 'None · action disabled')
          return
        default: {
          const exhaustive: never = action
          return exhaustive
        }
      }
    },
    [applyMemory, clipboard, mediaPlaying, muted, pushAction, remember, setMode, zoom],
  )

  const firePress = useCallback(
    (press: FingerPress) => {
      executeAction(actionForPress(quickRef.current, press), press)
    },
    [executeAction],
  )

  const assignAction = useCallback(
    (press: FingerPress, action: PressAction) => {
      setMappingTarget(press)
      if (press === 'index') updateQuick({ indexPress: action })
      else if (press === 'middle') updateQuick({ middlePress: action })
      else updateQuick({ ringPress: action })
    },
    [updateQuick],
  )

  useEffect(() => {
    if (!quickOpen) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      if (event.key === 'Escape') setQuickOpen(false)
      if (event.key === '1' || event.key.toLowerCase() === 'i') firePress('index')
      if (event.key === '2' || event.key.toLowerCase() === 'm') firePress('middle')
      if (event.key === '3' || event.key.toLowerCase() === 'r') firePress('ring')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quickOpen, firePress])

  return {
    quickOpen,
    setQuickOpen,
    openQuickSettings: () => setQuickOpen(true),
    quick,
    updateQuick,
    cursor,
    dragLock,
    dwellClick,
    precision,
    emergencyStop,
    zoom,
    mediaPlaying,
    muted,
    clipboard,
    actionBanner,
    clickFlash,
    missionOpen,
    setMissionOpen,
    screenshot,
    setScreenshot,
    actionEvents,
    lastPress,
    firePress,
    mappingTarget,
    setMappingTarget,
    assignAction,
    executeAction,
    setEmergencyStop,
    cursorMode: asCursorMode(home.devices.bridgeMode),
    aimPad: (x: number, y: number) => setPadTarget({ x, y }),
    releasePad: () => setPadTarget(null),
  }
}

export type QuickSettingsController = ReturnType<typeof useQuickSettings>
