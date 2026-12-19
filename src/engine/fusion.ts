import { intentsForContext } from './catalog'
import { clamp } from './math'
import {
  CHANNEL_WEIGHTS,
  type ChannelId,
  type ChannelSnapshot,
  type ContextId,
  type FusionResult,
  type IntentDefinition,
  type RankedIntent,
} from './types'

function hintFor(channel: ChannelSnapshot, intentId: string): number {
  const found = channel.hints.find((hint) => hint.intentId === intentId)
  return found ? clamp(found.score) : 0
}

function voiceKeywordBoost(channel: ChannelSnapshot | undefined, intent: IntentDefinition): number {
  if (!channel || channel.id !== 'voice') return 0
  const spoken = channel.text ?? ''
  if (!spoken) return 0
  const haystack = spoken.toLowerCase()
  const hits = intent.keywords.filter((keyword) => haystack.includes(keyword)).length
  if (hits === 0) return 0
  return clamp(0.35 + hits * 0.2)
}

export function fuseIntents(
  context: ContextId,
  channels: ChannelSnapshot[],
  now: number,
  query = '',
  weights: Partial<Record<ChannelId, number>> = CHANNEL_WEIGHTS,
): FusionResult {
  const weightOf = (id: ChannelId) => weights[id] ?? CHANNEL_WEIGHTS[id]
  const active = channels.filter((channel) => channel.enabled && channel.mode !== 'off')
  const denom = active.reduce(
    (sum, channel) => sum + weightOf(channel.id) * clamp(channel.quality),
    0,
  )
  const intents = intentsForContext(context)
  const queryText = query.trim().toLowerCase()

  const ranked: RankedIntent[] = intents.map((intent) => {
    const contributions = active.map((channel) => {
      const hint = Math.max(hintFor(channel, intent.id), voiceKeywordBoost(channel, intent))
      return {
        channel: channel.id,
        weight: weightOf(channel.id),
        hint,
        quality: clamp(channel.quality),
      }
    })

    const weighted =
      denom === 0
        ? 0
        : contributions.reduce(
            (sum, item) => sum + item.weight * item.quality * item.hint,
            0,
          ) / denom

    const prior = intent.prior[context] ?? 0.35
    let confidence = clamp(weighted * 0.78 + prior * 0.22)

    if (queryText) {
      const matches =
        intent.title.toLowerCase().includes(queryText) ||
        intent.keywords.some((keyword) => keyword.includes(queryText) || queryText.includes(keyword))
      confidence = matches ? clamp(confidence + 0.18) : clamp(confidence * 0.55)
    }

    const sources = contributions.filter((item) => item.hint >= 0.2).map((item) => item.channel)

    return { intent, confidence, contributions, sources }
  })

  ranked.sort((a, b) => b.confidence - a.confidence)

  const equation =
    'C(i) = clamp(0.78 * Σ(w_c · q_c · h_c(i)) / Σ(w_c · q_c) + 0.22 · prior_context(i))'

  return {
    ranked,
    equation,
    activeChannels: active.map((channel) => channel.id),
    fusedAt: now,
  }
}

export function contributionLine(ranked: RankedIntent): string {
  if (ranked.contributions.length === 0) return 'No active channels.'
  return ranked.contributions
    .map(
      (item) =>
        `${item.channel}: w=${item.weight.toFixed(2)} q=${item.quality.toFixed(2)} h=${item.hint.toFixed(2)}`,
    )
    .join(' · ')
}

export function channelWeight(id: ChannelId): number {
  return CHANNEL_WEIGHTS[id]
}
