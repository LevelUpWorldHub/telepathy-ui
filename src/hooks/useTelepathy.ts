import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CONTEXTS } from '../engine/catalog'
import { createBciState, parseEegPacket, tickSimulatedBci, applyLivePacket } from '../engine/eeg'
import { fuseIntents } from '../engine/fusion'
import { KeyboardDynamics, PointerDynamics, simulateKeyboard, simulatePointer } from '../engine/keyboard'
import { sourceLabel } from '../engine/math'
import { createOrganism, measureOrganism } from '../engine/organism'
import { evaluatePolicy } from '../engine/policy'
import { simulateVision, simulateVoiceTranscript } from '../engine/simulation'
import { buildSnapshots, confirmSignal } from '../engine/snapshots'
import { createSpeechRecognizer, readTranscript, speechSupported } from '../engine/speech'
import { isTauriRuntime, registerHudShortcut, setHudWindow } from '../engine/tauriBridge'
import type {
  AuditEntry,
  BciState,
  CaptureMode,
  ChannelId,
  ContextId,
  RankedIntent,
  VisionSignals,
  VoiceState,
} from '../engine/types'
import { CHANNELS } from '../engine/types'
import { validateIntent } from '../engine/validator'
import { emptyVision, VisionTracker } from '../engine/vision'
import { loadCalibration, thresholdsFromProfile } from '../engine/calibration'
import { DEFAULT_CONTROL_SETTINGS, type ControlSettings } from '../engine/controlPanel'

const DEFAULT_ENDPOINT = 'ws://localhost:8765'

function allModes(mode: CaptureMode): Record<ChannelId, CaptureMode> {
  return {
    keyboard: mode,
    hands: mode,
    gaze: mode,
    face: mode,
    voice: mode,
    bci: mode,
  }
}

function allEnabled(value: boolean): Record<ChannelId, boolean> {
  return {
    keyboard: value,
    hands: value,
    gaze: value,
    face: value,
    voice: value,
    bci: value,
  }
}

