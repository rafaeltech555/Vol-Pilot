/**
 * Vol-Pilot background service worker：收 content script 廣播的 state，更新分頁 badge；
 * 轉發 commands 快捷鍵到當前分頁的 content script。
 */

import { badgeText } from '../core/badge-text'
import type { BackgroundMsg, ContentMsg } from '../core/messages'
import { decideTabMute } from '../core/tab-mute'

void chrome.action.setBadgeBackgroundColor({ color: '#333333' })

chrome.runtime.onMessage.addListener((message: BackgroundMsg, sender) => {
  if (message.kind !== 'state') return
  const tabId = sender.tab?.id
  if (tabId === undefined) return
  void chrome.action.setBadgeText({ tabId, text: badgeText(message.state) })
  // 只在廣告狀態初始建立/翻轉時同步 tab 級靜音——無關廣播（音量快捷鍵、跨分頁
  // storage 同步）不得覆蓋使用者在廣告中手動解除的分頁靜音。
  if (message.adStateChanged === true) void syncTabMute(tabId, message.state.adMuted)
})

// 雙保險：GainNode 歸零管不到 rewarded/IMA 型廣告的獨立 iframe video，
// 另對整個分頁做 tab 級靜音（見 docs/research/gamer-ani-ad-dom.md §7.2–7.3）。
async function syncTabMute(tabId: number, adMuted: boolean): Promise<void> {
  try {
    const tab = await chrome.tabs.get(tabId)
    const action = decideTabMute(adMuted, tab.mutedInfo, chrome.runtime.id)
    if (action === 'none') return
    await chrome.tabs.update(tabId, { muted: action === 'mute' })
  } catch {
    // 分頁可能已關閉，忽略。
  }
}

function commandToMsg(command: string): ContentMsg | null {
  switch (command) {
    case 'volume-up':
      return { kind: 'adjust-volume', deltaPercent: 10 }
    case 'volume-down':
      return { kind: 'adjust-volume', deltaPercent: -10 }
    case 'mute-toggle':
      return { kind: 'toggle-mute' }
    default:
      return null
  }
}

chrome.commands.onCommand.addListener((command) => {
  const msg = commandToMsg(command)
  if (!msg) return
  void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    const tabId = tab?.id
    if (tabId === undefined) return
    return chrome.tabs.sendMessage(tabId, msg).catch(() => {
      // 該分頁沒有 content script（例如 chrome:// 頁面），忽略。
    })
  })
})
