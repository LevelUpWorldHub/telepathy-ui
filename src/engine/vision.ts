import { clamp, mean, variance, zoneFromPoint } from './math'
import type { Gesture, VisionSignals, Zone } from './types'

export interface FrameBuffer {
  width: number
  height: number
  data: Uint8ClampedArray
}

interface Blob {
  cx: number
  cy: number
  w: number
  h: number
  area: number
}

const EMPTY: VisionSignals = {
  facePresent: false,
  faceX: 0.5,
  faceY: 0.42,
  faceW: 0.2,
  faceH: 0.28,
  yaw: 0,
  pitch: 0,
  roll: 0,
  gazeX: 0.5,
  gazeY: 0.42,
  blink: false,
  blinkRate: 0,
  eyeOpen: 1,
  focusStability: 0.5,
  handPresent: false,
  handX: 0.5,
  handY: 0.72,
  gesture: 'none',
  zone: 'center',
  motion: 0,
  dwellMs: 0,
  pointerVelocity: 0,
}

function lumaAt(data: Uint8ClampedArray, i: number): number {
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
}

function isSkin(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return r > 70 && g > 30 && b > 15 && r > g && r > b && r - g > 8 && max - min > 12
}

function findBlobs(mask: Uint8Array, width: number, height: number, minArea: number): Blob[] {
  const seen = new Uint8Array(mask.length)
  const blobs: Blob[] = []
  const stack: number[] = []

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const start = y * width + x
      if (!mask[start] || seen[start]) continue
      stack.push(start)
      seen[start] = 1
      let minX = x
      let maxX = x
      let minY = y
      let maxY = y
      let sumX = 0
      let sumY = 0
      let area = 0

      while (stack.length > 0) {
        const idx = stack.pop() as number
        const cx = idx % width
        const cy = Math.floor(idx / width)
        area += 1
        sumX += cx
        sumY += cy
        minX = Math.min(minX, cx)
        maxX = Math.max(maxX, cx)
        minY = Math.min(minY, cy)
        maxY = Math.max(maxY, cy)
        const neighbors = [idx - 1, idx + 1, idx - width, idx + width]
        for (const next of neighbors) {
          if (next < 0 || next >= mask.length || seen[next] || !mask[next]) continue
          const nx = next % width
          if (Math.abs(nx - cx) > 1) continue
          seen[next] = 1
          stack.push(next)
        }
      }

      if (area >= minArea) {
        blobs.push({
          cx: sumX / area / width,
          cy: sumY / area / height,
          w: (maxX - minX + 1) / width,
          h: (maxY - minY + 1) / height,
          area,
        })
      }
    }
  }

  return blobs.sort((a, b) => b.area - a.area)
}

export class VisionTracker {
  private prevLuma: Float32Array | null = null
  private gazeHistory: Array<{ x: number; y: number }> = []
  private blinkTimes: number[] = []
  private lastEyeOpen = 1
  private dwellStart = 0
  private lastHand = { x: 0.5, y: 0.72, t: 0 }

  reset(): void {
    this.prevLuma = null
    this.gazeHistory = []
    this.blinkTimes = []
    this.lastEyeOpen = 1
    this.dwellStart = 0
    this.lastHand = { x: 0.5, y: 0.72, t: 0 }
  }

