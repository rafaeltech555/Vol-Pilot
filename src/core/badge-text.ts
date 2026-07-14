/**
 * badge / popup 顯示用的文字純函式。無 chrome/DOM 依賴。
 */

import type { TabAudioState } from './messages'

export function badgeText(state: TabAudioState): string {
  if (state.mediaCount === 0) return ''
  if (state.adMuted) return 'AD'
  if (state.muted) return '✕'
  return String(state.percent)
}
