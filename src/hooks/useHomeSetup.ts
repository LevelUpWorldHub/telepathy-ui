import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  APP_VERSION,
  DEFAULT_HOME_SETTINGS,
  DEVICE_STATE_KEY,
  HOME_MODULES,
  HOME_SETTINGS_KEY,
  LEARN_PROGRESS_KEY,
  RECORDINGS_KEY,
  adapterCompatibility,
  appendTrace,
  browserBatteryReading,
  canRecord,
  checkForUpdates,
  defaultDeviceState,
  emptyLearnProgress,
  learnCompletion,
  loadJson,
  loadRecordings,
  markLearnTarget,
  replayTraceEvent,
  saveJson,
  simulatedDeviceBatteries,
  tracesToCsv,
  tracesToJson,
  wrapModuleIndex,
  type BatteryReading,
  type BridgeMode,
  type DeviceState,
  type HomeModuleId,
  type HomeSettings,
  type LearnDrillId,
  type LearnProgress,
  type SessionTrace,
  type TargetOs,
  type TraceEvent,
  type UpdateChannel,
  type UpdateCheck,
} from '../engine/homeSetup'
import { setWindowChrome } from '../engine/tauriBridge'
import type { PluginAdapterId } from '../engine/types'
import type { QuickSettingsController } from './useQuickSettings'
import type { Pass2Controller } from './usePass2'
import type { TelepathyController } from './useTelepathy'
import type { ControlPanelController } from './useControlPanel'
import { DEFAULT_CONTROL_SETTINGS, type ControlSettings } from '../engine/controlPanel'

