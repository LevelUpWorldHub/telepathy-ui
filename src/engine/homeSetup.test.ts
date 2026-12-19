import { describe, expect, it } from 'vitest'
import {
  appendTrace,
  browserBatteryReading,
  canRecord,
  checkForUpdates,
  emptyLearnProgress,
  learnCompletion,
  markLearnTarget,
  moduleFromGaze,
  replayTraceEvent,
  simulatedDeviceBatteries,
  tracesToCsv,
  tracesToJson,
  wrapModuleIndex,
  defaultDeviceState,
} from './homeSetup'

describe('home setup slider', () => {
  it('wraps keyboard navigation and maps dwell gaze onto modules', () => {
    expect(wrapModuleIndex(0, -1)).toBe(6)
    expect(wrapModuleIndex(6, 1)).toBe(0)
    expect(moduleFromGaze('left', true, 'learn')).toBe('calibrate')
    expect(moduleFromGaze('up', true, 'learn')).toBe('settings')
    expect(moduleFromGaze('left', false, 'learn')).toBe('learn')
  })
})

describe('learn drills', () => {
  it('records unique targets and reports completion', () => {
    let progress = emptyLearnProgress(1)
    progress = markLearnTarget(progress, 'gaze-dwell', 'left', 2)
    progress = markLearnTarget(progress, 'gaze-dwell', 'left', 3)
    progress = markLearnTarget(progress, 'voice-chord', 'chord', 4)
    expect(progress.completed['gaze-dwell']).toEqual(['left'])
    expect(learnCompletion(progress)).toBeCloseTo(2 / 8)
  })
})

describe('local data collection', () => {
  it('records only when local-only and opt-in are both on', () => {
    expect(canRecord({ localOnly: true, dataOptIn: true })).toBe(true)
    expect(canRecord({ localOnly: true, dataOptIn: false })).toBe(false)
    expect(canRecord({ localOnly: false, dataOptIn: true })).toBe(false)
  })

  it('exports JSON and CSV traces and replays a selected session', () => {
    const session = appendTrace(
      { id: 's1', startedAt: 10, endedAt: null, events: [] },
      { at: 10, channel: 'keyboard', label: 'burst', payload: { wpm: 40 } },
    )
    const later = appendTrace(session, { at: 40, channel: 'gaze', label: 'dwell', payload: { zone: 'center' } })
    expect(tracesToJson([later])).toContain('telepathy.trace.v1')
    expect(tracesToCsv([later])).toContain('s1,10,40,gaze,"dwell"')
    expect(replayTraceEvent(later, 0)?.label).toBe('burst')
    expect(replayTraceEvent(later, 30)?.label).toBe('dwell')
  })
})

describe('charging and updates', () => {
  it('labels browser battery separately from simulated wearables', () => {
    const host = browserBatteryReading(0.8, true)
    expect(host.simulated).toBe(false)
    expect(host.source).toBe('browser')
    const devices = simulatedDeviceBatteries(1000, defaultDeviceState('mac').adapters)
    expect(devices.every((item) => item.simulated)).toBe(true)
    expect(devices).toHaveLength(6)
  })

  it('checks updates locally without claiming a remote release', () => {
    const result = checkForUpdates('stable', 50)
    expect(result.status).toBe('current')
    expect(result.currentVersion).toBe(result.latestVersion)
    expect(result.detail).toContain('No update server')
  })
})