  analyze(frame: FrameBuffer, now: number, pointerVelocity = 0, dwellThreshold = 750): VisionSignals {
    const { width, height, data } = frame
    if (width < 8 || height < 8 || data.length < width * height * 4) return { ...EMPTY, pointerVelocity }

    const luma = new Float32Array(width * height)
    const skin = new Uint8Array(width * height)
    const motion = new Uint8Array(width * height)
    let motionSum = 0

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const p = y * width + x
        const i = p * 4
        const value = lumaAt(data, i)
        luma[p] = value
        if (isSkin(data[i], data[i + 1], data[i + 2])) skin[p] = 1
        if (this.prevLuma) {
          const delta = Math.abs(value - this.prevLuma[p])
          if (delta > 18) {
            motion[p] = 1
            motionSum += 1
          }
        }
      }
    }

    this.prevLuma = luma
    const motionRatio = motionSum / (width * height)
    const blobs = findBlobs(skin, width, height, Math.max(18, Math.floor(width * height * 0.008)))
    const face = blobs.find((blob) => blob.cy < 0.68 && blob.w > 0.12) ?? blobs[0]
    const handCandidates = blobs.filter((blob) => blob !== face && (blob.cy > 0.48 || blob.cx < 0.22 || blob.cx > 0.78))
    const hand = handCandidates[0]

    let motionCx = 0.5
    let motionCy = 0.5
    if (motionSum > 0) {
      let sx = 0
      let sy = 0
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (!motion[y * width + x]) continue
          sx += x
          sy += y
        }
      }
      motionCx = sx / motionSum / width
      motionCy = sy / motionSum / height
    }

    const facePresent = Boolean(face && face.area > 20)
    const faceX = facePresent && face ? face.cx : motionCx
    const faceY = facePresent && face ? face.cy : Math.min(0.55, motionCy)
    const faceW = facePresent && face ? face.w : 0.22
    const faceH = facePresent && face ? face.h : 0.3
    const yaw = clamp((faceX - 0.5) * 2, -1, 1)
    const pitch = clamp((faceY - 0.42) * 2.2, -1, 1)
    const roll = facePresent && face ? clamp((face.cx - 0.5) * 0.4, -1, 1) : 0

    const eye = this.sampleEyes(data, width, height, faceX, faceY, faceW, faceH)
    const blinked = this.lastEyeOpen > 0.55 && eye.open < 0.38
    this.lastEyeOpen = eye.open
    if (blinked) this.blinkTimes.push(now)
    this.blinkTimes = this.blinkTimes.filter((stamp) => now - stamp < 10000)
    const blinkRate = this.blinkTimes.length / 10

    this.gazeHistory.push({ x: eye.gazeX, y: eye.gazeY })
    if (this.gazeHistory.length > 24) this.gazeHistory.shift()
    const focusStability = clamp(1 - variance(this.gazeHistory.map((item) => item.x)) * 18)

    const handPresent = Boolean(hand) || motionRatio > 0.035 && motionCy > 0.5
    const handX = hand ? hand.cx : motionCx
    const handY = hand ? hand.cy : motionCy
    const dt = Math.max(16, now - this.lastHand.t)
    const dx = handX - this.lastHand.x
    const dy = handY - this.lastHand.y
    const handSpeed = Math.hypot(dx, dy) / (dt / 1000)
    this.lastHand = { x: handX, y: handY, t: now }

    let gesture: Gesture = 'none'
    if (handCandidates.length >= 2) {
      const gap = Math.hypot(handCandidates[0].cx - handCandidates[1].cx, handCandidates[0].cy - handCandidates[1].cy)
      if (gap < 0.12) gesture = 'pinch'
    }
    if (gesture === 'none' && handSpeed > 0.55) {
      gesture = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'swipe-left' : 'swipe-right') : 'swipe-up'
    } else if (gesture === 'none' && handPresent && handY < 0.55) {
      gesture = 'point'
    }

    const zoneBase = zoneFromPoint(eye.gazeX, eye.gazeY)
    const stable = focusStability > 0.62 && motionRatio < 0.03 && eye.open > 0.45
    if (stable) {
      if (this.dwellStart === 0) this.dwellStart = now
    } else {
      this.dwellStart = 0
    }
    const dwellMs = this.dwellStart === 0 ? 0 : now - this.dwellStart
    const zone: Zone = dwellMs >= dwellThreshold ? 'dwell' : zoneBase
    if (dwellMs >= dwellThreshold) gesture = 'dwell'

    return {
      facePresent,
      faceX,
      faceY,
      faceW,
      faceH,
      yaw,
      pitch,
      roll,
      gazeX: eye.gazeX,
      gazeY: eye.gazeY,
      blink: blinked,
      blinkRate,
      eyeOpen: eye.open,
      focusStability,
      handPresent,
      handX,
      handY,
      gesture,
      zone,
      motion: clamp(motionRatio * 8),
      dwellMs,
      pointerVelocity,
    }
  }

  private sampleEyes(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    faceX: number,
    faceY: number,
    faceW: number,
    faceH: number,
  ): { gazeX: number; gazeY: number; open: number } {
    const left = Math.max(0, Math.floor((faceX - faceW * 0.38) * width))
    const right = Math.min(width - 1, Math.floor((faceX + faceW * 0.38) * width))
    const top = Math.max(0, Math.floor((faceY - faceH * 0.28) * height))
    const bottom = Math.min(height - 1, Math.floor((faceY - faceH * 0.02) * height))
    if (right - left < 4 || bottom - top < 2) {
      return { gazeX: faceX, gazeY: faceY, open: 0.7 }
    }

    const samples: number[] = []
    let darkX = 0
    let darkY = 0
    let darkN = 0
    let openSum = 0
    let count = 0
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const value = lumaAt(data, (y * width + x) * 4)
        samples.push(value)
        openSum += value
        count += 1
        if (value < 70) {
          darkX += x
          darkY += y
          darkN += 1
        }
      }
    }

    const open = clamp(mean(samples) / 160)
    if (darkN < 4) {
      return { gazeX: clamp(faceX), gazeY: clamp(faceY - 0.04), open }
    }
    return {
      gazeX: clamp(darkX / darkN / width),
      gazeY: clamp(darkY / darkN / height),
      open: clamp(open + (openSum / count > 40 ? 0.1 : 0)),
    }
  }
}

export function emptyVision(): VisionSignals {
  return { ...EMPTY }
}
