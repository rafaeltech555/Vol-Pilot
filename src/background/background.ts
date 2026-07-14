/**
 * Vol-Pilot background service worker：收 content script 廣播的 state，更新分頁 badge；
 * 轉發 commands 快捷鍵到當前分頁的 content script。
 */

import { badgeText } from '../core/badge-text'
import type { BackgroundMsg, ContentMsg } from '../core/messages'

void chrome.action.setBadgeBackgroundColor({ color: '#333333' })

chrome.runtime.onMessage.addListener((message: BackgroundMsg, sender) => {
  if (message.kind !== 'state') return
  const tabId = sender.tab?.id
  if (tabId === undefined) return
  void chrome.action.setBadgeText({ tabId, text: badgeText(message.state) })
})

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
