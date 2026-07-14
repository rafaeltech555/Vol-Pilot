/**
 * 音量設定純函式：clamp 與 storage key 組成。無 chrome/DOM 依賴。
 */

export const MIN_PERCENT = 0
export const MAX_PERCENT = 400
export const DEFAULT_PERCENT = 100

export function clampPercent(n: number): number {
  if (Number.isNaN(n)) return DEFAULT_PERCENT
  return Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, n))
}

export function siteKey(hostname: string): string {
  return `site:${hostname}`
}
