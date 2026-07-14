/**
 * 動畫瘋（ani.gamer.com.tw）廣告偵測 adapter。
 *
 * 證據來源：docs/research/gamer-ani-ad-dom.md（2026-07-14 一手抓取 anime_player.js ＋
 * userscript 交叉驗證），fixtures 見 tests/fixtures/gamer-ani-{ad,normal}.html。
 *
 * - 監看容器：#ani_video（video.js 初始化後的 player 根元素；§1.1）。
 * - 廣告中判斷：#ani_video 帶下列三個 class 任一即為廣告播放中（§2.1、§2.2、§2.3、§5）：
 *   vjs-anigamer-m3u8-ad-playing／vjs-anigamer-ad-playing／vjs-ad-playing。
 * - class 由頂層 state machine／adHandler 加減驅動，MutationObserver 監看
 *   attributes（class）即可，不需監看子樹或輪詢（§4）。
 * - #ani_video 是 JS 動態建立，原始 HTML 沒有這個 id，可能在 watchAds() 呼叫當下還不存在，
 *   需要用另一個 MutationObserver 等它出現（§1.1）。
 *
 * 已知取捨：若 #ani_video 永不出現（例如站方改版換 id），appearObserver 會持續監看整個
 * 文件樹直到 unwatch 或頁面卸載——屬已知且可接受的成本（childList observer 開銷低，
 * 且 adapter 只在動畫瘋 hostname 上啟動；unwatch/頁面卸載會清掉 observer）。
 */

import type { SiteAdapter } from './adapter'

const PLAYER_ROOT_ID = 'ani_video'
const AD_CLASSES = ['vjs-anigamer-m3u8-ad-playing', 'vjs-anigamer-ad-playing', 'vjs-ad-playing']
const DEBOUNCE_MS = 300

function isAdPlaying(root: Element): boolean {
  return AD_CLASSES.some((c) => root.classList.contains(c))
}

export const gamerAniAdapter: SiteAdapter = {
  hostSuffix: 'ani.gamer.com.tw',

  watchAds(onChange) {
    // null：尚未確立初始狀態，第一次判定一律回呼一次（建立起點），之後只在翻轉時回呼。
    let lastState: boolean | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    let classObserver: MutationObserver | null = null
    let appearObserver: MutationObserver | null = null

    function scheduleEvaluate(root: Element): void {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
      }
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        const current = isAdPlaying(root)
        if (current !== lastState) {
          lastState = current
          onChange(current)
        }
      }, DEBOUNCE_MS)
    }

    function watchRoot(root: Element): void {
      scheduleEvaluate(root)
      classObserver = new MutationObserver(() => scheduleEvaluate(root))
      classObserver.observe(root, { attributes: true, attributeFilter: ['class'] })
    }

    const existing = document.getElementById(PLAYER_ROOT_ID)
    if (existing) {
      watchRoot(existing)
    } else {
      appearObserver = new MutationObserver(() => {
        const root = document.getElementById(PLAYER_ROOT_ID)
        if (root) {
          appearObserver?.disconnect()
          appearObserver = null
          watchRoot(root)
        }
      })
      appearObserver.observe(document.documentElement ?? document.body, {
        childList: true,
        subtree: true,
      })
    }

    return () => {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
      }
      classObserver?.disconnect()
      appearObserver?.disconnect()
    }
  },
}
