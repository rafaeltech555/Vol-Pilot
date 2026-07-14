import { describe, expect, it } from 'vitest'
import { DEFAULT_PERCENT, clampPercent, siteKey } from '../../src/core/settings'

describe('clampPercent', () => {
  it('keeps in-range values unchanged', () => {
    expect(clampPercent(150)).toBe(150)
  })

  it('clamps above 400 to 400', () => {
    expect(clampPercent(500)).toBe(400)
  })

  it('clamps negative values to 0', () => {
    expect(clampPercent(-10)).toBe(0)
  })

  it('falls back to DEFAULT_PERCENT for NaN', () => {
    expect(clampPercent(Number.NaN)).toBe(DEFAULT_PERCENT)
  })

  it('boundary values pass through', () => {
    expect(clampPercent(0)).toBe(0)
    expect(clampPercent(400)).toBe(400)
  })
})

describe('siteKey', () => {
  it('prefixes hostname with site:', () => {
    expect(siteKey('example.com')).toBe('site:example.com')
  })

  it('keeps subdomains distinct', () => {
    expect(siteKey('ani.gamer.com.tw')).toBe('site:ani.gamer.com.tw')
    expect(siteKey('gamer.com.tw')).not.toBe(siteKey('ani.gamer.com.tw'))
  })
})
