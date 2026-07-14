import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSitePercent, setSitePercent } from '../../src/lib/storage'

function createStorageMock() {
  const store: Record<string, unknown> = {}
  return {
    store,
    sync: {
      get: vi.fn(async (key: string) => {
        return key in store ? { [key]: store[key] } : {}
      }),
      set: vi.fn(async (items: Record<string, unknown>) => {
        Object.assign(store, items)
      }),
    },
  }
}

describe('getSitePercent / setSitePercent', () => {
  let sync: ReturnType<typeof createStorageMock>['sync']

  beforeEach(() => {
    const storage = createStorageMock()
    sync = storage.sync
    vi.stubGlobal('chrome', { storage: { sync } })
  })

  it('returns DEFAULT_PERCENT (100) when no value is stored', async () => {
    expect(await getSitePercent('example.com')).toBe(100)
  })

  it('round-trips a stored percent under the site: key', async () => {
    await setSitePercent('example.com', 150)
    expect(await getSitePercent('example.com')).toBe(150)
    expect(sync.set).toHaveBeenCalledWith({ 'site:example.com': 150 })
  })

  it('clamps out-of-range values on write and read', async () => {
    await setSitePercent('example.com', 999)
    expect(await getSitePercent('example.com')).toBe(400)
  })

  it('keeps different hostnames independent', async () => {
    await setSitePercent('a.com', 50)
    await setSitePercent('b.com', 300)
    expect(await getSitePercent('a.com')).toBe(50)
    expect(await getSitePercent('b.com')).toBe(300)
  })
})
