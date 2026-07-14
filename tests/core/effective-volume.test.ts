import { describe, expect, it } from 'vitest'
import { effectivePercent } from '../../src/core/effective-volume'

describe('effectivePercent', () => {
  it('returns percent when not muted and not adMuted', () => {
    expect(effectivePercent({ percent: 150, muted: false, adMuted: false })).toBe(150)
  })

  it('returns 0 when muted, regardless of percent', () => {
    expect(effectivePercent({ percent: 200, muted: true, adMuted: false })).toBe(0)
  })

  it('returns 0 when adMuted, regardless of percent', () => {
    expect(effectivePercent({ percent: 200, muted: false, adMuted: true })).toBe(0)
  })

  it('returns 0 when both muted and adMuted', () => {
    expect(effectivePercent({ percent: 200, muted: true, adMuted: true })).toBe(0)
  })
})
