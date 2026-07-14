/**
 * 分頁級靜音（tab mute）決策純函式。無 chrome/DOM 依賴。
 *
 * 背景：Google IMA rewarded 型廣告的聲音來自 GPT 自建 iframe 內獨立的 <video>，
 * 不走主 <video> 元素，content script 的 GainNode 歸零管不到（見
 * docs/research/gamer-ani-ad-dom.md §7.2）。修法是雙保險：既有 gain 歸零照舊，
 * 另外對整個分頁做 chrome.tabs.update({ muted }) 靜音（同檔 §7.3：此 API 與
 * tab.mutedInfo 皆不需要任何權限）。
 *
 * 判斷靠 mutedInfo.extensionId 是否為本擴充套件——無狀態，service worker 重啟不影響：
 * - 廣告靜音中，只在分頁尚未靜音時才動手（避免覆蓋別人已做的靜音判斷、也避免重複呼叫）。
 * - 廣告結束時，只解除「本擴充套件造成」的靜音；使用者手動靜音或其他擴充套件造成的靜音一律不動。
 */

export interface TabMutedInfo {
  muted: boolean
  extensionId?: string
}

export type TabMuteAction = 'mute' | 'unmute' | 'none'

export function decideTabMute(
  adMuted: boolean,
  mutedInfo: TabMutedInfo | undefined,
  selfId: string,
): TabMuteAction {
  if (adMuted) {
    return mutedInfo?.muted ? 'none' : 'mute'
  }
  if (mutedInfo?.muted && mutedInfo.extensionId === selfId) {
    return 'unmute'
  }
  return 'none'
}
