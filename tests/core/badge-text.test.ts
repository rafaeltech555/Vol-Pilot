import { describe, expect, it } from 'vitest'
import { badgeText } from '../../src/core/badge-text'
import type { TabAudioState } from '../../src/core/messages'

function state(overrides: Partial<TabAudioState> = {}): TabAudioState {
  return {
    hostname: 'example.com',
    percent: 100,
    muted: false,
    adMuted: false,
    fallback: false,
    mediaCount: 1,
    ...overrides,
  }
}

describe('badgeText', () => {
  it('returns empty string when no media detected', () => {
    expect(badgeText(state({ mediaCount: 0, percent: 150 }))).toBe('')
  })

  it('returns AD when adMuted, taking priority over muted', () => {
    expect(badgeText(state({ adMuted: true, muted: true }))).toBe('AD')
  })

  it('returns muted glyph when muted and not adMuted', () => {
    expect(badgeText(state({ muted: true }))).toBe('✕')
  })

  it('returns the percent as a string otherwise', () => {
    expect(badgeText(state({ percent: 40 }))).toBe('40')
  })

  it('shows 400 for the max percent', () => {
    expect(badgeText(state({ percent: 400 }))).toBe('400')
  })
})
