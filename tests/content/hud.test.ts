// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function importHud() {
  return import('../../src/content/hud')
}

describe('hud', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: null,
    })
  })

  it('mounts to document.body when not in fullscreen', async () => {
    const { show } = await importHud()

    show('100%')

    const el = document.getElementById('vol-pilot-hud')
    expect(el).not.toBeNull()
    expect(el?.parentElement).toBe(document.body)
    expect(el?.textContent).toBe('100%')
  })

  it('mounts to document.fullscreenElement when one is present', async () => {
    const { show } = await importHud()
    const fsEl = document.createElement('div')
    document.body.appendChild(fsEl)
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsEl,
    })

    show('80%')

    const el = document.getElementById('vol-pilot-hud')
    expect(el?.parentElement).toBe(fsEl)
    expect(el?.parentElement).not.toBe(document.body)
  })

  it('fades out and removes itself after the visible timeout', async () => {
    vi.useFakeTimers()
    const { show } = await importHud()

    show('90%')
    expect(document.getElementById('vol-pilot-hud')).not.toBeNull()

    vi.advanceTimersByTime(1000)
    expect(document.getElementById('vol-pilot-hud')?.style.opacity).toBe('0')

    vi.advanceTimersByTime(200)
    expect(document.getElementById('vol-pilot-hud')).toBeNull()
  })

  it('remounts the same HUD node into the new fullscreen element on fullscreenchange', async () => {
    const { show } = await importHud()

    show('50%')
    const el = document.getElementById('vol-pilot-hud')
    expect(el).not.toBeNull()
    expect(el?.parentElement).toBe(document.body)

    // 進入全螢幕：fullscreenElement 指向新元素，dispatch fullscreenchange 後
    // 同一個節點（同 reference，非重建）必須被搬進該元素。
    const fsEl = document.createElement('div')
    document.body.appendChild(fsEl)
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsEl,
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    expect(el?.parentElement).toBe(fsEl)
    expect(document.querySelectorAll('#vol-pilot-hud').length).toBe(1)

    // 退出全螢幕：fullscreenElement 變回 null，HUD 搬回 body。
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: null,
    })
    document.dispatchEvent(new Event('fullscreenchange'))

    expect(el?.parentElement).toBe(document.body)
    expect(document.querySelectorAll('#vol-pilot-hud').length).toBe(1)
  })

  it('revives during fade-out: stale remove timer must not delete the reused node', async () => {
    vi.useFakeTimers()
    const { show } = await importHud()

    show('30%')
    vi.advanceTimersByTime(1000)
    const el = document.getElementById('vol-pilot-hud')
    // 淡出已開始（opacity 0）但節點尚未移除（removeTimer 還有 200ms）。
    expect(el).not.toBeNull()
    expect(el?.style.opacity).toBe('0')

    show('40%')
    expect(document.querySelectorAll('#vol-pilot-hud').length).toBe(1)
    expect(document.getElementById('vol-pilot-hud')).toBe(el)
    expect(el?.style.opacity).toBe('1')
    expect(el?.textContent).toBe('40%')

    // 原本的 removeTimer（本該在 +200ms 到期）不得誤刪節點：
    // 前進到新計時器到期前一刻，節點必須仍在且可見。
    vi.advanceTimersByTime(999)
    expect(document.getElementById('vol-pilot-hud')).toBe(el)
    expect(el?.style.opacity).toBe('1')

    // 新一輪計時器正常走完：淡出 → 移除。
    vi.advanceTimersByTime(1)
    expect(el?.style.opacity).toBe('0')
    vi.advanceTimersByTime(200)
    expect(document.getElementById('vol-pilot-hud')).toBeNull()
  })

  it('repeated calls reuse a single HUD node and reset the timer', async () => {
    vi.useFakeTimers()
    const { show } = await importHud()

    show('10%')
    vi.advanceTimersByTime(700)
    show('20%')
    vi.advanceTimersByTime(700)

    expect(document.querySelectorAll('#vol-pilot-hud').length).toBe(1)
    const el = document.getElementById('vol-pilot-hud')
    expect(el?.textContent).toBe('20%')
    expect(el?.style.opacity).toBe('1')

    // Only the timer started by the second call should still be pending.
    vi.advanceTimersByTime(300)
    expect(document.getElementById('vol-pilot-hud')?.style.opacity).toBe('0')
  })
})
