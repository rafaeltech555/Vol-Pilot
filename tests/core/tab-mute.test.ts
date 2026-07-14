import { describe, expect, it } from 'vitest'
import { decideTabMute } from '../../src/core/tab-mute'
import type { BackgroundMsg, TabAudioState } from '../../src/core/messages'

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

describe('BackgroundMsg contract', () => {
  it('accepts the optional adStateChanged field (compile-level check)', () => {
    const state: TabAudioState = {
      hostname: 'ani.gamer.com.tw',
      percent: 100,
      muted: false,
      adMuted: true,
      fallback: false,
      mediaCount: 1,
    }
    // 帶與不帶 adStateChanged 皆需通過型別檢查（可選欄位，合約擴充不改既有欄位）
    const withFlag: BackgroundMsg = { kind: 'state', state, adStateChanged: true }
    const withoutFlag: BackgroundMsg = { kind: 'state', state }
    expect(withFlag.adStateChanged).toBe(true)
    expect(withoutFlag.adStateChanged).toBeUndefined()
  })
})
