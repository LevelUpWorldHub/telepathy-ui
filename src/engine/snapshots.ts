import { intentsForContext } from './catalog'
import { clamp, sourceLabel } from './math'
import type {
  BciState,
  CaptureMode,
  ChannelId,
  ChannelSnapshot,
  ContextId,
  IntentHint,
  KeyboardFeatures,
  PointerFeatures,
  VisionSignals,
  VoiceState,
  Zone,
} from './types'

const ZONE_INTENT: Record<ContextId, Record<Zone, string>> = {
  engineering: {
    left: 'review-pr',
    center: 'run-local-build',
    right: 'open-failing-test',
    up: 'jump-error',
    dwell: 'open-failing-test',
  },
  trading: {
    left: 'open-watchlist',
    center: 'refresh-blotter',
    right: 'inspect-risk',
    up: 'inspect-risk',
    dwell: 'refresh-blotter',
  },
  writing: {
    left: 'open-draft',
    center: 'summarize-selection',
    right: 'insert-heading',
    up: 'save-doc',
    dwell: 'open-draft',
  },
  homelab: {
    left: 'switch-mac',
    center: 'check-nodes',
    right: 'switch-windows',
    up: 'sync-notes',
    dwell: 'check-nodes',
  },
  pitch: {
    left: 'show-fusion',
    center: 'advance-pitch',
    right: 'show-safety',
    up: 'show-deploy',
    dwell: 'advance-pitch',
  },
}

function hint(intentId: string, score: number): IntentHint {
  return { intentId, score: clamp(score) }
}

function topSafeIntent(context: ContextId): string {
  const intents = intentsForContext(context).filter((intent) => intent.risk === 'safe')
  return intents[0]?.id ?? intentsForContext(context)[0]?.id ?? 'run-local-build'
}

function highIntent(context: ContextId): string | undefined {
  return intentsForContext(context).find((intent) => intent.risk === 'high')?.id
}

export interface SnapshotInput {
  now: number
  context: ContextId
  modes: Record<ChannelId, CaptureMode>
  enabled: Record<ChannelId, boolean>
  keyboard: KeyboardFeatures
  pointer: PointerFeatures
  vision: VisionSignals
  voice: VoiceState
  bci: BciState
}

function base(
  id: ChannelId,
  input: SnapshotInput,
  quality: number,
  features: Record<string, number>,
  hints: IntentHint[],
  summary: string,
  text?: string,
): ChannelSnapshot {
  const mode = input.enabled[id] ? input.modes[id] : 'off'
  return {
    id,
    enabled: input.enabled[id] && mode !== 'off',
    mode,
    sourceLabel: sourceLabel(mode),
    quality: mode === 'off' ? 0 : clamp(quality),
    features,
    text,
    hints,
    summary,
    updatedAt: input.now,
  }
}

