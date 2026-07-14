import { describe, expect, it } from 'vitest'
import { gainToPercent, percentToGain } from '../../src/core/volume'

describe('percentToGain', () => {
  it('converts 0% to gain 0', () => {
    expect(percentToGain(0)).toBe(0)
  })

  it('converts 100% to gain 1.0', () => {
    expect(percentToGain(100)).toBe(1.0)
  })

  it('converts 400% to gain 4.0', () => {
    expect(percentToGain(400)).toBe(4.0)
  })

  it('clamps values above 400%', () => {
    expect(percentToGain(500)).toBe(4.0)
  })

  it('clamps negative values to 0', () => {
    expect(percentToGain(-50)).toBe(0)
  })
})

describe('gainToPercent', () => {
  it('converts gain 0 to 0%', () => {
    expect(gainToPercent(0)).toBe(0)
  })

  it('converts gain 1.0 to 100%', () => {
    expect(gainToPercent(1.0)).toBe(100)
  })

  it('converts gain 4.0 to 400%', () => {
    expect(gainToPercent(4.0)).toBe(400)
  })

  it('clamps gain above 4.0', () => {
    expect(gainToPercent(5)).toBe(400)
  })

  it('clamps negative gain to 0', () => {
    expect(gainToPercent(-1)).toBe(0)
  })
})
