import { describe, expect, it } from 'vitest'
import { adapterFor, type SiteAdapter } from '../../src/sites/adapter'

function fakeAdapter(hostSuffix: string): SiteAdapter {
  return {
    hostSuffix,
    watchAds: () => () => {},
  }
}

describe('adapterFor', () => {
  const gamer = fakeAdapter('ani.gamer.com.tw')
  const adapters = [gamer]

  it('matches an exact hostname', () => {
    expect(adapterFor('ani.gamer.com.tw', adapters)).toBe(gamer)
  })

  it('matches a subdomain of the hostSuffix', () => {
    expect(adapterFor('m.ani.gamer.com.tw', adapters)).toBe(gamer)
  })

  it('does not match an unrelated hostname', () => {
    expect(adapterFor('youtube.com', adapters)).toBeNull()
  })

  it('does not match a hostname that merely ends with the suffix as a substring (not a subdomain)', () => {
    expect(adapterFor('evilani.gamer.com.tw', adapters)).toBeNull()
  })

  it('returns null when the adapter list is empty', () => {
    expect(adapterFor('ani.gamer.com.tw', [])).toBeNull()
  })
})
