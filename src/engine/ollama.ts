import type { RankedIntent } from './types'

export const DEFAULT_OLLAMA_ENDPOINT = 'http://localhost:11434'

export interface OllamaRankResult {
  ok: boolean
  rankedIds: string[]
  latencyMs: number
  error: string | null
}

function normalizeEndpoint(endpoint: string): string {
  return endpoint.replace(/\/+$/, '')
}

export async function pingOllama(endpoint: string, timeoutMs = 4000): Promise<{ ok: boolean; latencyMs: number; models: string[]; error: string | null }> {
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${normalizeEndpoint(endpoint)}/api/tags`, { method: 'GET', signal: controller.signal })
    const latencyMs = Date.now() - started
    if (!response.ok) {
      return { ok: false, latencyMs, models: [], error: `Ollama HTTP ${response.status}` }
    }
    const body = (await response.json()) as { models?: Array<{ name?: string }> }
    const models = (body.models ?? []).map((item) => item.name ?? '').filter(Boolean)
    return { ok: true, latencyMs, models, error: null }
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      models: [],
      error: error instanceof Error ? error.message : 'Ollama unreachable',
    }
  } finally {
    clearTimeout(timer)
  }
}

export function parseOllamaRanking(text: string, allowed: string[]): string[] {
  const ids = allowed.filter((id) => text.includes(id))
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as { ranking?: Array<{ id?: string }> }
      const fromJson = (parsed.ranking ?? []).map((item) => item.id ?? '').filter((id) => allowed.includes(id))
      if (fromJson.length > 0) return unique(fromJson)
    } catch {
      // Fall through to mention order.
    }
  }
  return unique(ids)
}

function unique(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) === index)
}

export function applyOllamaOrder(local: RankedIntent[], rankedIds: string[]): RankedIntent[] {
  if (rankedIds.length === 0) return local
  const byId = new Map(local.map((item) => [item.intent.id, item]))
  const ordered: RankedIntent[] = []
  rankedIds.forEach((id, index) => {
    const item = byId.get(id)
    if (!item) return
    ordered.push({
      ...item,
      confidence: Math.min(1, item.confidence + (rankedIds.length - index) * 0.01),
    })
    byId.delete(id)
  })
  return [...ordered, ...byId.values()]
}

export async function rankWithOllama(options: {
  endpoint: string
  model: string
  context: string
  query: string
  intents: RankedIntent[]
  timeoutMs?: number
}): Promise<OllamaRankResult> {
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000)
  const allowed = options.intents.map((item) => item.intent.id)
  const prompt = [
    'You rank desktop intents for Telepathy. Return JSON only: {"ranking":[{"id":"..."}]}',
    `Context: ${options.context}`,
    `User command: ${options.query || '(none)'}`,
    `Candidates: ${allowed.join(', ')}`,
  ].join('\n')

  try {
    const response = await fetch(`${normalizeEndpoint(options.endpoint)}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: options.model,
        prompt,
        stream: false,
      }),
    })
    const latencyMs = Date.now() - started
    if (!response.ok) {
      return { ok: false, rankedIds: [], latencyMs, error: `Ollama HTTP ${response.status}` }
    }
    const body = (await response.json()) as { response?: string }
    const rankedIds = parseOllamaRanking(body.response ?? '', allowed)
    if (rankedIds.length === 0) {
      return { ok: false, rankedIds: [], latencyMs, error: 'Ollama returned no usable ranking' }
    }
    return { ok: true, rankedIds, latencyMs, error: null }
  } catch (error) {
    return {
      ok: false,
      rankedIds: [],
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : 'Ollama unreachable',
    }
  } finally {
    clearTimeout(timer)
  }
}
