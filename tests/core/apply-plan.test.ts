import { describe, expect, it } from 'vitest'
import { canAdoptSource, planApply } from '../../src/core/apply-plan'

const PAGE_ORIGIN = 'https://www.threads.com'
const SAME_ORIGIN = { currentSrc: 'https://www.threads.com/v.mp4', crossOrigin: null }
const CROSS_ORIGIN = { currentSrc: 'https://scontent.cdninstagram.com/v.mp4', crossOrigin: null }
const EMPTY_SRC = { currentSrc: '', crossOrigin: null }
const BLOB_SRC = { currentSrc: 'blob:https://www.threads.com/abc-123', crossOrigin: null }

function plan(over: Partial<Parameters<typeof planApply>[0]> = {}) {
  return planApply({
    effectivePercent: 100,
    adopted: false,
    contextRunning: true,
    src: SAME_ORIGIN,
    pageOrigin: PAGE_ORIGIN,
    ...over,
  })
}

describe('planApply', () => {
  describe('未接管且 ≤100%：一律只碰 el.volume，永不接管', () => {
    it('100% 走 element 模式', () => {
      expect(plan({ effectivePercent: 100 })).toEqual({ mode: 'element', volume: 1 })
    })

    it('50% 走 element 模式', () => {
      expect(plan({ effectivePercent: 50 })).toEqual({ mode: 'element', volume: 0.5 })
    })

    it('0%（靜音）走 element 模式', () => {
      expect(plan({ effectivePercent: 0 })).toEqual({ mode: 'element', volume: 0 })
    })

    // 根因 1 的核心保護：空 src 的元素（Threads/IG 插入當下）在 ≤100% 時完全不會被接管，
    // 因此站方稍後填入跨源 src 也不會 CORS-tainted。
    it('空 src 在 ≤100% 時不接管', () => {
      expect(plan({ effectivePercent: 100, src: EMPTY_SRC })).toEqual({ mode: 'element', volume: 1 })
    })
  })

  describe('未接管且 >100%：需要接管才做得到，接管前先檢查 src', () => {
    it('同源且 src 已確定 → adopt', () => {
      expect(plan({ effectivePercent: 150, src: SAME_ORIGIN })).toEqual({ mode: 'adopt', gain: 1.5 })
    })

    it('blob: src → adopt', () => {
      expect(plan({ effectivePercent: 200, src: BLOB_SRC })).toEqual({ mode: 'adopt', gain: 2 })
    })

    // 根因 1：src 還沒設定就接管，正是 Threads/IG 永久靜音的原因，此時一律不接管。
    it('空 src → 不接管，維持 100% capped', () => {
      expect(plan({ effectivePercent: 150, src: EMPTY_SRC })).toEqual({ mode: 'capped', volume: 1 })
    })

    it('跨源且無 crossOrigin → 不接管，維持 100% capped', () => {
      expect(plan({ effectivePercent: 150, src: CROSS_ORIGIN })).toEqual({ mode: 'capped', volume: 1 })
    })

    it('跨源但已宣告 crossOrigin → adopt', () => {
      const src = { currentSrc: 'https://scontent.cdninstagram.com/v.mp4', crossOrigin: 'anonymous' }
      expect(plan({ effectivePercent: 150, src })).toEqual({ mode: 'adopt', gain: 1.5 })
    })

    // 根因 2：AudioContext 未 running 時接管 = 接進死掉的圖，且不可逆。
    it('AudioContext 尚未 running → 不接管，維持 100% capped', () => {
      expect(plan({ effectivePercent: 150, contextRunning: false })).toEqual({ mode: 'capped', volume: 1 })
    })
  })

  describe('已接管：一律走 GainNode', () => {
    it('>100% 用 gain', () => {
      expect(plan({ effectivePercent: 250, adopted: true })).toEqual({ mode: 'gain', gain: 2.5 })
    })

    it('回到 100% 仍用 gain（已接管不可逆）', () => {
      expect(plan({ effectivePercent: 100, adopted: true })).toEqual({ mode: 'gain', gain: 1 })
    })

    it('靜音用 gain 0', () => {
      expect(plan({ effectivePercent: 0, adopted: true })).toEqual({ mode: 'gain', gain: 0 })
    })

    it('已接管時不受 src 影響', () => {
      expect(plan({ effectivePercent: 150, adopted: true, src: CROSS_ORIGIN })).toEqual({
        mode: 'gain',
        gain: 1.5,
      })
    })
  })
})

describe('canAdoptSource', () => {
  it('src 未確定不可接管', () => {
    expect(canAdoptSource(EMPTY_SRC, PAGE_ORIGIN)).toBe(false)
  })

  it('跨源且無 crossOrigin 不可接管', () => {
    expect(canAdoptSource(CROSS_ORIGIN, PAGE_ORIGIN)).toBe(false)
  })

  it('同源可接管', () => {
    expect(canAdoptSource(SAME_ORIGIN, PAGE_ORIGIN)).toBe(true)
  })

  it('blob: 可接管', () => {
    expect(canAdoptSource(BLOB_SRC, PAGE_ORIGIN)).toBe(true)
  })
})
