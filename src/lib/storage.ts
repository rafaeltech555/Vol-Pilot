/**
 * chrome.storage.sync 封裝：每站音量值存取。key 格式見 core/settings.ts siteKey()。
 */

import { clampPercent, DEFAULT_PERCENT, siteKey } from '../core/settings'

export async function getSitePercent(hostname: string): Promise<number> {
  const key = siteKey(hostname)
  const result = await chrome.storage.sync.get(key)
  const value = result[key]
  return typeof value === 'number' ? clampPercent(value) : DEFAULT_PERCENT
}

export async function setSitePercent(hostname: string, percent: number): Promise<void> {
  const key = siteKey(hostname)
  await chrome.storage.sync.set({ [key]: clampPercent(percent) })
}
