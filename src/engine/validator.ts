import { contributionLine } from './fusion'
import { CHANNEL_LABELS, STALE_MS, type ChannelSnapshot, type RankedIntent, type ValidationResult } from './types'

export function buildReasoningCard(
  ranked: RankedIntent,
  channels: ChannelSnapshot[],
  equation: string,
  now: number,
): ValidationResult['card'] {
  const live = channels.filter((channel) => channel.enabled && channel.mode !== 'off')
  const mechanismParts = live.map((channel) => {
    const age = Math.max(0, now - channel.updatedAt)
    return `${CHANNEL_LABELS[channel.id]} [${channel.sourceLabel}] quality=${channel.quality.toFixed(2)} age=${age}ms · ${channel.summary}`
  })

  const derivation = [
    equation,
    contributionLine(ranked),
    `prior=${(ranked.intent.prior && Object.values(ranked.intent.prior)[0]) ?? 0} confidence=${ranked.confidence.toFixed(3)}`,
  ].join(' | ')

  const falsification = [
    `Abort if confidence falls below 0.42 (now ${ranked.confidence.toFixed(3)}).`,
    `Abort if every contributing channel is older than ${STALE_MS}ms.`,
    ranked.intent.risk === 'high'
      ? 'High-consequence intents cannot auto-execute; missing human Approve is a fail-closed abort.'
      : 'Safe intents still abort when the validator finds no physical signal origin.',
    'Contradictory directional evidence (voice vs gaze) invalidates a zone-locked intent.',
  ].join(' ')

  return {
    intentId: ranked.intent.id,
    title: ranked.intent.title,
    mechanism: mechanismParts.join(' || ') || 'No enabled sensor channel is producing a signal.',
    derivation,
    falsification,
    liveValues: {
      confidence: Number(ranked.confidence.toFixed(3)),
      sources: ranked.sources.join(', ') || 'none',
      risk: ranked.intent.risk,
      channels: live.length,
    },
  }
}

export function validateIntent(
  ranked: RankedIntent | undefined,
  channels: ChannelSnapshot[],
  equation: string,
  now: number,
): ValidationResult {
  if (!ranked) {
    return {
      ok: false,
      reasons: ['No ranked intent is available to validate.'],
      card: {
        intentId: 'none',
        title: 'No intent',
        mechanism: 'No signal mechanism is active.',
        derivation: equation,
        falsification: 'Absence of a candidate intent is itself a fail-closed hold.',
        liveValues: { confidence: 0 },
      },
    }
  }

  const card = buildReasoningCard(ranked, channels, equation, now)
  const reasons: string[] = []
  const live = channels.filter((channel) => channel.enabled && channel.mode !== 'off')

  if (live.length === 0) {
    reasons.push('No enabled sensor channel can ground the intent in a physical mechanism.')
  }

  const fresh = live.filter((channel) => now - channel.updatedAt <= STALE_MS)
  if (live.length > 0 && fresh.length === 0) {
    reasons.push('All contributing channels are stale.')
  }

  if (ranked.sources.length === 0 && ranked.confidence < 0.5) {
    reasons.push('No channel hint supports this intent above the contribution floor.')
  }

  if (!card.mechanism || !card.derivation || !card.falsification) {
    reasons.push('First-principles card is incomplete.')
  }

  const gaze = live.find((channel) => channel.id === 'gaze')
  const voice = live.find((channel) => channel.id === 'voice')
  if (gaze && voice) {
    const gazeDir = gaze.features.gazeX ?? 0.5
    const spoken = (voice.text ?? '').toLowerCase()
    if (spoken.includes('left') && gazeDir > 0.7) {
      reasons.push('Voice said left while gaze is locked right.')
    }
    if (spoken.includes('right') && gazeDir < 0.3) {
      reasons.push('Voice said right while gaze is locked left.')
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    card,
  }
}
