import { describe, expect, it } from 'vitest'
import { evaluatePolicy } from './policy'
import {
  DEFAULT_CONTROL_SETTINGS,
  classifyIntent,
  filterSettings,
  isEscapeChord,
  matchesChord,
  parseControlImport,
  profileSettings,
} from './controlPanel'
import { fuseIntents } from './fusion'
import { validateIntent } from './validator'
import type { ChannelSnapshot, RankedIntent } from './types'

describe('control panel settings', () => {
  it('searches settings and classifies intent policy groups', () => {
    expect(filterSettings('ollama').some((item) => item.label === 'Ollama')).toBe(true)
    expect(filterSettings('zzzz')).toEqual([])
    expect(classifyIntent({ id: 'open-failing-test', risk: 'safe' })).toBe('navigation')
    expect(classifyIntent({ id: 'deploy-staging', risk: 'high' })).toBe('deploy')
    expect(classifyIntent({ id: 'execute-trade', risk: 'high' })).toBe('trading')
    expect(classifyIntent({ id: 'send-desk-message', risk: 'high' })).toBe('messaging')
  })

  it('applies built-in profiles and rejects invalid imports', () => {
    const pitch = profileSettings('pitch-safe', DEFAULT_CONTROL_SETTINGS)
    expect(pitch.profileId).toBe('pitch-safe')
    expect(pitch.localOnly).toBe(true)
    const hands = profileSettings('hands-free', DEFAULT_CONTROL_SETTINGS)
    expect(hands.voiceMode).toBe('continuous')
    expect(parseControlImport('{"version":2}')).toBeNull()
    expect(parseControlImport(JSON.stringify({ ...DEFAULT_CONTROL_SETTINGS, hudOpacity: 0.6 }))?.hudOpacity).toBe(0.6)
    expect(isEscapeChord('Escape+Escape')).toBe(true)
    expect(matchesChord({ key: 'k', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false }, 'Control+Shift+K')).toBe(true)
  })
})

describe('policy matrix and fusion weights', () => {
  const channel: ChannelSnapshot = {
    id: 'keyboard',
    enabled: true,
    mode: 'simulated',
    sourceLabel: 'Simulated',
    quality: 1,
    features: {},
    hints: [{ intentId: 'open-failing-test', score: 1 }],
    summary: 'test',
    updatedAt: 1000,
  }

  it('blocks or gates an intent class from the matrix', () => {
    const ranked = fuseIntents('engineering', [channel], 1000).ranked.find((item) => item.intent.id === 'open-failing-test') as RankedIntent
    const validation = validateIntent(ranked, [channel], 'C(i)', 1000)
    expect(evaluatePolicy({ ...ranked, confidence: 0.95 }, validation, true, { auto: 0.7, hold: 0.4 }, { navigation: 'blocked' }).decision).toBe('abort')
    expect(evaluatePolicy({ ...ranked, confidence: 0.95 }, validation, true, { auto: 0.7, hold: 0.4 }, { navigation: 'confirm' }).decision).toBe('gate')
  })

  it('lets a heavier channel change ranked confidence', () => {
    const weighted = fuseIntents('engineering', [channel], 1000, '', { keyboard: 1, hands: 0, gaze: 0, face: 0, voice: 0, bci: 0 })
    const muted = fuseIntents('engineering', [channel], 1000, '', { keyboard: 0, hands: 1, gaze: 1, face: 1, voice: 1, bci: 1 })
    const weightedScore = weighted.ranked.find((item) => item.intent.id === 'open-failing-test')?.confidence ?? 0
    const mutedScore = muted.ranked.find((item) => item.intent.id === 'open-failing-test')?.confidence ?? 0
    expect(weightedScore).toBeGreaterThan(mutedScore)
  })
})
