import { useCallback, useEffect, useState } from 'react'
import {
  DEFAULT_CONTROL_SETTINGS,
  clampControlSettings,
  loadControlSettings,
  saveControlSettings,
  type ControlSectionId,
  type ControlSettings,
} from '../engine/controlPanel'

export function useControlSettings() {
  const [settings, setSettings] = useState<ControlSettings>(() => loadControlSettings())
  const [panelOpen, setPanelOpen] = useState(false)
  const [section, setSection] = useState<ControlSectionId>('general')
  const [settingsQuery, setSettingsQuery] = useState('')

  useEffect(() => {
    saveControlSettings(settings)
  }, [settings])

  const updateSettings = useCallback((patch: Partial<ControlSettings>) => {
    setSettings((current) => clampControlSettings({ ...current, ...patch }))
  }, [])

  const replaceSettings = useCallback((next: ControlSettings) => {
    setSettings(clampControlSettings(next))
  }, [])

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_CONTROL_SETTINGS)
  }, [])

  return {
    settings,
    updateSettings,
    replaceSettings,
    resetSettings,
    panelOpen,
    setPanelOpen,
    openControlPanel: (nextSection: ControlSectionId = 'general') => {
      setSection(nextSection)
      setPanelOpen(true)
    },
    section,
    setSection,
    settingsQuery,
    setSettingsQuery,
  }
}

export type ControlSettingsStore = ReturnType<typeof useControlSettings>
