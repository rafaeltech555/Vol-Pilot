// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gamerAniAdapter } from '../../src/sites/gamer-ani'

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures')

function loadFixture(name: string): string {
  return readFileSync(path.join(FIXTURES_DIR, name), 'utf-8')
}

const AD_HTML = loadFixture('gamer-ani-ad.html')
const NORMAL_HTML = loadFixture('gamer-ani-normal.html')
const DEBOUNCE_MS = 300

// MutationObserver callbacks run as a microtask after the DOM mutation, which fake
// timers (macrotask-based) do not advance on their own; flush the microtask queue
// before advancing timers so the observer callback has a chance to schedule its timer.
function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => queueMicrotask(() => queueMicrotask(resolve)))
}

describe('gamerAniAdapter', () => {
  let unwatch: (() => void) | undefined

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    unwatch?.()
    unwatch = undefined
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('has the researched hostSuffix', () => {
    expect(gamerAniAdapter.hostSuffix).toBe('ani.gamer.com.tw')
  })

  it('judges the ad fixture as ad-playing', () => {
    document.body.innerHTML = AD_HTML
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('judges the normal (non-ad) fixture as not ad-playing', () => {
    document.body.innerHTML = NORMAL_HTML
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('fires onChange exactly once when the ad classes flip to normal', async () => {
    document.body.innerHTML = AD_HTML
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(true)

    const root = document.getElementById('ani_video')
    expect(root).not.toBeNull()
    root!.setAttribute('class', 'video-js vjs-default-skin')

    await flushMicrotasks()
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('does not fire onChange again for mutations that do not change the ad state', async () => {
    document.body.innerHTML = AD_HTML
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)
    expect(onChange).toHaveBeenCalledTimes(1)

    const root = document.getElementById('ani_video')!
    // Still ad-playing (vjs-ad-playing stays), just a cosmetic class change.
    root.setAttribute(
      'class',
      'video-js vjs-default-skin vjs-anigamer-m3u8-ad-playing vjs-anigamer-ad-playing vjs-ad-playing vjs-fullscreen',
    )
    await flushMicrotasks()
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('starts watching once #ani_video appears later in the DOM', async () => {
    document.body.innerHTML = '<div id="video-container"></div>'
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)
    expect(onChange).not.toHaveBeenCalled()

    // Insert the fixture's #ani_video node directly (not nested inside another
    // #video-container) so there is only ever one #ani_video in the document,
    // simulating video.js creating the player element after adapter start.
    const doc = new DOMParser().parseFromString(AD_HTML, 'text/html')
    const ani = doc.getElementById('ani_video')!
    document.body.appendChild(document.importNode(ani, true))

    await flushMicrotasks()
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('stops the appear-observer when unwatch is called before #ani_video ever appears', async () => {
    document.body.innerHTML = '<div id="video-container"></div>'
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    unwatch()
    unwatch = undefined

    // player 之後才出現：appearObserver 已被 unwatch 清掉，不得開始監看、不得回呼。
    const doc = new DOMParser().parseFromString(AD_HTML, 'text/html')
    const ani = doc.getElementById('ani_video')!
    document.body.appendChild(document.importNode(ani, true))

    await flushMicrotasks()
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('stops observing after unwatch is called', async () => {
    document.body.innerHTML = AD_HTML
    const onChange = vi.fn()

    unwatch = gamerAniAdapter.watchAds(onChange)
    vi.advanceTimersByTime(DEBOUNCE_MS)
    expect(onChange).toHaveBeenCalledTimes(1)

    unwatch()
    unwatch = undefined

    const root = document.getElementById('ani_video')!
    root.setAttribute('class', 'video-js vjs-default-skin')
    await flushMicrotasks()
    vi.advanceTimersByTime(DEBOUNCE_MS)

    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
