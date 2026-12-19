import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildCalibrationProfile,
  demoCalibrationProfile,
  loadCalibration,
  saveCalibration,
  thresholdsFromProfile,
  calmConfidence,
} from '../engine/calibration'
import { applyOllamaOrder, DEFAULT_OLLAMA_ENDPOINT, pingOllama, rankWithOllama } from '../engine/ollama'
import { inferContextFromOs, simulateOsContext } from '../engine/osContext'
import { createAdapterStates, parseSignalV1, simulateAdapterEvent } from '../engine/pluginBus'
import { evaluatePolicy } from '../engine/policy'
import { DEFAULT_CONTROL_SETTINGS, type ControlSettings } from '../engine/controlPanel'
import { averageTimeSaved, emptyBenchmark, recordBenchmark, replayEventAt } from '../engine/replay'
import { readOsContext } from '../engine/tauriBridge'
import type {
  CalibrationProfile,
  ContextId,
  FusionResult,
  OllamaState,
  OsContextSnapshot,
  PluginAdapterState,
  RankedIntent,
} from '../engine/types'
import { validateIntent } from '../engine/validator'
import type { TelepathyController } from './useTelepathy'

const SETTINGS_KEY = 'telepathy.pass2.settings.v1'

interface Pass2Settings {
  ollamaEndpoint: string
  ollamaModel: string
  autoContext: boolean
  pluginEndpoint: string
}

function loadSettings(): Pass2Settings {
  const fallback: Pass2Settings = {
    ollamaEndpoint: DEFAULT_OLLAMA_ENDPOINT,
    ollamaModel: 'llama3.2',
    autoContext: false,
    pluginEndpoint: 'ws://localhost:8766',
  }
  if (typeof localStorage === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<Pass2Settings>) } : fallback
  } catch {
    return fallback
  }
}

