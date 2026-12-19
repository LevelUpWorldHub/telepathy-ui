import { describe, expect, it } from 'vitest'
import { fuseIntents } from './fusion'
import { computeWpm, zoneFromPoint } from './math'
import { evaluatePolicy, isHighConsequence } from './policy'
import { buildSnapshots } from './snapshots'
import { simulateKeyboard, simulatePointer } from './keyboard'
import { simulateVision } from './simulation'
import { createBciState, parseEegPacket, tickSimulatedBci } from './eeg'
import { validateIntent } from './validator'
import type { ChannelSnapshot, RankedIntent } from './types'
import { VisionTracker } from './vision'

function channel(partial: Partial<ChannelSnapshot> & Pick<ChannelSnapshot, 'id'>): ChannelSnapshot {
  return {
    enabled: true,
    mode: 'simulated',
    sourceLabel: 'Simulated',
    quality: 0.9,
    features: {},
    hints: [],
    summary: 'test',
    updatedAt: 1_000,
    ...partial,
  }
}

describe('fusion math', () => {
  it('ignores disabled channels and ranks a hinted intent first', () => {
    const now = 1_000
    const channels = [
      channel({
        id: 'voice',
        hints: [{ intentId: 'open-failing-test', score: 0.95 }],
        text: 'open failing test',
      }),
      channel({
        id: 'gaze',
        enabled: false,
        mode: 'off',
        hints: [{ intentId: 'review-pr', score: 1 }],
      }),
      channel({
        id: 'keyboard',
        hints: [{ intentId: 'open-failing-test', score: 0.8 }],
      }),
    ]
    const result = fuseIntents('engineering', channels, now)
    expect(result.activeChannels).toEqual(['voice', 'keyboard'])
    expect(result.ranked[0]?.intent.id).toBe('open-failing-test')
    expect(result.ranked[0]?.confidence).toBeGreaterThan(0.6)
    expect(result.equation).toContain('C(i)')
  })

  it('clamps confidence into 0..1 and boosts typed queries', () => {
    const channels = [
      channel({
        id: 'voice',
        hints: [{ intentId: 'review-pr', score: 1 }],
        text: 'review pull request',
      }),
    ]
    const boosted = fuseIntents('engineering', channels, 1_000, 'review')
    const unmatched = fuseIntents('engineering', channels, 1_000, 'zzzz')
    expect(boosted.ranked[0]?.confidence).toBeLessThanOrEqual(1)
    expect(unmatched.ranked.every((item) => item.confidence >= 0 && item.confidence <= 1)).toBe(true)
    expect(boosted.ranked.find((item) => item.intent.id === 'review-pr')?.confidence).toBeGreaterThan(
      unmatched.ranked.find((item) => item.intent.id === 'review-pr')?.confidence ?? 0,
    )
  })
})

describe('first-principles validator', () => {
  it('fails closed when no sensor channel is enabled', () => {
    const ranked = fuseIntents('engineering', [], 1_000).ranked[0]
    const result = validateIntent(ranked, [], 'C(i)', 1_000)
    expect(result.ok).toBe(false)
    expect(result.card.mechanism.length).toBeGreaterThan(0)
    expect(result.card.derivation.length).toBeGreaterThan(0)
    expect(result.card.falsification.length).toBeGreaterThan(0)
  })

  it('accepts a grounded intent and rejects contradictory voice/gaze', () => {
    const now = 2_000
    const channels = [
      channel({
        id: 'gaze',
        features: { gazeX: 0.86 },
        hints: [{ intentId: 'open-failing-test', score: 0.8 }],
        updatedAt: now,
      }),
      channel({
        id: 'voice',
        text: 'look left',
        hints: [{ intentId: 'open-failing-test', score: 0.7 }],
        updatedAt: now,
      }),
    ]
    const ranked = fuseIntents('engineering', channels, now).ranked[0] as RankedIntent
    const contradicted = validateIntent(ranked, channels, 'C(i)', now)
    expect(contradicted.ok).toBe(false)
    expect(contradicted.reasons.some((reason) => reason.includes('left'))).toBe(true)

    const aligned = channels.map((item) => (item.id === 'voice' ? { ...item, text: 'open failing test' } : item))
    const ok = validateIntent(ranked, aligned, 'C(i)', now)
    expect(ok.ok).toBe(true)
    expect(ok.card.mechanism).toContain('Eyes / Gaze')
  })

  it('fails when every channel is stale', () => {
    const channels = [
      channel({
        id: 'keyboard',
        hints: [{ intentId: 'run-local-build', score: 0.8 }],
        updatedAt: 0,
      }),
    ]
    const ranked = fuseIntents('engineering', channels, 5_000).ranked[0]
    const result = validateIntent(ranked, channels, 'C(i)', 5_000)
    expect(result.ok).toBe(false)
    expect(result.reasons.some((reason) => reason.includes('stale'))).toBe(true)
  })
})

