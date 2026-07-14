/**
 * 有效音量優先序：adMuted｜muted → 0；否則 percent。
 */

export interface EffectiveVolumeState {
  percent: number
  muted: boolean
  adMuted: boolean
}

export function effectivePercent(state: EffectiveVolumeState): number {
  if (state.adMuted || state.muted) return 0
  return state.percent
}
