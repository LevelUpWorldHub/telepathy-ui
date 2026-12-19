import { clamp } from './math'
import { HOLD_THRESHOLD, SAFE_AUTO_THRESHOLD, type CalibrationProfile, type PolicyThresholds } from './types'

export const CALIBRATION_KEY = 'telepathy.calibration.v1'

export function defaultThresholds(): PolicyThresholds {
  return { auto: SAFE_AUTO_THRESHOLD, hold: HOLD_THRESHOLD, debounceMs: 900 }
}

export function adaptThresholds(profile: Pick<CalibrationProfile, 'noiseFloor' | 'dwellMs' | 'interKeyMs'>): PolicyThresholds {
  const noise = clamp(profile.noiseFloor)
  const slowDwell = profile.dwellMs > 1100 ? 0.03 : 0
  const twitchyKeys = profile.interKeyMs < 90 ? 0.02 : 0
  return {
    auto: clamp(SAFE_AUTO_THRESHOLD + noise * 0.08 + slowDwell + twitchyKeys, 0.7, 0.92),
    hold: clamp(HOLD_THRESHOLD + noise * 0.06, 0.38, 0.58),
    debounceMs: Math.round(700 + noise * 900 + Math.max(0, 140 - profile.interKeyMs) * 2),
  }
}

export function buildCalibrationProfile(input: {
  durationMs: number
  typingWpm: number
  interKeyMs: number
  blinkRate: number
  dwellMs: number
  headYaw: number
  headPitch: number
  headRoll: number
  noiseFloor: number
  calibratedAt?: number
}): CalibrationProfile {
  const adapted = adaptThresholds(input)
  return {
    version: 1,
    calibratedAt: input.calibratedAt ?? Date.now(),
    durationMs: input.durationMs,
    typingWpm: input.typingWpm,
    interKeyMs: input.interKeyMs,
    blinkRate: input.blinkRate,
    dwellMs: input.dwellMs,
    headYaw: input.headYaw,
    headPitch: input.headPitch,
    headRoll: input.headRoll,
    noiseFloor: clamp(input.noiseFloor),
    autoThreshold: adapted.auto,
    holdThreshold: adapted.hold,
    debounceMs: adapted.debounceMs,
  }
}

export function demoCalibrationProfile(now = Date.now()): CalibrationProfile {
  return buildCalibrationProfile({
    durationMs: 5000,
    typingWpm: 46,
    interKeyMs: 128,
    blinkRate: 0.22,
    dwellMs: 820,
    headYaw: 0.02,
    headPitch: -0.04,
    headRoll: 0.01,
    noiseFloor: 0.18,
    calibratedAt: now,
  })
}

export function loadCalibration(): CalibrationProfile | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CalibrationProfile
    if (parsed.version !== 1) return null
    return parsed
  } catch {
    return null
  }
}

export function saveCalibration(profile: CalibrationProfile): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(CALIBRATION_KEY, JSON.stringify(profile))
}

export function thresholdsFromProfile(profile: CalibrationProfile | null): PolicyThresholds {
  if (!profile) return defaultThresholds()
  return {
    auto: profile.autoThreshold,
    hold: profile.holdThreshold,
    debounceMs: profile.debounceMs,
  }
}

export function calmConfidence(confidence: number, noiseFloor: number): number {
  return clamp(confidence * (1 - clamp(noiseFloor) * 0.12))
}