describe('fail-closed policy gate', () => {
  const safeRanked = fuseIntents(
    'engineering',
    [channel({ id: 'keyboard', hints: [{ intentId: 'open-failing-test', score: 1 }], quality: 1 })],
    1_000,
  ).ranked.find((item) => item.intent.id === 'open-failing-test') as RankedIntent

  it('auto-executes safe intents only with confirm and threshold', () => {
    const validation = validateIntent(
      safeRanked,
      [channel({ id: 'keyboard', hints: [{ intentId: 'open-failing-test', score: 1 }], updatedAt: 1_000 })],
      'C(i)',
      1_000,
    )
    const highConfidence = { ...safeRanked, confidence: 0.91 }
    expect(evaluatePolicy(highConfidence, validation, true).decision).toBe('auto')
    expect(evaluatePolicy(highConfidence, validation, false).decision).toBe('hold')
  })

  it('always gates deploy, merge, message, and trade', () => {
    for (const id of ['deploy-staging', 'merge-pr', 'send-desk-message', 'execute-trade']) {
      expect(isHighConsequence(id, 'high')).toBe(true)
    }
    const trade = fuseIntents(
      'trading',
      [channel({ id: 'bci', hints: [{ intentId: 'execute-trade', score: 1 }], quality: 1 })],
      1_000,
    ).ranked.find((item) => item.intent.id === 'execute-trade') as RankedIntent
    const validation = validateIntent(
      { ...trade, confidence: 0.99 },
      [channel({ id: 'bci', hints: [{ intentId: 'execute-trade', score: 1 }], updatedAt: 1_000 })],
      'C(i)',
      1_000,
    )
    expect(evaluatePolicy({ ...trade, confidence: 0.99 }, validation, true).decision).toBe('gate')
  })

  it('aborts when the validator fails', () => {
    const validation = validateIntent(safeRanked, [], 'C(i)', 1_000)
    expect(evaluatePolicy(safeRanked, validation, true).decision).toBe('abort')
  })
})

describe('sensor helpers', () => {
  it('computes WPM and gaze zones', () => {
    expect(computeWpm(25, 60_000)).toBeCloseTo(5)
    expect(zoneFromPoint(0.1, 0.5)).toBe('left')
    expect(zoneFromPoint(0.9, 0.5)).toBe('right')
    expect(zoneFromPoint(0.5, 0.1)).toBe('up')
    expect(zoneFromPoint(0.5, 0.5)).toBe('center')
  })

  it('builds six labeled channel snapshots', () => {
    const now = 8_000
    const snapshots = buildSnapshots({
      now,
      context: 'pitch',
      modes: {
        keyboard: 'simulated',
        hands: 'simulated',
        gaze: 'live',
        face: 'simulated',
        voice: 'simulated',
        bci: 'simulated',
      },
      enabled: {
        keyboard: true,
        hands: true,
        gaze: true,
        face: true,
        voice: true,
        bci: true,
      },
      keyboard: simulateKeyboard(now),
      pointer: simulatePointer(now),
      vision: simulateVision(now),
      voice: {
        supported: true,
        listening: false,
        transcript: 'show live sensor fusion',
        lastCommand: '',
        error: null,
      },
      bci: tickSimulatedBci(createBciState('ws://localhost:8765'), now),
    })
    expect(snapshots).toHaveLength(6)
    expect(snapshots.find((item) => item.id === 'gaze')?.sourceLabel).toBe('Live Hardware')
    expect(snapshots.find((item) => item.id === 'bci')?.sourceLabel).toBe('Simulated')
  })

  it('parses LSL packets and keeps simulated EEG bands non-negative', () => {
    const packet = parseEegPacket({
      type: 'eeg',
      timestamp: 1,
      channels: [1, 2, 3, 4, 5, 6, 7, 8],
      sampleRate: 250,
      focus: 0.7,
    })
    expect(packet?.channels).toHaveLength(8)
    const next = tickSimulatedBci(createBciState('ws://localhost:8765'), 1200)
    expect(next.bands.beta).toBeGreaterThanOrEqual(0)
    expect(next.latest).toHaveLength(8)
  })

  it('tracks a moving bright blob toward the left zone', () => {
    const tracker = new VisionTracker()
    const width = 80
    const height = 60
    const frame = (cx: number) => {
      const data = new Uint8ClampedArray(width * height * 4)
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const i = (y * width + x) * 4
          const inside = Math.hypot(x - cx, y - 24) < 10
          data[i] = inside ? 190 : 20
          data[i + 1] = inside ? 140 : 20
          data[i + 2] = inside ? 110 : 20
          data[i + 3] = 255
        }
      }
      return { width, height, data }
    }
    tracker.analyze(frame(50), 0)
    const moved = tracker.analyze(frame(18), 40)
    expect(moved.facePresent || moved.motion > 0).toBe(true)
    expect(moved.gazeX).toBeLessThan(0.5)
  })
})