export function usePass2(
  base: TelepathyController,
  overrides: { autoThreshold?: number | null; holdThreshold?: number | null } = {},
  control: ControlSettings = DEFAULT_CONTROL_SETTINGS,
  pluginLive = false,
) {
  const settings = useMemo(() => loadSettings(), [])
  const [calibration, setCalibration] = useState<CalibrationProfile | null>(() => loadCalibration())
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardMode, setWizardMode] = useState<'full' | 'demo'>('full')
  const [wizardStep, setWizardStep] = useState(0)
  const [wizardProgress, setWizardProgress] = useState(0)
  const [osContext, setOsContext] = useState<OsContextSnapshot>(() => simulateOsContext(Date.now()))
  const [autoContext, setAutoContext] = useState(settings.autoContext)
  const [ollama, setOllama] = useState<OllamaState>({
    endpoint: settings.ollamaEndpoint,
    model: settings.ollamaModel,
    models: [],
    reachable: false,
    latencyMs: null,
    lastError: null,
    usingFallback: true,
  })
  const [ollamaOrder, setOllamaOrder] = useState<string[]>([])
  const [adapters, setAdapters] = useState<PluginAdapterState[]>(() => createAdapterStates())
  const [pluginEndpoint, setPluginEndpoint] = useState(settings.pluginEndpoint)
  const [replayOn, setReplayOn] = useState(false)
  const [replayStarted, setReplayStarted] = useState(0)
  const [benchmark, setBenchmark] = useState(emptyBenchmark)
  const [bciDevice, setBciDevice] = useState<'openbci' | 'muse' | 'lsl'>('openbci')
  const [clinicalOpen, setClinicalOpen] = useState(false)
  const [stableTopId, setStableTopId] = useState<string | null>(null)
  const pendingTop = useRef<{ id: string; since: number } | null>(null)
  const lastBenchAt = useRef(0)
  const keyboardRef = useRef(base.keyboard)
  const visionRef = useRef(base.vision)
  keyboardRef.current = base.keyboard
  visionRef.current = base.vision

  const calibrated = thresholdsFromProfile(calibration)
  const thresholds = {
    ...calibrated,
    auto: overrides.autoThreshold ?? control.autoThreshold ?? calibrated.auto,
    hold: overrides.holdThreshold ?? control.holdThreshold ?? calibrated.hold,
  }
  const controlRef = useRef(control)
  controlRef.current = control

  useEffect(() => {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        ollamaEndpoint: ollama.endpoint,
        ollamaModel: ollama.model,
        autoContext,
        pluginEndpoint,
      }),
    )
  }, [ollama.endpoint, ollama.model, autoContext, pluginEndpoint])

  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      const native = base.isTauri ? await readOsContext() : simulateOsContext(Date.now())
      if (cancelled) return
      setOsContext(native)
      if (autoContext && base.context !== 'pitch') {
        const inferred = inferContextFromOs(native)
        if (inferred && inferred !== base.context) base.setContext(inferred)
      }
    }
    void poll()
    const timer = window.setInterval(() => {
      void poll()
    }, 2500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [autoContext, base.isTauri, base.context, base.setContext])

  const ping = useCallback(async () => {
    const result = await pingOllama(ollama.endpoint, controlRef.current.ollamaTimeoutMs)
    setOllama((current) => ({
      ...current,
      reachable: result.ok,
      latencyMs: result.latencyMs,
      models: result.models,
      model: result.models.includes(current.model) ? current.model : result.models[0] ?? current.model,
      lastError: result.error,
      usingFallback: !result.ok && controlRef.current.ollamaFallback,
    }))
    return result.ok
  }, [ollama.endpoint])

  useEffect(() => {
    if (!ollama.reachable) {
      setOllamaOrder([])
      setOllama((current) => ({ ...current, usingFallback: control.ollamaFallback }))
      return
    }
    let cancelled = false
    const run = async () => {
      const result = await rankWithOllama({
        endpoint: ollama.endpoint,
        model: ollama.model,
        context: base.context,
        query: base.query,
        intents: base.fusion.ranked,
        timeoutMs: control.ollamaTimeoutMs,
      })
      if (cancelled) return
      if (result.ok) {
        setOllamaOrder(result.rankedIds)
        setOllama((current) => ({ ...current, usingFallback: false, latencyMs: result.latencyMs, lastError: null }))
      } else {
        setOllamaOrder([])
        setOllama((current) => ({
          ...current,
          usingFallback: control.ollamaFallback,
          lastError: control.ollamaFallback ? result.error : `${result.error ?? 'Ollama failed'} · local fallback disabled`,
        }))
      }
    }
    const timer = window.setTimeout(() => {
      void run()
    }, 450)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [ollama.reachable, ollama.endpoint, ollama.model, base.context, base.query, control.ollamaTimeoutMs, control.ollamaFallback])

  const fusion: FusionResult = useMemo(() => {
    const ranked = applyOllamaOrder(base.fusion.ranked, ollamaOrder).map((item) => ({
      ...item,
      confidence: calmConfidence(
        item.confidence,
        control.autoAdaptCalibration && calibration ? calibration.noiseFloor : control.noiseFloor,
      ),
    }))
    ranked.sort((a, b) => b.confidence - a.confidence)
    return { ...base.fusion, ranked }
  }, [base.fusion, ollamaOrder, calibration, control.autoAdaptCalibration, control.noiseFloor])

  useEffect(() => {
    const top = fusion.ranked[0]
    if (!top) return
    const now = Date.now()
    if (!pendingTop.current || pendingTop.current.id !== top.intent.id) {
      pendingTop.current = { id: top.intent.id, since: now }
    }
    if (now - pendingTop.current.since >= thresholds.debounceMs) {
      setStableTopId(top.intent.id)
    }
  }, [fusion, thresholds.debounceMs])

  const selected: RankedIntent | undefined =
    fusion.ranked.find((item) => item.intent.id === base.selected?.intent.id) ??
    fusion.ranked.find((item) => item.intent.id === stableTopId) ??
    fusion.ranked[0]

  const validation = useMemo(
    () => validateIntent(selected, base.snapshots, fusion.equation, base.now),
    [selected, base.snapshots, fusion.equation, base.now],
  )
  const policy = useMemo(
    () =>
      evaluatePolicy(
        selected,
        validation,
        base.policy.decision === 'auto' ||
          Boolean(base.voice.lastCommand) ||
          base.vision.zone === 'dwell' ||
          base.vision.dwellMs >= control.dwellMs,
        thresholds,
        control.policyMatrix,
      ),
    [selected, validation, base.policy.decision, base.voice.lastCommand, base.vision.zone, base.vision.dwellMs, thresholds, control.dwellMs, control.policyMatrix],
  )

  useEffect(() => {
    const timer = window.setInterval(() => {
      const stamp = Date.now()
      setAdapters((current) =>
        current.map((adapter) => {
          if (controlRef.current.adapterEnabled[adapter.id] === false) {
            return { ...adapter, status: 'offline', lastEvent: null }
          }
          if (adapter.status === 'offline') {
            return { ...adapter, lastEvent: simulateAdapterEvent(adapter.id, stamp), status: 'simulated' }
          }
          return {
            ...adapter,
            lastEvent: simulateAdapterEvent(adapter.id, stamp),
            status: adapter.status === 'connected' ? 'connected' : 'simulated',
          }
        }),
      )
    }, 700)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!pluginLive) return
    let closed = false
    let retry: number | undefined
    let socket: WebSocket | null = null
    const connect = () => {
      try {
        socket = new WebSocket(pluginEndpoint)
      } catch {
        if (controlRef.current.pluginAutoReconnect && !closed) retry = window.setTimeout(connect, 8000)
        return
      }
      socket.onmessage = (event) => {
        try {
          const parsed = parseSignalV1(JSON.parse(String(event.data)))
          if (!parsed || controlRef.current.adapterEnabled[parsed.adapter] === false) return
          setAdapters((current) =>
            current.map((adapter) =>
              adapter.id === parsed.adapter ? { ...adapter, status: parsed.simulated ? 'simulated' : 'connected', lastEvent: parsed } : adapter,
            ),
          )
        } catch {
          // Ignore malformed plugin packets and keep the last good adapter event.
        }
      }
      socket.onclose = () => {
        if (closed) return
        if (controlRef.current.pluginAutoReconnect) retry = window.setTimeout(connect, 8000)
      }
    }
    connect()
    return () => {
      closed = true
      if (retry) window.clearTimeout(retry)
      socket?.close()
    }
  }, [pluginEndpoint, control.pluginAutoReconnect, pluginLive])

  useEffect(() => {
    if (base.audit[0] && base.audit[0].at !== lastBenchAt.current && (base.audit[0].decision === 'executed' || base.audit[0].decision === 'approved')) {
      lastBenchAt.current = base.audit[0].at
      setBenchmark((current) => recordBenchmark(current, 2600 + (base.audit[0]?.confidence ?? 0) * 400))
    }
  }, [base.audit])

  const startWizard = (mode: 'full' | 'demo') => {
    setWizardMode(mode)
    setWizardOpen(true)
    setWizardStep(0)
    setWizardProgress(0)
  }

  useEffect(() => {
    if (!wizardOpen) return
    const duration = wizardMode === 'demo' ? 5000 : 30000
    const started = Date.now()
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - started
      setWizardProgress(Math.min(1, elapsed / duration))
      setWizardStep(Math.min(3, Math.floor((elapsed / duration) * 4)))
      if (elapsed >= duration) {
        window.clearInterval(timer)
        const profile =
          wizardMode === 'demo'
            ? demoCalibrationProfile()
            : buildCalibrationProfile({
                durationMs: duration,
                typingWpm: Math.max(18, keyboardRef.current.wpm),
                interKeyMs: Math.max(70, keyboardRef.current.pauseMs > 2000 ? 160 : 1000 / Math.max(1, keyboardRef.current.burst)),
                blinkRate: visionRef.current.blinkRate || 0.2,
                dwellMs: Math.max(500, visionRef.current.dwellMs || 800),
                headYaw: visionRef.current.yaw,
                headPitch: visionRef.current.pitch,
                headRoll: visionRef.current.roll,
                noiseFloor: Math.min(1, visionRef.current.motion * 0.6 + (1 - visionRef.current.focusStability) * 0.4),
              })
        saveCalibration(profile)
        setCalibration(profile)
        setWizardOpen(false)
      }
    }, 120)
    return () => window.clearInterval(timer)
  }, [wizardOpen, wizardMode])

  const replayEvent = replayOn ? replayEventAt(Date.now() - replayStarted) : null

  return {
    calibration,
    wizardOpen,
    wizardMode,
    wizardStep,
    wizardProgress,
    startWizard,
    closeWizard: () => setWizardOpen(false),
    thresholds,
    osContext,
    autoContext,
    setAutoContext,
    ollama,
    setOllamaEndpoint: (endpoint: string) => setOllama((current) => ({ ...current, endpoint })),
    setOllamaModel: (model: string) => setOllama((current) => ({ ...current, model })),
    pingOllama: ping,
    adapters,
    pluginEndpoint,
    setPluginEndpoint,
    replayOn,
    setReplayOn: (value: boolean) => {
      setReplayOn(value)
      if (value) setReplayStarted(Date.now())
    },
    replayEvent,
    benchmark,
    timeSavedMs: averageTimeSaved(benchmark),
    bciDevice,
    setBciDevice,
    clinicalOpen,
    setClinicalOpen,
    fusion,
    selected,
    validation,
    policy,
    setContextSafe: (context: ContextId) => base.setContext(context),
  }
}

export type Pass2Controller = ReturnType<typeof usePass2>
export type AppController = TelepathyController & Pass2Controller
