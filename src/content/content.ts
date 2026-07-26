/**
 * Vol-Pilot content script：音量權威。啟動讀取每站記憶音量並套用；
 * 監聽 popup/background 送來的 ContentMsg，套用後寫回 storage 並廣播 state；
 * 監聽 chrome.storage.onChanged 同步其他分頁對同一站的音量變動。
 */

import { VolumeEngine } from './engine'
import { trackMedia } from './media-tracker'
import { show as showHud } from './hud'
import { createAdChangeHandler } from './ad-integration'
import { getSitePercent, setSitePercent } from '../lib/storage'
import { clampPercent, siteKey } from '../core/settings'
import type { BackgroundMsg, ContentMsg } from '../core/messages'
import { adapterFor } from '../sites/adapter'
import { gamerAniAdapter } from '../sites/gamer-ani'

const SITE_ADAPTERS = [gamerAniAdapter]

const hostname = location.hostname
const engine = new VolumeEngine()

function broadcastState(adStateChanged?: boolean): void {
  const msg: BackgroundMsg = { kind: 'state', state: engine.getState(hostname), adStateChanged }
  void chrome.runtime.sendMessage(msg).catch(() => {
    // background 可能尚未就緒或無 listener，忽略
  })
}

// HUD 顯示規則（含「初始 false 不跳 HUD」）見 ad-integration.ts。
const onAdChange = createAdChangeHandler({
  setAdMuted: (adMuted) => engine.setAdMuted(adMuted),
  broadcastState,
  showHud,
  getPercent: () => engine.getState(hostname).percent,
})

async function init(): Promise<void> {
  const percent = await getSitePercent(hostname)
  engine.setPercent(percent)

  trackMedia(document, (el) => {
    engine.track(el)
    broadcastState()
  })

  const adapter = adapterFor(hostname, SITE_ADAPTERS)
  if (adapter) {
    adapter.watchAds(onAdChange)
  }
}

void init()

chrome.runtime.onMessage.addListener((message: ContentMsg, _sender, sendResponse) => {
  switch (message.kind) {
    case 'get-state': {
      sendResponse(engine.getState(hostname))
      return false
    }
    case 'set-volume': {
      const percent = clampPercent(message.percent)
      engine.setPercent(percent)
      void setSitePercent(hostname, percent)
      broadcastState()
      showHud(`${percent}%`)
      return false
    }
    case 'adjust-volume': {
      const current = engine.getState(hostname).percent
      const percent = clampPercent(current + message.deltaPercent)
      engine.setPercent(percent)
      void setSitePercent(hostname, percent)
      broadcastState()
      showHud(`${percent}%`)
      return false
    }
    case 'toggle-mute': {
      const muted = !engine.getState(hostname).muted
      engine.setMuted(muted)
      broadcastState()
      const state = engine.getState(hostname)
      showHud(muted ? '已靜音' : `${state.percent}%`)
      return false
    }
    default:
      return false
  }
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') return
  const change = changes[siteKey(hostname)]
  if (!change) return
  if (typeof change.newValue !== 'number') return
  engine.setPercent(change.newValue)
  broadcastState()
})
