/**
 * 跨 milestone 共用訊息協定。M1 建立，之後不得擅改（見實作計畫「跨 milestone 共用合約」）。
 */

export interface TabAudioState {
  hostname: string
  percent: number // 0–400，目前套用值
  muted: boolean // 使用者快捷鍵靜音
  adMuted: boolean // 廣告靜音中（M4 前恆 false）
  fallback: boolean // 任一 media 無法接管 Web Audio（上限 100%，見 core/apply-plan.ts）
  mediaCount: number
}

/** 發往 content script */
export type ContentMsg =
  | { kind: 'get-state' }
  | { kind: 'set-volume'; percent: number } // popup 滑桿
  | { kind: 'adjust-volume'; deltaPercent: number } // 快捷鍵 ±10
  | { kind: 'toggle-mute' }

// content → background（每次變化廣播）。
// adStateChanged：僅在廣告狀態「初始建立」或「真正翻轉」的那次廣播為 true（可選欄位，合約擴充不改既有欄位）；
// background 只在此時同步 tab 級靜音，避免無關廣播（音量快捷鍵、跨分頁 storage 同步）覆蓋使用者手動解除的分頁靜音。
export type BackgroundMsg = { kind: 'state'; state: TabAudioState; adStateChanged?: boolean }
