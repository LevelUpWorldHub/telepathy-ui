import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CONTROL_SECTIONS,
  DEFAULT_CONTROL_SETTINGS,
  filterSettings,
  isEscapeChord,
  matchesChord,
  parseControlImport,
  profileSettings,
  snapshotForProfile,
  type ControlSettings,
  type PolicyClass,
  type PolicyMode,
} from '../engine/controlPanel'
import { CHANNELS, CHANNEL_LABELS, type ChannelId, type PluginAdapterId } from '../engine/types'
import type { PressAction } from '../engine/quickSettings'
import type { HomeSetupController } from './useHomeSetup'
import type { Pass2Controller } from './usePass2'
import type { QuickSettingsController } from './useQuickSettings'
import type { TelepathyController } from './useTelepathy'
import type { ControlSettingsStore } from './useControlSettings'

export interface PermissionDiagnostic {
  id: 'camera' | 'microphone' | 'battery' | 'websocket'
  label: string
  state: string
  detail: string
}

function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

async function probePermission(name: 'camera' | 'microphone'): Promise<string> {
  try {
    const status = await navigator.permissions?.query({ name: name as PermissionName })
    return status?.state ?? 'unknown'
  } catch {
    return 'unavailable'
  }
}

async function probeSocket(endpoint: string): Promise<string> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: string) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    try {
      const socket = new WebSocket(endpoint)
      const timer = window.setTimeout(() => {
        socket.close()
        finish('timeout')
      }, 900)
      socket.onopen = () => {
        window.clearTimeout(timer)
        socket.close()
        finish('open')
      }
      socket.onerror = () => {
        window.clearTimeout(timer)
        finish('error')
      }
    } catch {
      finish('invalid')
    }
  })
}

