import { simulateKeyboard, simulatePointer } from './keyboard'
import { clamp, zoneFromPoint } from './math'
import type { VisionSignals } from './types'

export function simulateVision(now: number, dwellThreshold = 750): VisionSignals {
  const t = now / 1000
  const gazeX = clamp(0.5 + 0.3 * Math.sin(t * 0.55))
  const gazeY = clamp(0.4 + 0.08 * Math.sin(t * 0.9))
  const handX = clamp(0.5 + 0.28 * Math.sin(t * 0.7 + 1.2))
  const handY = clamp(0.7 + 0.08 * Math.cos(t * 0.6))
  const dwellPhase = Math.sin(t * 0.35)
  const dwellMs = dwellPhase > 0.72 ? dwellThreshold + 180 : 0
  const blink = Math.sin(t * 2.4) > 0.97
  const zone = dwellMs >= dwellThreshold ? 'dwell' : zoneFromPoint(gazeX, gazeY)
  const gesture =
    dwellMs >= dwellThreshold ? 'dwell' : Math.sin(t * 0.8) > 0.85 ? 'pinch' : handY < 0.66 ? 'point' : 'none'

  return {
    facePresent: true,
    faceX: clamp(0.5 + 0.12 * Math.sin(t * 0.4)),
    faceY: clamp(0.4 + 0.04 * Math.sin(t * 0.5)),
    faceW: 0.28,
    faceH: 0.36,
    yaw: clamp(Math.sin(t * 0.4) * 0.45, -1, 1),
    pitch: clamp(Math.sin(t * 0.33) * 0.25, -1, 1),
    roll: clamp(Math.sin(t * 0.27) * 0.18, -1, 1),
    gazeX,
    gazeY,
    blink,
    blinkRate: 0.18,
    eyeOpen: blink ? 0.2 : 0.86,
    focusStability: clamp(0.55 + 0.3 * Math.cos(t * 0.4)),
    handPresent: true,
    handX,
    handY,
    gesture,
    zone,
    motion: clamp(0.2 + 0.3 * Math.abs(Math.sin(t))),
    dwellMs,
    pointerVelocity: simulatePointer(now).velocity,
  }
}

export function simulateVoiceTranscript(now: number): string {
  const phrases = ['open failing test', 'review pull request', 'show live sensor fusion', 'inspect risk limits']
  const index = Math.floor(now / 7000) % phrases.length
  return phrases[index] ?? phrases[0]
}

export { simulateKeyboard, simulatePointer }
