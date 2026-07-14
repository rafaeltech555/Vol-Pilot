/**
 * Vol-Pilot background service worker：收 content script 廣播的 state，更新分頁 badge。
 * commands 快捷鍵處理留待 M3。
 */

import { badgeText } from '../core/badge-text'
import type { BackgroundMsg } from '../core/messages'

void chrome.action.setBadgeBackgroundColor({ color: '#333333' })

chrome.runtime.onMessage.addListener((message: BackgroundMsg, sender) => {
  if (message.kind !== 'state') return
  const tabId = sender.tab?.id
  if (tabId === undefined) return
  void chrome.action.setBadgeText({ tabId, text: badgeText(message.state) })
})
