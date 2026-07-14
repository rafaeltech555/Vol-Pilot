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
