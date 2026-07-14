// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { trackMedia } from '../../src/content/media-tracker'

function waitForMutations(): Promise<void> {
  // MutationObserver callbacks run as a microtask after the DOM mutation.
  return new Promise((resolve) => queueMicrotask(() => queueMicrotask(resolve)))
}

describe('trackMedia', () => {
  let stop: (() => void) | undefined

  afterEach(() => {
    stop?.()
    stop = undefined
    document.body.innerHTML = ''
  })

  it('reports media elements already present at scan time', () => {
    document.body.innerHTML = '<video id="v1"></video><audio id="a1"></audio><div></div>'
    const onMedia = vi.fn()

    stop = trackMedia(document, onMedia)

    expect(onMedia).toHaveBeenCalledTimes(2)
    const seenIds = onMedia.mock.calls.map(([el]) => (el as HTMLMediaElement).id).sort()
    expect(seenIds).toEqual(['a1', 'v1'])
  })

  it('reports a video element inserted directly', async () => {
    const onMedia = vi.fn()
    stop = trackMedia(document, onMedia)
    expect(onMedia).not.toHaveBeenCalled()

    const video = document.createElement('video')
    video.id = 'dynamic'
    document.body.appendChild(video)

    await waitForMutations()

    expect(onMedia).toHaveBeenCalledTimes(1)
    expect((onMedia.mock.calls[0][0] as HTMLMediaElement).id).toBe('dynamic')
  })

  it('reports a media element nested inside an inserted subtree', async () => {
    const onMedia = vi.fn()
    stop = trackMedia(document, onMedia)

    const wrapper = document.createElement('div')
    const video = document.createElement('video')
    video.id = 'nested'
    wrapper.appendChild(video)
    document.body.appendChild(wrapper)

    await waitForMutations()

    expect(onMedia).toHaveBeenCalledTimes(1)
    expect((onMedia.mock.calls[0][0] as HTMLMediaElement).id).toBe('nested')
  })

  it('does not report the same element twice', async () => {
    document.body.innerHTML = '<video id="v1"></video>'
    const onMedia = vi.fn()
    stop = trackMedia(document, onMedia)
    expect(onMedia).toHaveBeenCalledTimes(1)

    // Unrelated mutation elsewhere should not re-trigger the already-seen element.
    const div = document.createElement('div')
    document.body.appendChild(div)
    await waitForMutations()

    expect(onMedia).toHaveBeenCalledTimes(1)
  })

  it('stops observing after the returned stop function is called', async () => {
    const onMedia = vi.fn()
    stop = trackMedia(document, onMedia)
    stop()

    const video = document.createElement('video')
    document.body.appendChild(video)
    await waitForMutations()

    expect(onMedia).not.toHaveBeenCalled()
  })
})
