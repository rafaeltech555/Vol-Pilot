import { describe, expect, it } from 'vitest'
import { decideTabMute } from '../../src/core/tab-mute'

const selfId = 'self-extension-id'

describe('decideTabMute', () => {
  it('mutes when an ad is playing and the tab is not currently muted', () => {
    expect(decideTabMute(true, undefined, selfId)).toBe('mute')
    expect(decideTabMute(true, { muted: false }, selfId)).toBe('mute')
  })

  it('does nothing when an ad is playing but the tab is already muted (any owner)', () => {
    expect(decideTabMute(true, { muted: true, extensionId: selfId }, selfId)).toBe('none')
    expect(decideTabMute(true, { muted: true, extensionId: 'other-extension' }, selfId)).toBe('none')
    expect(decideTabMute(true, { muted: true }, selfId)).toBe('none')
  })

  it('unmutes when the ad ends and this extension caused the mute', () => {
    expect(decideTabMute(false, { muted: true, extensionId: selfId }, selfId)).toBe('unmute')
  })

  it('does nothing when the ad ends but the tab was not muted', () => {
    expect(decideTabMute(false, undefined, selfId)).toBe('none')
    expect(decideTabMute(false, { muted: false }, selfId)).toBe('none')
  })

  it('does nothing when the ad ends but muted by someone else (e.g. user manually muted)', () => {
    expect(decideTabMute(false, { muted: true, extensionId: 'other-extension' }, selfId)).toBe('none')
    expect(decideTabMute(false, { muted: true }, selfId)).toBe('none')
  })
})
