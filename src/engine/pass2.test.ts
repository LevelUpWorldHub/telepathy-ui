import { describe, expect, it } from 'vitest'
import { adaptThresholds, buildCalibrationProfile, calmConfidence, demoCalibrationProfile } from './calibration'
import { applyOllamaOrder, parseOllamaRanking } from './ollama'
import { classifyClipboard, inferContextFromOs } from './osContext'
import { parseSignalV1, simulateAdapterEvent } from './pluginBus'
import { evaluatePolicy } from './policy'
import { averageTimeSaved, recordBenchmark, replayEventAt } from './replay'
import { fuseIntents } from './fusion'
import { validateIntent } from './validator'
import type { ChannelSnapshot, RankedIntent } from './types'

describe('calibration', () => {
  it('raises thresholds and debounce when the noise floor is high', () => {
    const calm = adaptThresholds({ noiseFloor: 0.1, dwellMs: 800, interKeyMs: 140 })
    const noisy = adaptThresholds({ noiseFloor: 0.8, dwellMs: 800, interKeyMs: 70 })
    expect(noisy.auto).toBeGreaterThan(calm.auto)
    expect(noisy.debounceMs).toBeGreaterThan(calm.debounceMs)
    expect(demoCalibrationProfile(1).version).toBe(1)
    expect(calmConfidence(0.9, 0.5)).toBeLessThan(0.9)
    expect(buildCalibrationProfile({
      durationMs: 30000,
      typingWpm: 40,
      interKeyMs: 150,
      blinkRate: 0.2,
      dwellMs: 900,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      noiseFloor: 0.2,
      calibratedAt: 1,
    }).autoThreshold).toBeGreaterThan(0.7)
  })
})

describe('os context', () => {
  it('classifies clipboard kinds and infers workspace context', () => {
    expect(classifyClipboard('https://example.com')).toBe('url')
    expect(classifyClipboard('42.5')).toBe('number')
    expect(classifyClipboard('const x = 1')).toBe('code')
    expect(classifyClipboard('hello team')).toBe('text')
    expect(
      inferContextFromOs({
        windowTitle: 'main.ts — Cursor',
        appName: 'Cursor',
        clipboardKind: 'code',
        platform: 'macos',
        source: 'native',
      }),
    ).toBe('engineering')
    expect(
      inferContextFromOs({
        windowTitle: 'Q4 memo',
        appName: 'Google Docs',
        clipboardKind: 'text',
        platform: 'windows',
        source: 'native',
      }),
    ).toBe('writing')
  })
})

describe('ollama fallback helpers', () => {
  it('parses rankings and keeps local order when Ollama is empty', () => {
    expect(parseOllamaRanking('{"ranking":[{"id":"review-pr"},{"id":"open-failing-test"}]}', ['open-failing-test', 'review-pr'])).toEqual([
      'review-pr',
      'open-failing-test',
    ])
    const local = fuseIntents('engineering', [], 1).ranked
    expect(applyOllamaOrder(local, [])).toEqual(local)
    const reordered = applyOllamaOrder(local, ['review-pr'])
    expect(reordered[0]?.intent.id).toBe('review-pr')
  })
})

describe('plugin bus and replay', () => {
  it('accepts telepathy.signal.v1 and rejects unknown schemas', () => {
    const event = simulateAdapterEvent('tobii', 1000)
    expect(parseSignalV1(event)?.adapter).toBe('tobii')
    expect(parseSignalV1({ schema: 'other' })).toBeNull()
  })

  it('replays a recorded session and accumulates clicks saved', () => {
    expect(replayEventAt(0).channel).toBe('keyboard')
    expect(replayEventAt(3600).label).toContain('Focus')
    const bench = recordBenchmark(
      { manualClicks: 0, telepathyActions: 0, clicksSaved: 0, manualMs: 0, telepathyMs: 0, samples: 0 },
      2800,
    )
    expect(bench.clicksSaved).toBe(6)
    expect(averageTimeSaved(bench)).toBeGreaterThan(0)
  })
})

describe('calibrated policy', () => {
  it('uses adapted thresholds without opening the high-consequence gate', () => {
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
    const ranked = fuseIntents('engineering', [channel], 1000).ranked.find((item) => item.intent.id === 'open-failing-test') as RankedIntent
    const validation = validateIntent(ranked, [channel], 'C(i)', 1000)
    const noisy = adaptThresholds({ noiseFloor: 0.9, dwellMs: 800, interKeyMs: 140 })
    expect(evaluatePolicy({ ...ranked, confidence: 0.8 }, validation, true, noisy).decision).toBe('hold')
    expect(evaluatePolicy({ ...ranked, intent: { ...ranked.intent, id: 'deploy-staging', risk: 'high' }, confidence: 0.99 }, validation, true, noisy).decision).toBe('gate')
  })
})
