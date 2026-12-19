import { clamp, computeWpm } from './math'
import type { KeyboardFeatures, PointerFeatures } from './types'

interface KeyStamp {
  at: number
  char: boolean
  chord: boolean
}

export class KeyboardDynamics {
  private stamps: KeyStamp[] = []
  private lastAt = 0
  private chordCount = 0

  reset(): void {
    this.stamps = []
    this.lastAt = 0
    this.chordCount = 0
  }

  onKeyDown(key: string, modifiers: { ctrl: boolean; meta: boolean; alt: boolean }, now: number, repeat = false): void {
    if (repeat) return
    const chord = modifiers.ctrl || modifiers.meta || modifiers.alt
    const char = key.length === 1
    this.stamps.push({ at: now, char, chord })
    if (chord) this.chordCount += 1
    this.lastAt = now
    this.stamps = this.stamps.filter((stamp) => now - stamp.at <= 15000)
  }

  snapshot(now: number): KeyboardFeatures {
    const windowed = this.stamps.filter((stamp) => now - stamp.at <= 15000)
    const chars = windowed.filter((stamp) => stamp.char).length
    const recent = windowed.filter((stamp) => now - stamp.at <= 1500)
    const wpm = computeWpm(chars, 15000)
    const burst = recent.length / 1.5
    const pauseMs = this.lastAt === 0 ? 9999 : Math.max(0, now - this.lastAt)
    const momentum = clamp(burst / 8)
    const flow = clamp(momentum * 0.7 + (pauseMs < 900 ? 0.3 : 0) + (wpm > 28 ? 0.15 : 0))
    return {
      wpm,
      burst,
      pauseMs,
      chords: this.chordCount,
      momentum,
      flow,
    }
  }
}

export class PointerDynamics {
  private last = { x: 0, y: 0, t: 0 }
  private velocity = 0
  private micro = 0

  onMove(x: number, y: number, now: number): void {
    if (this.last.t === 0) {
      this.last = { x, y, t: now }
      return
    }
    const dt = Math.max(8, now - this.last.t) / 1000
    const speed = Math.hypot(x - this.last.x, y - this.last.y) / dt
    this.velocity = this.velocity * 0.7 + speed * 0.3
    const instantMicro = speed > 12 && speed < 280 ? 1 : 0
    this.micro = this.micro * 0.82 + instantMicro * 0.18
    this.last = { x, y, t: now }
  }

  snapshot(): PointerFeatures {
    return {
      velocity: this.velocity,
      micro: clamp(this.micro),
      x: this.last.x,
      y: this.last.y,
    }
  }
}

export function simulateKeyboard(now: number): KeyboardFeatures {
  const t = now / 1000
  const wave = 0.5 + 0.5 * Math.sin(t * 0.9)
  const pause = Math.sin(t * 0.35) > 0.55 ? 1400 : 180 + 80 * Math.sin(t * 3)
  return {
    wpm: 34 + wave * 28,
    burst: 2.2 + wave * 4.4,
    pauseMs: pause,
    chords: Math.floor(t / 4) % 7,
    momentum: clamp(0.35 + wave * 0.5),
    flow: clamp(0.4 + wave * 0.45),
  }
}

export function simulatePointer(now: number): PointerFeatures {
  const t = now / 1000
  return {
    velocity: 40 + 90 * (0.5 + 0.5 * Math.sin(t * 1.7)),
    micro: clamp(0.35 + 0.4 * Math.sin(t * 2.1)),
    x: 640 + Math.sin(t) * 80,
    y: 360 + Math.cos(t * 0.8) * 40,
  }
}