export function buildSnapshots(input: SnapshotInput): ChannelSnapshot[] {
  const zoneIntent = ZONE_INTENT[input.context][input.vision.zone]
  const safe = topSafeIntent(input.context)
  const high = highIntent(input.context)
  const spoken = input.voice.transcript || input.voice.lastCommand

  const keyboardHints: IntentHint[] = [
    hint(safe, 0.35 + input.keyboard.flow * 0.5),
    hint(zoneIntent, 0.25 + input.keyboard.momentum * 0.4),
  ]
  if (input.keyboard.chords > 0) keyboardHints.push(hint('review-pr', 0.42))
  if (high && input.keyboard.flow > 0.82) keyboardHints.push(hint(high, 0.28))

  const handHints: IntentHint[] = [
    hint(zoneIntent, input.vision.handPresent ? 0.55 : 0.2),
    hint(safe, input.vision.gesture === 'dwell' || input.vision.gesture === 'pinch' ? 0.7 : 0.28),
  ]
  if (input.vision.gesture === 'swipe-left') handHints.push(hint(ZONE_INTENT[input.context].left, 0.74))
  if (input.vision.gesture === 'swipe-right') handHints.push(hint(ZONE_INTENT[input.context].right, 0.74))
  if (input.vision.gesture === 'swipe-up') handHints.push(hint(ZONE_INTENT[input.context].up, 0.7))

  const gazeHints: IntentHint[] = [
    hint(zoneIntent, 0.4 + input.vision.focusStability * 0.45),
    hint(safe, input.vision.zone === 'dwell' ? 0.78 : 0.3),
  ]

  const faceEngagement = clamp(
    (input.vision.facePresent ? 0.45 : 0.1) +
      (1 - Math.abs(input.vision.yaw)) * 0.2 +
      input.vision.eyeOpen * 0.2 +
      input.vision.focusStability * 0.15,
  )
  const faceHints: IntentHint[] = [
    hint(safe, faceEngagement),
    hint(zoneIntent, 0.3 + Math.abs(input.vision.yaw) * 0.2),
  ]
  if (input.vision.pitch < -0.35) faceHints.push(hint(ZONE_INTENT[input.context].up, 0.66))

  const voiceHints: IntentHint[] = intentsForContext(input.context).map((intent) => {
    const haystack = spoken.toLowerCase()
    const hits = intent.keywords.filter((keyword) => haystack.includes(keyword)).length
    const titleHit = haystack.includes(intent.title.toLowerCase()) ? 1 : 0
    return hint(intent.id, hits > 0 || titleHit ? 0.55 + hits * 0.15 + titleHit * 0.2 : 0.08)
  })

  const bciHints: IntentHint[] = [
    hint(safe, 0.3 + input.bci.focus * 0.5),
    hint(zoneIntent, 0.25 + input.bci.dwell * 0.5),
  ]
  if (high && input.bci.spike) bciHints.push(hint(high, 0.62))

  return [
    base(
      'keyboard',
      input,
      0.45 + input.keyboard.flow * 0.5,
      {
        wpm: input.keyboard.wpm,
        burst: input.keyboard.burst,
        pauseMs: input.keyboard.pauseMs,
        chords: input.keyboard.chords,
        momentum: input.keyboard.momentum,
        flow: input.keyboard.flow,
      },
      keyboardHints,
      `${input.keyboard.wpm.toFixed(0)} WPM · burst ${input.keyboard.burst.toFixed(1)} · pause ${Math.round(input.keyboard.pauseMs)}ms · chords ${input.keyboard.chords} · flow ${input.keyboard.flow.toFixed(2)}`,
    ),
    base(
      'hands',
      input,
      0.35 + (input.vision.handPresent ? 0.35 : 0) + input.pointer.micro * 0.25,
      {
        handX: input.vision.handX,
        handY: input.vision.handY,
        pointerVelocity: input.pointer.velocity,
        micro: input.pointer.micro,
        dwellMs: input.vision.dwellMs,
      },
      handHints,
      `${input.vision.gesture} · zone ${input.vision.zone} · pointer ${input.pointer.velocity.toFixed(0)} px/s · micro ${input.pointer.micro.toFixed(2)}`,
    ),
    base(
      'gaze',
      input,
      0.3 + input.vision.focusStability * 0.5 + input.vision.eyeOpen * 0.2,
      {
        gazeX: input.vision.gazeX,
        gazeY: input.vision.gazeY,
        blinkRate: input.vision.blinkRate,
        eyeOpen: input.vision.eyeOpen,
        focusStability: input.vision.focusStability,
        dwellMs: input.vision.dwellMs,
      },
      gazeHints,
      `gaze ${input.vision.gazeX.toFixed(2)},${input.vision.gazeY.toFixed(2)} · blink ${input.vision.blinkRate.toFixed(2)}/s · stability ${input.vision.focusStability.toFixed(2)} · dwell ${Math.round(input.vision.dwellMs)}ms`,
    ),
    base(
      'face',
      input,
      faceEngagement,
      {
        yaw: input.vision.yaw,
        pitch: input.vision.pitch,
        roll: input.vision.roll,
        engagement: faceEngagement,
        faceX: input.vision.faceX,
        faceY: input.vision.faceY,
      },
      faceHints,
      `yaw ${input.vision.yaw.toFixed(2)} · pitch ${input.vision.pitch.toFixed(2)} · roll ${input.vision.roll.toFixed(2)} · engagement ${faceEngagement.toFixed(2)}`,
    ),
    base(
      'voice',
      input,
      input.voice.listening || spoken ? 0.82 : 0.4,
      {
        listening: input.voice.listening ? 1 : 0,
        supported: input.voice.supported ? 1 : 0,
      },
      voiceHints,
      spoken ? `Heard “${spoken}”` : input.voice.supported ? 'Mic idle' : 'Web Speech API unavailable',
      spoken,
    ),
    base(
      'bci',
      input,
      0.35 + input.bci.focus * 0.55,
      {
        focus: input.bci.focus,
        dwell: input.bci.dwell,
        delta: input.bci.bands.delta,
        theta: input.bci.bands.theta,
        alpha: input.bci.bands.alpha,
        beta: input.bci.bands.beta,
        gamma: input.bci.bands.gamma,
        spike: input.bci.spike ? 1 : 0,
      },
      bciHints,
      `focus ${input.bci.focus.toFixed(2)} · dwell ${input.bci.dwell.toFixed(2)} · β ${input.bci.bands.beta.toFixed(2)} · ${input.bci.status}`,
    ),
  ]
}

export function confirmSignal(
  vision: VisionSignals,
  bci: BciState,
  keyboard: KeyboardFeatures,
  voice: VoiceState,
  dwellThreshold = 750,
): boolean {
  return (
    vision.zone === 'dwell' ||
    vision.dwellMs >= dwellThreshold ||
    bci.dwell >= 0.72 ||
    keyboard.flow > 0.78 ||
    Boolean(voice.lastCommand)
  )
}
