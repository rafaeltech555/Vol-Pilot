/**
 * hud.ts：全螢幕安全的頁內提示（音量／靜音變化用）。這是「全螢幕紅線」的落實——
 * 快捷鍵調整音量時只靠這個頁內浮出提示回饋使用者，禁止 window.open／開新分頁／中斷全螢幕。
 *
 * 掛載點必須是 document.fullscreenElement ?? document.body：全螢幕時掛在 body 底下
 * 會被瀏覽器蓋掉看不到，所以要掛進目前的全螢幕元素；並監聽 fullscreenchange，
 * 在使用者進出全螢幕時把既有的 HUD 節點重新掛到新的掛載點。
 */

const HUD_ID = 'vol-pilot-hud'
const VISIBLE_MS = 1000
const FADE_MS = 200

let hudEl: HTMLDivElement | null = null
let hideTimer: ReturnType<typeof setTimeout> | null = null
let removeTimer: ReturnType<typeof setTimeout> | null = null
let fullscreenListenerAttached = false

function mountPoint(): Element {
  return document.fullscreenElement ?? document.body
}

function applyStyle(el: HTMLDivElement): void {
  el.style.position = 'fixed'
  el.style.top = '24px'
  el.style.right = '24px'
  el.style.background = 'rgba(0, 0, 0, 0.75)'
  el.style.color = '#fff'
  el.style.borderRadius = '8px'
  el.style.padding = '8px 16px'
  el.style.fontSize = '14px'
  el.style.zIndex = '2147483647'
  el.style.pointerEvents = 'none'
  el.style.transition = 'opacity 0.2s ease'
  el.style.opacity = '1'
}

function remount(): void {
  // isConnected 防護：HUD 已被移出 DOM（淡出移除、或頁面腳本清掉）時，
  // fullscreenchange 不得把失效節點重新掛回。
  if (!hudEl || !hudEl.isConnected) return
  const target = mountPoint()
  if (hudEl.parentElement !== target) {
    target.appendChild(hudEl)
  }
}

function attachFullscreenListener(): void {
  if (fullscreenListenerAttached) return
  fullscreenListenerAttached = true
  document.addEventListener('fullscreenchange', remount)
}

function ensureHud(): HTMLDivElement {
  if (hudEl && hudEl.isConnected) return hudEl
  const el = document.createElement('div')
  el.id = HUD_ID
  applyStyle(el)
  hudEl = el
  attachFullscreenListener()
  return el
}

function clearTimers(): void {
  if (hideTimer !== null) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
  if (removeTimer !== null) {
    clearTimeout(removeTimer)
    removeTimer = null
  }
}

/**
 * 顯示（或重用既有的）HUD 節點，1 秒後淡出並移除。重複呼叫會重設計時器與掛載點，
 * 不會產生第二個 HUD 節點。
 */
export function show(text: string): void {
  const el = ensureHud()
  el.textContent = text
  el.style.opacity = '1'

  const target = mountPoint()
  if (el.parentElement !== target) {
    target.appendChild(el)
  }

  clearTimers()
  hideTimer = setTimeout(() => {
    el.style.opacity = '0'
    removeTimer = setTimeout(() => {
      el.remove()
      if (hudEl === el) hudEl = null
    }, FADE_MS)
  }, VISIBLE_MS)
}
