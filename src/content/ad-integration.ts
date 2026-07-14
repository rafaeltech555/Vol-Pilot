/**
 * ad-integration：adapter 的 onChange 回呼 → engine/HUD/broadcast 的組裝邏輯。
 * 抽成純組裝 factory 以便單元測試（fake deps 注入），content.ts 只做接線。
 *
 * HUD 顯示規則：adapter 首次判定一律回呼（建立起點），但「開頁就處於正片（false）」
 * 不是值得提示使用者的事件——初始 false 完全不跳 HUD，只同步 engine 狀態與廣播；
 * 初始即為 true（開頁就在播廣告）則靜音動作值得提示，照顯「廣告靜音中」。
 * 之後真正翻轉才照舊：true →「廣告靜音中」、false → 恢復的 `${percent}%`。
 */

export interface AdChangeDeps {
  setAdMuted(adMuted: boolean): void
  broadcastState(): void
  showHud(text: string): void
  getPercent(): number
}

export function createAdChangeHandler(deps: AdChangeDeps): (adPlaying: boolean) => void {
  let lastAdState: boolean | null = null

  return (adPlaying: boolean) => {
    const isInitial = lastAdState === null
    lastAdState = adPlaying

    deps.setAdMuted(adPlaying)
    deps.broadcastState()

    if (adPlaying) {
      deps.showHud('廣告靜音中')
    } else if (!isInitial) {
      deps.showHud(`${deps.getPercent()}%`)
    }
  }
}
