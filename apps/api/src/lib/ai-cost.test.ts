import { describe, expect, it } from 'vitest'
import { computeAiUsage } from './ai-cost.js'

describe('computeAiUsage', () => {
  it('prices OpenAI cached tokens at the discounted Luna rate', () => {
    const record = computeAiUsage({
      prompt_tokens: 10_000,
      completion_tokens: 1_000,
      total_tokens: 11_000,
      prompt_tokens_details: { cached_tokens: 4_000 },
    })
    expect(record).toEqual({
      promptTokens: 10_000,
      completionTokens: 1_000,
      totalTokens: 11_000,
      promptCacheHitTokens: 4_000,
      promptCacheMissTokens: 6_000,
      costUsd: 0.00114,
    })
  })

  it('accepts top-level cache counts from compatible providers', () => {
    const record = computeAiUsage({
      prompt_tokens: 10_000,
      completion_tokens: 1_000,
      total_tokens: 11_000,
      prompt_cache_hit_tokens: 4_000,
      prompt_cache_miss_tokens: 6_000,
    })
    expect(record).not.toBeNull()
    expect(record?.promptCacheHitTokens).toBe(4_000)
    expect(record?.promptCacheMissTokens).toBe(6_000)
    expect(record?.costUsd).toBe(0.00114)
  })

  it('adds the short-lived cache write surcharge without counting the tokens twice', () => {
    const record = computeAiUsage({
      prompt_tokens: 10_000,
      completion_tokens: 1_000,
      prompt_tokens_details: { cached_tokens: 4_000, cache_write_tokens: 2_000 },
    })
    expect(record?.promptCacheMissTokens).toBe(6_000)
    expect(record?.costUsd).toBe(0.00119)
  })

  it('falls back to pricing the whole prompt at the standard rate when cache fields are absent', () => {
    const record = computeAiUsage({ prompt_tokens: 500, completion_tokens: 100, total_tokens: 600 })
    expect(record?.promptCacheHitTokens).toBe(0)
    expect(record?.promptCacheMissTokens).toBe(500)
    expect(record?.costUsd).toBe(0.0001)
  })

  it('returns null for missing or empty usage', () => {
    expect(computeAiUsage(undefined)).toBeNull()
    expect(computeAiUsage(null)).toBeNull()
    expect(computeAiUsage({ prompt_tokens: 0, completion_tokens: 0 })).toBeNull()
  })
})