interface BatteryManagerLike {
  level: number
  charging: boolean
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

function downloadText(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function useHomeSetup(base: TelepathyController, control: ControlSettings = DEFAULT_CONTROL_SETTINGS) {
  const [activeModule, setActiveModule] = useState<HomeModuleId>('calibrate')
  const [settings, setSettings] = useState<HomeSettings>(() => loadJson(HOME_SETTINGS_KEY, DEFAULT_HOME_SETTINGS))
  const [learn, setLearn] = useState<LearnProgress>(() => loadJson(LEARN_PROGRESS_KEY, emptyLearnProgress()))
  const [learnFeedback, setLearnFeedback] = useState('Select a drill target to begin.')
  const [devices, setDevices] = useState<DeviceState>(() =>
    loadJson(DEVICE_STATE_KEY, defaultDeviceState(typeof navigator === 'undefined' ? 'browser' : navigator.platform.toLowerCase())),
  )
  const [recordings, setRecordings] = useState<SessionTrace[]>(() => loadRecordings())
  const [recording, setRecording] = useState(false)
  const [activeTrace, setActiveTrace] = useState<SessionTrace | null>(null)
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null)
  const [traceReplayOn, setTraceReplayOn] = useState(false)
  const [traceReplayStarted, setTraceReplayStarted] = useState(0)
  const [hostBattery, setHostBattery] = useState<BatteryReading>({
    id: 'host',
    label: 'This computer',
    level: 0,
    charging: false,
    source: 'unavailable',
    simulated: false,
  })
  const [updateCheck, setUpdateCheck] = useState<UpdateCheck | null>(null)
  const [checkingUpdates, setCheckingUpdates] = useState(false)
  const appliedDefaults = useRef(false)
  const baseRef = useRef(base)
  baseRef.current = base

  useEffect(() => {
    saveJson(HOME_SETTINGS_KEY, settings)
  }, [settings])

  useEffect(() => {
    saveJson(LEARN_PROGRESS_KEY, learn)
  }, [learn])

  useEffect(() => {
    saveJson(DEVICE_STATE_KEY, devices)
  }, [devices])

  useEffect(() => {
    saveJson(RECORDINGS_KEY, recordings)
  }, [recordings])

  useEffect(() => {
    if (appliedDefaults.current) return
    appliedDefaults.current = true
    if (settings.cameraDefaultLive) base.toggleCamera()
    if (settings.micDefaultLive) base.startVoice()
    if (settings.bciDefaultLive) base.setChannelMode('bci', 'live')
  }, [base, settings.bciDefaultLive, settings.cameraDefaultLive, settings.micDefaultLive])

  useEffect(() => {
    void setWindowChrome({
      alwaysOnTop: control.alwaysOnTop || settings.alwaysOnTop || base.hudMode,
      frameless: control.framelessHud || base.hudMode,
    })
  }, [control.alwaysOnTop, control.framelessHud, settings.alwaysOnTop, base.hudMode])

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> }
    if (!nav.getBattery) return
    let battery: BatteryManagerLike | null = null
    const sync = () => {
      if (!battery) return
      setHostBattery(browserBatteryReading(battery.level, battery.charging))
    }
    void nav.getBattery().then((manager) => {
      battery = manager
      sync()
      manager.addEventListener('levelchange', sync)
      manager.addEventListener('chargingchange', sync)
    })
    return () => {
      battery?.removeEventListener('levelchange', sync)
      battery?.removeEventListener('chargingchange', sync)
    }
  }, [])

  useEffect(() => {
    if (!recording || !activeTrace) return
    const timer = window.setInterval(() => {
      const current = baseRef.current
      const event: TraceEvent = {
        at: Date.now(),
        channel: 'fusion',
        label: `${current.context} · ${current.vision.zone} · ${current.keyboard.wpm.toFixed(0)} WPM`,
        payload: {
          wpm: Number(current.keyboard.wpm.toFixed(1)),
          zone: current.vision.zone,
          gesture: current.vision.gesture,
          focus: Number(current.bci.focus.toFixed(2)),
          voice: current.voice.transcript || '',
        },
      }
      setActiveTrace((session) => (session ? appendTrace(session, event) : session))
    }, 500)
    return () => window.clearInterval(timer)
  }, [recording, activeTrace])

  const updateSettings = useCallback((patch: Partial<HomeSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      if (patch.localOnly === false) next.dataOptIn = false
      return next
    })
  }, [])

  const openModule = useCallback((id: HomeModuleId) => {
    setActiveModule(id)
    window.requestAnimationFrame(() => {
      document.getElementById(`home-card-${id}`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
      document.getElementById('home-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }, [])

  const stepModule = useCallback(
    (delta: number) => {
      const index = HOME_MODULES.findIndex((item) => item.id === activeModule)
      const next = HOME_MODULES[wrapModuleIndex(index, delta)]
      if (next) openModule(next.id)
    },
    [activeModule, openModule],
  )

  const completeLearn = useCallback((drill: LearnDrillId, targetId: string, feedback: string) => {
    setLearn((current) => markLearnTarget(current, drill, targetId))
    setLearnFeedback(feedback)
  }, [])

  const startRecording = useCallback(() => {
    if (!canRecord(settings)) return
    const session: SessionTrace = { id: `trace-${Date.now()}`, startedAt: Date.now(), endedAt: null, events: [] }
    setActiveTrace(session)
    setRecording(true)
  }, [settings])

  const stopRecording = useCallback(() => {
    setRecording(false)
    setActiveTrace((session) => {
      if (!session) return null
      const closed = { ...session, endedAt: Date.now() }
      setRecordings((current) => [closed, ...current].slice(0, control.retentionLimit))
      setSelectedTraceId(closed.id)
      return null
    })
  }, [control.retentionLimit])

  useEffect(() => {
    if (recording && !canRecord(settings)) stopRecording()
  }, [recording, settings, stopRecording])

  const exportRecordings = useCallback(
    (format: 'json' | 'csv') => {
      const sessions = activeTrace ? [activeTrace, ...recordings] : recordings
      if (format === 'json') downloadText('telepathy-traces.json', tracesToJson(sessions), 'application/json')
      else downloadText('telepathy-traces.csv', tracesToCsv(sessions), 'text/csv')
    },
    [activeTrace, recordings],
  )

  const runUpdateCheck = useCallback(async () => {
    setCheckingUpdates(true)
    await new Promise((resolve) => window.setTimeout(resolve, 350))
    setUpdateCheck(checkForUpdates(settings.updateChannel))
    setCheckingUpdates(false)
  }, [settings.updateChannel])

  const selectedTrace = recordings.find((item) => item.id === selectedTraceId) ?? recordings[0] ?? null
  const traceReplayEvent =
    traceReplayOn && selectedTrace ? replayTraceEvent(selectedTrace, Date.now() - traceReplayStarted) : null

  const batteries = useMemo(() => {
    const wearables = simulatedDeviceBatteries(base.now, devices.adapters)
    return [hostBattery, ...wearables]
  }, [base.now, devices.adapters, hostBattery])

  return {
    activeModule,
    openModule,
    stepModule,
    settings,
    updateSettings,
    learn,
    learnFeedback,
    learnProgress: learnCompletion(learn),
    completeLearn,
    setLearnFeedback,
    devices,
    setTargetOs: (targetOs: TargetOs) => setDevices((current) => ({ ...current, targetOs })),
    setBridgeMode: (bridgeMode: BridgeMode) => setDevices((current) => ({ ...current, bridgeMode })),
    setAdapterLink: (id: PluginAdapterId, status: DeviceState['adapters'][PluginAdapterId]) =>
      setDevices((current) => ({ ...current, adapters: { ...current.adapters, [id]: status } })),
    recordings,
    recording,
    activeTrace,
    startRecording,
    stopRecording,
    exportRecordings,
    clearRecordings: () => {
      setRecordings([])
      setSelectedTraceId(null)
      setTraceReplayOn(false)
    },
    selectedTraceId: selectedTrace?.id ?? null,
    setSelectedTraceId,
    selectedTrace,
    traceReplayOn,
    setTraceReplayOn: (value: boolean) => {
      setTraceReplayOn(value)
      if (value) setTraceReplayStarted(Date.now())
    },
    traceReplayEvent,
    batteries,
    updateCheck,
    checkingUpdates,
    runUpdateCheck,
    adapterCompatibility: adapterCompatibility(),
    appVersion: APP_VERSION,
    setUpdateChannel: (updateChannel: UpdateChannel) => updateSettings({ updateChannel }),
  }
}

export type HomeSetupController = ReturnType<typeof useHomeSetup>
export type AppController = Omit<TelepathyController & Pass2Controller & HomeSetupController & QuickSettingsController, 'settings' | 'updateSettings'> &
  ControlPanelController & {
    settings: HomeSetupController['settings'] & ControlPanelController['settings']
    updateHomeSettings: HomeSetupController['updateSettings']
  }
