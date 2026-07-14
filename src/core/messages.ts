/**
 * 跨 milestone 共用訊息協定。M1 建立，之後不得擅改（見實作計畫「跨 milestone 共用合約」）。
 */

export interface TabAudioState {
  hostname: string
  percent: number // 0–400，目前套用值
  muted: boolean // 使用者快捷鍵靜音
  adMuted: boolean // 廣告靜音中（M4 前恆 false）
  fallback: boolean // 任一 media 走 CORS fallback（上限 100%）
  mediaCount: number
}

/** 發往 content script */
export type ContentMsg =
  | { kind: 'get-state' }
  | { kind: 'set-volume'; percent: number } // popup 滑桿
  | { kind: 'adjust-volume'; deltaPercent: number } // 快捷鍵 ±10
  | { kind: 'toggle-mute' }

export type BackgroundMsg = { kind: 'state'; state: TabAudioState } // content → background（每次變化廣播）
