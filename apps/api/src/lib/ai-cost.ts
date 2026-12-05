import { loadEnv } from './env.js'

const env = loadEnv()

function toNumber(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function roundUsd(cost: number): number {
  return Math.round(cost * 1_000_000) / 1_000_000
}

export interface AiUsageRecord {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  promptCacheHitTokens: number
  promptCacheMissTokens: number
  costUsd: number
}

export function computeAiUsage(usage: unknown): AiUsageRecord | null {
  if (!usage || typeof usage !== 'object') return null
  const raw = usage as Record<string, unknown>
  const promptTokens = toNumber(raw.prompt_tokens)
  const completionTokens = toNumber(raw.completion_tokens)
  if (promptTokens === 0 && completionTokens === 0) return null
  const promptDetails = raw.prompt_tokens_details as {
    cached_tokens?: unknown
    cache_write_tokens?: unknown
  } | null | undefined
  const cachedTokens = promptDetails?.cached_tokens
  // Some OpenAI-compatible providers report cache counts as top-level fields.
  const promptCacheHitTokens = toNumber(cachedTokens ?? raw.prompt_cache_hit_tokens)
  const promptCacheMissTokens = cachedTokens == null && raw.prompt_cache_miss_tokens !== undefined
    ? toNumber(raw.prompt_cache_miss_tokens)
    : Math.max(0, promptTokens - promptCacheHitTokens)
  const cacheWriteTokens = Math.min(toNumber(promptDetails?.cache_write_tokens), promptCacheMissTokens)
  // OpenAI's default 30-minute cache writes cost 25% more than ordinary input.
  const costUsd = roundUsd(
    ((promptCacheMissTokens + cacheWriteTokens * 0.25) / 1_000_000) * env.aiInputPricePerM
    + (promptCacheHitTokens / 1_000_000) * env.aiInputCacheHitPricePerM
    + (completionTokens / 1_000_000) * env.aiOutputPricePerM,
  )
  return {
    promptTokens,
    completionTokens,
    totalTokens: toNumber(raw.total_tokens) || promptTokens + completionTokens,
    promptCacheHitTokens,
    promptCacheMissTokens,
    costUsd,
  }
}
