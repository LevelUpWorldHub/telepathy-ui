import { classifyIntent, type PolicyClass, type PolicyMode } from './controlPanel'
import {
  HOLD_THRESHOLD,
  SAFE_AUTO_THRESHOLD,
  type PolicyResult,
  type RankedIntent,
  type ValidationResult,
} from './types'

const HIGH_CONSEQUENCE = new Set([
  'deploy-staging',
  'merge-pr',
  'send-desk-message',
  'execute-trade',
])

export function isHighConsequence(intentId: string, risk: RankedIntent['intent']['risk']): boolean {
  return risk === 'high' || HIGH_CONSEQUENCE.has(intentId)
}

export function evaluatePolicy(
  ranked: RankedIntent | undefined,
  validation: ValidationResult,
  confirmSignal: boolean,
  thresholds: { auto: number; hold: number } = { auto: SAFE_AUTO_THRESHOLD, hold: HOLD_THRESHOLD },
  matrix?: Partial<Record<PolicyClass, PolicyMode>>,
): PolicyResult {
  if (!ranked) {
    return {
      decision: 'hold',
      reason: 'No candidate intent is available.',
      threshold: thresholds.auto,
    }
  }

  if (!validation.ok) {
    return {
      decision: 'abort',
      reason: validation.reasons[0] ?? 'Validator failed closed.',
      threshold: thresholds.auto,
    }
  }

  const policyClass = classifyIntent(ranked.intent)
  const mode = matrix?.[policyClass]
  if (mode === 'blocked') {
    return {
      decision: 'abort',
      reason: `${policyClass} actions are blocked by the fail-closed policy matrix.`,
      threshold: thresholds.auto,
    }
  }

  if (mode === 'confirm' || (!mode && isHighConsequence(ranked.intent.id, ranked.intent.risk))) {
    return {
      decision: 'gate',
      reason: mode === 'confirm'
        ? `${policyClass} actions require explicit human Approve or Abort.`
        : 'High-consequence intent requires explicit human Approve or Abort.',
      threshold: thresholds.auto,
    }
  }

  if (ranked.confidence < thresholds.hold) {
    return {
      decision: 'hold',
      reason: `Confidence ${ranked.confidence.toFixed(2)} is below the hold floor ${thresholds.hold}.`,
      threshold: thresholds.auto,
    }
  }

  if (ranked.confidence >= thresholds.auto && confirmSignal) {
    return {
      decision: 'auto',
      reason: 'Safe read/navigation intent crossed threshold with a confirm signal.',
      threshold: thresholds.auto,
    }
  }

  return {
    decision: 'hold',
    reason: confirmSignal
      ? `Safe intent is waiting for confidence ${thresholds.auto}.`
      : 'Safe intent needs dwell, voice, or keyboard confirm before auto-execution.',
    threshold: thresholds.auto,
  }
}