export function useTelepathy(control: ControlSettings = DEFAULT_CONTROL_SETTINGS) {
  const [context, setContext] = useState<ContextId>('engineering')
  const [modes, setModes] = useState<Record<ChannelId, CaptureMode>>(allModes('simulated'))
  const [enabled, setEnabled] = useState<Record<ChannelId, boolean>>(allEnabled(true))
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraLive, setCameraLive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [pitchSafe, setPitchSafe] = useState(true)
  const [vision, setVision] = useState<VisionSignals>(emptyVision())
  const [bci, setBci] = useState<BciState>(() => createBciState(DEFAULT_ENDPOINT))
  const [voice, setVoice] = useState<VoiceState>({
    supported: false,
    listening: false,
    transcript: '',
    lastCommand: '',
    error: null,
  })
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT)
  const [pitchOpen, setPitchOpen] = useState(false)
  const [pitchStep, setPitchStep] = useState(0)
  const [hudMode, setHudMode] = useState(false)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [organism, setOrganism] = useState(createOrganism)
  const [now, setNow] = useState(() => Date.now())
  const [gated, setGated] = useState<RankedIntent | null>(null)
  const [feed, setFeed] = useState<string[]>([])

  const keyboardRef = useRef(new KeyboardDynamics())
  const pointerRef = useRef(new PointerDynamics())
  const visionRef = useRef(new VisionTracker())
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const speechRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null)
  const socketRef = useRef<WebSocket | null>(null)
  const lastAutoRef = useRef({ at: 0, id: '' })
  const modesRef = useRef(modes)
  const enabledRef = useRef(enabled)
  const contextRef = useRef(context)
  const queryRef = useRef(query)
  const voiceRef = useRef(voice)
  const bciRef = useRef(bci)
  const visionStateRef = useRef(vision)
  const controlRef = useRef(control)
  const voiceWantedRef = useRef(false)

  modesRef.current = modes
  enabledRef.current = enabled
  contextRef.current = context
  queryRef.current = query
  voiceRef.current = voice
  bciRef.current = bci
  visionStateRef.current = vision
  controlRef.current = control

  const keyboardLive = modes.keyboard === 'live' && enabled.keyboard
  const pointerLive = modes.hands === 'live' && enabled.hands
  const visionLive = cameraOn

  useEffect(() => {
    setVoice((current) => ({ ...current, supported: speechSupported() }))
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!keyboardLive) return
      keyboardRef.current.onKeyDown(
        event.key,
        { ctrl: event.ctrlKey, meta: event.metaKey, alt: event.altKey },
        Date.now(),
        event.repeat,
      )
    }
    const onMove = (event: MouseEvent) => {
      if (!pointerLive) return
      pointerRef.current.onMove(event.clientX, event.clientY, Date.now())
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousemove', onMove)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousemove', onMove)
    }
  }, [keyboardLive, pointerLive])

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    visionRef.current.reset()
    setCameraLive(false)
  }, [])

  useEffect(() => {
    if (!visionLive) {
      stopCamera()
      return
    }
    let cancelled = false
    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: control.cameraFacing,
            frameRate: control.cameraFps,
            width: 640,
            height: 480,
          },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setCameraError(null)
        setCameraLive(true)
      } catch (error) {
        setCameraError(error instanceof Error ? error.message : 'Camera permission denied')
        setCameraOn(false)
        setCameraLive(false)
        setModes((current) => ({
          ...current,
          hands: current.hands === 'live' ? 'simulated' : current.hands,
          gaze: current.gaze === 'live' ? 'simulated' : current.gaze,
          face: current.face === 'live' ? 'simulated' : current.face,
        }))
      }
    }
    void start()
    return () => {
      cancelled = true
      stopCamera()
    }
  }, [visionLive, stopCamera, control.cameraFacing, control.cameraFps])

  useEffect(() => {
    if (modes.bci !== 'live' || !enabled.bci) {
      socketRef.current?.close()
      socketRef.current = null
      return
    }
    let closed = false
    let retry: number | undefined
    const connect = () => {
      setBci((current) => ({ ...current, status: 'connecting', error: null, endpoint }))
      const socket = new WebSocket(endpoint)
      socketRef.current = socket
      socket.onopen = () => {
        if (!closed) setBci((current) => ({ ...current, connected: true, status: 'live', error: null }))
      }
      socket.onmessage = (event) => {
        try {
          const packet = parseEegPacket(JSON.parse(String(event.data)))
          if (packet) setBci((current) => applyLivePacket(current, packet))
        } catch {
          setBci((current) => ({ ...current, error: 'Malformed EEG packet', status: 'error' }))
        }
      }
      socket.onerror = () => {
        setBci((current) => ({ ...current, status: 'error', error: 'WebSocket error', connected: false }))
      }
      socket.onclose = () => {
        if (closed) return
        setBci((current) => ({ ...current, connected: false, status: 'disconnected' }))
        if (controlRef.current.pluginAutoReconnect) retry = window.setTimeout(connect, 1600)
      }
    }
    connect()
    return () => {
      closed = true
      if (retry) window.clearTimeout(retry)
      socketRef.current?.close()
    }
  }, [modes.bci, enabled.bci, endpoint, control.pluginAutoReconnect])

  const pushAudit = useCallback((entry: Omit<AuditEntry, 'id' | 'at'>) => {
    setAudit((current) => [{ ...entry, id: `${Date.now()}-${entry.intentId}`, at: Date.now() }, ...current].slice(0, 24))
  }, [])

  const executeIntent = useCallback(
    (ranked: RankedIntent, decision: AuditEntry['decision'], note: string) => {
      pushAudit({
        intentId: ranked.intent.id,
        title: ranked.intent.title,
        decision,
        confidence: ranked.confidence,
        note,
      })
      setFeed((current) => [`Executed ${ranked.intent.title} · ${note}`, ...current].slice(0, 16))
      if (ranked.intent.id === 'advance-pitch') setPitchStep((step) => Math.min(4, step + 1))
      if (ranked.intent.id === 'show-fusion') setPitchStep(1)
      if (ranked.intent.id === 'show-safety') setPitchStep(3)
      if (ranked.intent.id === 'show-deploy') setPitchStep(4)
    },
    [pushAudit],
  )

  useEffect(() => {
    let frame = 0
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 90
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const tick = () => {
      const stamp = Date.now()
      setNow(stamp)
      const currentModes = modesRef.current
      const currentEnabled = enabledRef.current
      const pointer = currentModes.hands === 'live' ? pointerRef.current.snapshot() : simulatePointer(stamp)
      let nextVision = visionStateRef.current

      if (
        cameraOn &&
        videoRef.current &&
        videoRef.current.readyState >= 2 &&
        ctx &&
        (currentModes.hands === 'live' || currentModes.gaze === 'live' || currentModes.face === 'live')
      ) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
        nextVision = visionRef.current.analyze(
          { width: canvas.width, height: canvas.height, data: image.data },
          stamp,
          pointer.velocity,
          controlRef.current.dwellMs,
        )
      } else if (currentModes.hands === 'simulated' || currentModes.gaze === 'simulated' || currentModes.face === 'simulated') {
        nextVision = simulateVision(stamp, controlRef.current.dwellMs)
        nextVision.pointerVelocity = pointer.velocity
      }
      setVision(nextVision)

      setBci((current) => {
        if (currentModes.bci === 'simulated' && currentEnabled.bci) return tickSimulatedBci(current, stamp)
        return current
      })

      if (currentModes.voice === 'simulated' && currentEnabled.voice && !voiceRef.current.listening) {
        const transcript = simulateVoiceTranscript(stamp)
        setVoice((current) => (current.transcript === transcript ? current : { ...current, transcript }))
      }

      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [cameraOn])

  const keyboard = modes.keyboard === 'live' ? keyboardRef.current.snapshot(now) : simulateKeyboard(now)
  const pointer = modes.hands === 'live' ? pointerRef.current.snapshot() : simulatePointer(now)

  const snapshots = useMemo(
    () =>
      buildSnapshots({
        now,
        context,
        modes,
        enabled,
        keyboard,
        pointer,
        vision,
        voice,
        bci,
      }),
    [now, context, modes, enabled, keyboard, pointer, vision, voice, bci],
  )

  const fusion = useMemo(
    () => fuseIntents(context, snapshots, now, query, control.channelWeights),
    [context, snapshots, now, query, control.channelWeights],
  )
  const selected = fusion.ranked.find((item) => item.intent.id === selectedId) ?? fusion.ranked[0]
  const validation = useMemo(
    () => validateIntent(selected, snapshots, fusion.equation, now),
    [selected, snapshots, fusion.equation, now],
  )
  const confirmed = confirmSignal(vision, bci, keyboard, voice, control.dwellMs)
  const thresholds = thresholdsFromProfile(loadCalibration())
  const policy = useMemo(
    () => evaluatePolicy(selected, validation, confirmed, thresholds, control.policyMatrix),
    [selected, validation, confirmed, thresholds, control.policyMatrix],
  )

  useEffect(() => {
    const t0 = performance.now()
    const t1 = performance.now()
    setOrganism((previous) =>
      measureOrganism(
        previous,
        {
          sensors: 1.2,
          fusion: Math.max(0.2, t1 - t0),
          validator: 0.4,
          gate: 0.3,
          execution: policy.decision === 'auto' ? 0.8 : 0.2,
          feedback: 0.3,
        },
        policy.decision,
        validation.ok,
      ),
    )
  }, [fusion.fusedAt, policy.decision, validation.ok])

  useEffect(() => {
    if (!selected) return
    if (policy.decision === 'gate' && selected.confidence >= 0.55) {
      setGated(selected)
    }
    if (policy.decision === 'auto' && Date.now() - lastAutoRef.current.at > 4200) {
      lastAutoRef.current = { at: Date.now(), id: selected.intent.id }
      executeIntent(selected, 'executed', 'Safe auto-execution after threshold + confirm')
    }
    if (policy.decision === 'abort') {
      setFeed((current) => [`Fail-closed abort · ${policy.reason}`, ...current].slice(0, 16))
    }
  }, [selected, policy.decision, policy.reason, executeIntent])

  useEffect(() => {
    const top = fusion.ranked[0]
    if (!top) return
    setFeed((current) => {
      const line = `${top.intent.title} · ${(top.confidence * 100).toFixed(0)}% · ${top.sources.join('+') || 'prior'}`
      if (current[0] === line) return current
      return [line, ...current].slice(0, 16)
    })
  }, [fusion])

  const toggleChannel = (id: ChannelId) => {
    setEnabled((current) => ({ ...current, [id]: !current[id] }))
  }

  const setChannelEnabled = (id: ChannelId, value: boolean) => {
    setEnabled((current) => (current[id] === value ? current : { ...current, [id]: value }))
  }

  const setChannelMode = (id: ChannelId, mode: CaptureMode) => {
    setModes((current) => ({ ...current, [id]: mode }))
    if (mode === 'live') setPitchSafe(false)
    if ((id === 'hands' || id === 'gaze' || id === 'face') && mode === 'live') setCameraOn(true)
    if (id === 'voice' && mode === 'live') startVoice()
  }

  const toggleCamera = () => {
    if (cameraOn) {
      setCameraOn(false)
      setPitchSafe(false)
      setModes((current) => ({
        ...current,
        hands: 'simulated',
        gaze: 'simulated',
        face: 'simulated',
      }))
      return
    }
    setCameraOn(true)
    setPitchSafe(false)
    setModes((current) => ({
      ...current,
      hands: 'live',
      gaze: 'live',
      face: 'live',
    }))
  }

  const startVoice = () => {
    if (!speechSupported()) {
      setVoice((current) => ({ ...current, error: 'Web Speech API is not available in this browser.', supported: false }))
      return
    }
    const live = controlRef.current
    const recognition = createSpeechRecognizer(live.voiceLang, live.voiceMode === 'continuous')
    if (!recognition) return
    speechRef.current?.stop()
    speechRef.current = recognition
    voiceWantedRef.current = true
    recognition.onresult = (event) => {
      const { text, finalText } = readTranscript(event)
      setVoice((current) => ({
        ...current,
        transcript: text || current.transcript,
        lastCommand: finalText || current.lastCommand,
        listening: true,
        error: null,
      }))
      if (finalText) setQuery(finalText)
    }
    recognition.onerror = (event) => {
      setVoice((current) => ({ ...current, error: event.error, listening: false }))
    }
    recognition.onend = () => {
      if (voiceWantedRef.current && controlRef.current.voiceMode === 'continuous') {
        try {
          recognition.start()
          setVoice((current) => ({ ...current, listening: true }))
          return
        } catch {
          voiceWantedRef.current = false
        }
      }
      setVoice((current) => ({ ...current, listening: false }))
    }
    recognition.start()
    setVoice((current) => ({ ...current, listening: true, error: null }))
    setModes((current) => ({ ...current, voice: 'live' }))
  }

  const stopVoice = () => {
    voiceWantedRef.current = false
    speechRef.current?.stop()
    setVoice((current) => ({ ...current, listening: false }))
  }

  const activatePitchSafe = () => {
    setModes(allModes('simulated'))
    setEnabled(allEnabled(true))
    setCameraOn(false)
    setCameraLive(false)
    setCameraError(null)
    setPitchSafe(true)
    setBci((current) => ({ ...tickSimulatedBci(current, Date.now()), mode: 'focus', status: 'simulated' }))
    setVoice((current) => ({ ...current, listening: false, transcript: 'show live sensor fusion', error: null }))
    setContext('pitch')
    setFeed((current) => ['Pitch Safe Mode · all six channels Simulated', ...current].slice(0, 16))
  }

  const toggleHud = useCallback(() => {
    setHudMode((current) => {
      const next = !current
      void setHudWindow(next)
      return next
    })
  }, [])

  useEffect(() => {
    let dispose = () => undefined
    void registerHudShortcut(toggleHud).then((fn) => {
      dispose = fn
    })
    return () => dispose()
  }, [toggleHud])

  const approveGate = () => {
    if (!gated) return
    executeIntent(gated, 'approved', 'Human-in-the-loop Approve')
    setGated(null)
  }

  const abortGate = () => {
    if (!gated) return
    pushAudit({
      intentId: gated.intent.id,
      title: gated.intent.title,
      decision: 'aborted',
      confidence: gated.confidence,
      note: 'Human-in-the-loop Abort',
    })
    setGated(null)
  }

  return {
    context,
    setContext,
    contexts: CONTEXTS,
    modes,
    enabled,
    toggleChannel,
    setChannelEnabled,
    setChannelMode,
    query,
    setQuery,
    selected,
    setSelectedId,
    cameraOn,
    cameraLive,
    toggleCamera,
    cameraError,
    cameraMirror: control.cameraMirror,
    pitchSafe,
    vision,
    bci,
    setBci,
    voice,
    startVoice,
    stopVoice,
    endpoint,
    setEndpoint,
    pitchOpen,
    setPitchOpen,
    pitchStep,
    setPitchStep,
    hudMode,
    toggleHud,
    audit,
    organism,
    snapshots,
    fusion,
    validation,
    policy,
    gated,
    setGated,
    approveGate,
    abortGate,
    activatePitchSafe,
    videoRef,
    feed,
    keyboard,
    pointer,
    now,
    isTauri: isTauriRuntime(),
    sourceLabel,
    channels: CHANNELS,
  }
}

export type TelepathyController = ReturnType<typeof useTelepathy>
