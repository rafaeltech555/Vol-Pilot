import { describe, expect, it } from 'vitest'
import { needsCorsFallback } from '../../src/core/cors-fallback'

const PAGE_ORIGIN = 'https://example.com'

describe('needsCorsFallback', () => {
  it('does not fallback for empty src (MSE not yet set)', () => {
    expect(needsCorsFallback('', null, PAGE_ORIGIN)).toBe(false)
    expect(needsCorsFallback(null, null, PAGE_ORIGIN)).toBe(false)
    expect(needsCorsFallback(undefined, null, PAGE_ORIGIN)).toBe(false)
  })

  it('does not fallback for blob: src', () => {
    expect(needsCorsFallback('blob:https://example.com/abc-123', null, PAGE_ORIGIN)).toBe(false)
  })

  it('does not fallback for data: src', () => {
    expect(needsCorsFallback('data:video/mp4;base64,AAAA', null, PAGE_ORIGIN)).toBe(false)
  })

  it('does not fallback for same-origin http(s) src', () => {
    expect(needsCorsFallback('https://example.com/video.mp4', null, PAGE_ORIGIN)).toBe(false)
  })

  it('falls back for cross-origin http(s) src without crossOrigin attribute', () => {
    expect(needsCorsFallback('https://cdn.other.com/video.mp4', null, PAGE_ORIGIN)).toBe(true)
  })

  it('does not fallback for cross-origin src when crossOrigin attribute is set', () => {
    expect(needsCorsFallback('https://cdn.other.com/video.mp4', 'anonymous', PAGE_ORIGIN)).toBe(false)
  })

  it('does not fallback for relative same-origin src', () => {
    expect(needsCorsFallback('/media/video.mp4', null, PAGE_ORIGIN)).toBe(false)
  })

  it('does not fallback for unparsable src', () => {
    expect(needsCorsFallback('   ', null, PAGE_ORIGIN)).toBe(false)
  })
})