export function useControlPanel(
  store: ControlSettingsStore,
  base: TelepathyController,
  home: HomeSetupController,
  quick: QuickSettingsController,
  pass2: Pass2Controller,
) {
  const { settings, updateSettings, replaceSettings, resetSettings } = store
  const [auditFilter, setAuditFilter] = useState('')
  const [resetArmed, setResetArmed] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [profileName, setProfileName] = useState('')
  const [fps, setFps] = useState(0)
  const [diagnostics, setDiagnostics] = useState<PermissionDiagnostic[]>([])
  const [ollamaTest, setOllamaTest] = useState<string | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)
  const lastEscape = useRef(0)
  const lastBlink = useRef(false)
  const lastDwell = useRef(false)
  const lastPitch = useRef(0)
  const lastNodAt = useRef(0)
  const lastBlinkAt = useRef(0)
  const frames = useRef({ count: 0, started: performance.now() })
  const baseRef = useRef(base)
  const homeRef = useRef(home)
  const quickRef = useRef(quick)
  const pass2Ref = useRef(pass2)
  const settingsRef = useRef(settings)
  baseRef.current = base
  homeRef.current = home
  quickRef.current = quick
  pass2Ref.current = pass2
  settingsRef.current = settings

  useEffect(() => {
    const live = baseRef.current
    CHANNELS.forEach((id) => live.setChannelEnabled(id, settings.channelEnabled[id]))
    quickRef.current.updateQuick({
      movementOn: settings.movementOn,
      speed: settings.cursorSpeed,
      acceleration: settings.acceleration,
      smoothing: settings.smoothing,
      deadzone: settings.deadzone,
      indexPress: settings.mappings.index,
      middlePress: settings.mappings.middle,
      ringPress: settings.mappings.ring,
    })
    homeRef.current.updateSettings({
      hudOpacity: settings.hudOpacity,
      alwaysOnTop: settings.alwaysOnTop,
      localOnly: settings.localOnly,
      dataOptIn: settings.localOnly ? settings.dataOptIn : false,
      updateChannel: settings.updateChannel,
      autoThreshold: settings.autoThreshold,
      holdThreshold: settings.holdThreshold,
    })
    if (homeRef.current.devices.targetOs !== settings.targetOs) homeRef.current.setTargetOs(settings.targetOs)
    pass2Ref.current.setOllamaEndpoint(settings.ollamaEndpoint)
    pass2Ref.current.setOllamaModel(settings.ollamaModel)
    pass2Ref.current.setPluginEndpoint(settings.pluginEndpoint)
    ;(Object.keys(settings.adapterEnabled) as PluginAdapterId[]).forEach((id) => {
      if (!(id in homeRef.current.devices.adapters)) return
      const enabled = settings.adapterEnabled[id] !== false
      const current = homeRef.current.devices.adapters[id]
      if (!enabled && current !== 'offline') homeRef.current.setAdapterLink(id, 'offline')
      if (enabled && current === 'offline') homeRef.current.setAdapterLink(id, 'simulated')
    })
  }, [settings])

  useEffect(() => {
    let frame = 0
    const tick = (stamp: number) => {
      frames.current.count += 1
      if (stamp - frames.current.started >= 1000) {
        setFps(frames.current.count)
        frames.current = { count: 0, started: stamp }
      }
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const applyProfile = useCallback(
    (profileId: string) => {
      const next = profileSettings(profileId, settingsRef.current)
      replaceSettings(next)
      if (profileId === 'pitch-safe') baseRef.current.activatePitchSafe()
      if (profileId === 'hands-free') {
        if (!baseRef.current.cameraOn) baseRef.current.toggleCamera()
        baseRef.current.setChannelMode('voice', 'live')
        baseRef.current.startVoice()
      }
      if (profileId === 'daily') {
        if (baseRef.current.cameraOn) baseRef.current.toggleCamera()
        baseRef.current.stopVoice()
        baseRef.current.setContext('engineering')
      }
    },
    [replaceSettings],
  )

  const createProfile = useCallback(() => {
    const name = profileName.trim() || `Custom ${settingsRef.current.profiles.length - 2}`
    const id = `custom-${Date.now()}`
    const current = settingsRef.current
    replaceSettings({
      ...current,
      profileId: id,
      profiles: [...current.profiles, { id, name, builtIn: false }],
      customSnapshots: { ...current.customSnapshots, [id]: snapshotForProfile({ ...current, profileId: id }) },
    })
    setProfileName('')
  }, [profileName, replaceSettings])

  const renameProfile = useCallback(() => {
    const name = profileName.trim()
    const current = settingsRef.current
    const profile = current.profiles.find((item) => item.id === current.profileId)
    if (!name || !profile || profile.builtIn) return
    replaceSettings({
      ...current,
      profiles: current.profiles.map((item) => (item.id === profile.id ? { ...item, name } : item)),
    })
    setProfileName('')
  }, [profileName, replaceSettings])

  const exportConfig = useCallback(() => {
    downloadJson('telepathy-control.json', settingsRef.current)
    setExportNotice('Exported telepathy-control.json')
  }, [])

  const importConfig = useCallback(
    async (file: File) => {
      const text = await file.text()
      const parsed = parseControlImport(text)
      if (!parsed) {
        setImportError('Import rejected. The file must be Telepathy control JSON version 1.')
        return
      }
      setImportError(null)
      replaceSettings(parsed)
    },
    [replaceSettings],
  )

  const confirmReset = useCallback(() => {
    if (!resetArmed) {
      setResetArmed(true)
      return
    }
    resetSettings()
    setResetArmed(false)
  }, [resetArmed, resetSettings])

  const runPermissionDiagnostics = useCallback(async () => {
    const [camera, microphone, socket] = await Promise.all([
      probePermission('camera'),
      probePermission('microphone'),
      probeSocket(settingsRef.current.pluginEndpoint),
    ])
    const battery = homeRef.current.batteries[0]
    setDiagnostics([
      {
        id: 'camera',
        label: 'Camera',
        state: baseRef.current.cameraLive ? 'live' : camera,
        detail: baseRef.current.cameraError ?? (baseRef.current.cameraOn ? 'Local getUserMedia requested' : 'Camera idle'),
      },
      {
        id: 'microphone',
        label: 'Microphone',
        state: baseRef.current.voice.listening ? 'live' : microphone,
        detail: baseRef.current.voice.supported ? baseRef.current.voice.error ?? 'Web Speech available' : 'Web Speech unavailable',
      },
      {
        id: 'battery',
        label: 'Battery',
        state: battery?.source ?? 'unavailable',
        detail: battery?.source === 'browser' ? `${Math.round(battery.level * 100)}%` : 'Battery API unavailable in this runtime',
      },
      {
        id: 'websocket',
        label: 'Local WebSocket',
        state: socket,
        detail: settingsRef.current.pluginEndpoint,
      },
    ])
  }, [])

  const testOllama = useCallback(async () => {
    const ok = await pass2Ref.current.pingOllama()
    setOllamaTest(ok ? `Connected · ${pass2Ref.current.ollama.latencyMs ?? 0} ms` : pass2Ref.current.ollama.lastError ?? 'Unreachable')
  }, [])

  const exportAudit = useCallback(() => {
    downloadJson('telepathy-audit.json', { exportedAt: Date.now(), entries: baseRef.current.audit })
  }, [])

  const exportDiagnostics = useCallback(() => {
    setExportNotice('Exported telepathy-diagnostics.json')
    downloadJson('telepathy-diagnostics.json', {
      exportedAt: Date.now(),
      appVersion: homeRef.current.appVersion,
      runtime: baseRef.current.isTauri ? 'tauri' : 'browser',
      channel: settingsRef.current.updateChannel,
      fps,
      fusionLatencyMs: baseRef.current.organism.loopLatencyMs,
      activeSensors: CHANNELS.filter((id) => settingsRef.current.channelEnabled[id]),
      adapters: pass2Ref.current.adapters.map((adapter) => ({ id: adapter.id, status: adapter.status })),
      ollama: pass2Ref.current.ollama,
      permissions: diagnostics,
      settings: settingsRef.current,
    })
  }, [diagnostics, fps])

  useEffect(() => {
    if (!store.panelOpen) return
    void runPermissionDiagnostics()
  }, [store.panelOpen, runPermissionDiagnostics])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      if (typing) return
      const live = settingsRef.current
      if (isEscapeChord(live.emergencyHotkey)) {
        if (event.key === 'Escape') {
          const now = Date.now()
          if (now - lastEscape.current < 450) {
            event.preventDefault()
            quickRef.current.executeAction('emergency-stop', 'system')
          }
          lastEscape.current = now
        }
      } else if (matchesChord(event, live.emergencyHotkey)) {
        event.preventDefault()
        quickRef.current.executeAction('emergency-stop', 'system')
      }
      if (matchesChord(event, live.globalHotkey)) {
        event.preventDefault()
        quickRef.current.executeAction(live.mappings.globalHotkey, 'system')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const vision = base.vision
    const live = settingsRef.current
    if (vision.blink && !lastBlink.current && Date.now() - lastBlinkAt.current > 800) {
      lastBlinkAt.current = Date.now()
      quickRef.current.executeAction(live.mappings.blinkDwell, 'system')
    }
    lastBlink.current = vision.blink
    const dwelling = vision.zone === 'dwell' || vision.dwellMs >= live.dwellMs
    if (dwelling && !lastDwell.current) {
      quickRef.current.executeAction(live.mappings.blinkDwell, 'system')
    }
    lastDwell.current = dwelling
    const pitched = vision.pitch - lastPitch.current
    if (pitched > 0.28 && Date.now() - lastNodAt.current > 900) {
      lastNodAt.current = Date.now()
      quickRef.current.executeAction(live.mappings.headNod, 'system')
    }
    lastPitch.current = vision.pitch
  }, [base.vision])

  const hits = useMemo(() => filterSettings(store.settingsQuery), [store.settingsQuery])
  const visibleSections = useMemo(() => {
    if (!store.settingsQuery.trim()) return CONTROL_SECTIONS
    const ids = new Set(hits.map((item) => item.section))
    return CONTROL_SECTIONS.filter((item) => ids.has(item.id))
  }, [hits, store.settingsQuery])

  useEffect(() => {
    if (!store.settingsQuery.trim()) return
    const first = visibleSections[0]
    if (first && !visibleSections.some((item) => item.id === store.section)) {
      store.setSection(first.id)
    }
  }, [store, store.settingsQuery, store.section, visibleSections])

  const filteredAudit = useMemo(() => {
    const needle = auditFilter.trim().toLowerCase()
    if (!needle) return base.audit
    return base.audit.filter(
      (entry) =>
        entry.title.toLowerCase().includes(needle) ||
        entry.decision.toLowerCase().includes(needle) ||
        entry.note.toLowerCase().includes(needle),
    )
  }, [auditFilter, base.audit])

  const setMapping = (key: keyof ControlSettings['mappings'], action: PressAction) => {
    updateSettings({ mappings: { ...settings.mappings, [key]: action } })
  }

  const setChannel = (id: ChannelId, enabled: boolean) => {
    updateSettings({ channelEnabled: { ...settings.channelEnabled, [id]: enabled } })
  }

  const setWeight = (id: ChannelId, weight: number) => {
    updateSettings({ channelWeights: { ...settings.channelWeights, [id]: weight } })
  }

  const setPolicy = (policyClass: PolicyClass, mode: PolicyMode) => {
    updateSettings({ policyMatrix: { ...settings.policyMatrix, [policyClass]: mode } })
  }

  return {
    ...store,
    auditFilter,
    setAuditFilter,
    resetArmed,
    importError,
    profileName,
    setProfileName,
    fps,
    diagnostics,
    ollamaTest,
    exportNotice,
    hits,
    visibleSections,
    filteredAudit,
    applyProfile,
    createProfile,
    renameProfile,
    exportConfig,
    importConfig,
    confirmReset,
    cancelReset: () => setResetArmed(false),
    runPermissionDiagnostics,
    testOllama,
    exportAudit,
    exportDiagnostics,
    setMapping,
    setChannel,
    setWeight,
    setPolicy,
    channelLabels: CHANNEL_LABELS,
    defaults: DEFAULT_CONTROL_SETTINGS,
  }
}

export type ControlPanelController = ReturnType<typeof useControlPanel>
