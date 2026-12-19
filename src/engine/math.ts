export function clamp(value: number, min = 0, max = 1): number {
  if (Number.isNaN(value)) return min
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function variance(values: number[]): number {
  if (values.length === 0) return 0
  const avg = mean(values)
  return mean(values.map((value) => (value - avg) ** 2))
}

export function computeWpm(charCount: number, windowMs: number): number {
  if (windowMs <= 0 || charCount <= 0) return 0
  const minutes = windowMs / 60000
  return charCount / 5 / minutes
}

export function sourceLabel(mode: 'off' | 'live' | 'simulated'): 'Live Hardware' | 'Simulated' | 'Off' {
  switch (mode) {
    case 'live':
      return 'Live Hardware'
    case 'simulated':
      return 'Simulated'
    case 'off':
      return 'Off'
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}

export function zoneFromPoint(x: number, y: number): 'left' | 'center' | 'right' | 'up' {
  if (y < 0.28) return 'up'
  if (x < 0.33) return 'left'
  if (x > 0.67) return 'right'
  return 'center'
}

export function hashNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}
