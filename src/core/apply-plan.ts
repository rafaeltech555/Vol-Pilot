/**
 * 音量套用策略（按需接管）：決定一個 media 元素該用 el.volume、GainNode，還是要先接管。
 *
 * 為什麼是「按需」而不是「一律接管」——createMediaElementSource 是**不可逆**操作，
 * 兩個實測到的災難都源自太早接管（見 docs/research/2026-07-26-silent-video-rootcause.md）：
 *
 * 1. Threads/IG 這類 SPA 是「先把空的 <video> 插進 DOM、之後才設 src」（實測 4/4）。
 *    在插入當下接管，CORS 預檢看到的是空 src 而放行；等站方填入跨源 src，
 *    MediaElementAudioSourceNode 立刻 CORS-tainted，輸出恆為靜音且無法回復。
 * 2. AudioContext 在無 user activation 時建立必為 suspended，且 resume() 的 promise
 *    永久 pending——即使使用者之後點擊頁面也不會自動恢復（實測 hasBeenActive=true 仍 suspended）。
 *    接進尚未 running 的 context 一樣是靜音，而且同樣不可逆。
 *
 * 所以：≤100% 一律只碰 el.volume（0–100% 用元素自身音量就做得到，零風險）；
 * 只有使用者真的要求 >100%（元素音量做不到的事）才付出接管代價，且接管前必須
 * src 已確定、通過 CORS 檢查、AudioContext 已 running，三者皆備才動手。
 */

import { needsCorsFallback } from './cors-fallback'

export interface MediaSrcInfo {
  /** el.currentSrc || el.getAttribute('src') || ''，空字串代表站方還沒設定來源。 */
  currentSrc: string
  crossOrigin: string | null
}

export interface ApplyPlanInput {
  /** 已套用優先序（靜音/廣告）後的百分比，0–400。 */
  effectivePercent: number
  /** 此元素是否已經接進 Web Audio（不可逆，一旦為 true 永遠為 true）。 */
  adopted: boolean
  contextRunning: boolean
  src: MediaSrcInfo
  pageOrigin: string
}

export type ApplyPlan =
  /** 直接寫 el.volume（0–1）。 */
  | { mode: 'element'; volume: number }
  /** 已接管，寫 GainNode.gain。 */
  | { mode: 'gain'; gain: number }
  /** 需要接管：呼叫端負責 createMediaElementSource，成功後套用此 gain。 */
  | { mode: 'adopt'; gain: number }
  /** 要求超過 100% 但此元素不可接管：維持 100%，並讓 UI 提示上限。 */
  | { mode: 'capped'; volume: number }

/**
 * 這個來源是否可以安全接管：src 已確定（空字串代表站方還沒設，接了就是賭它之後填什麼）
 * 且通過 CORS 檢查。與 AudioContext 狀態無關，呼叫端可用它決定要不要為此頁建 context。
 */
export function canAdoptSource(src: MediaSrcInfo, pageOrigin: string): boolean {
  if (src.currentSrc === '') return false
  return !needsCorsFallback(src.currentSrc, src.crossOrigin, pageOrigin)
}

export function planApply(input: ApplyPlanInput): ApplyPlan {
  const gain = input.effectivePercent / 100

  if (input.adopted) return { mode: 'gain', gain }
  if (input.effectivePercent <= 100) return { mode: 'element', volume: gain }

  if (!input.contextRunning) return { mode: 'capped', volume: 1 }
  if (!canAdoptSource(input.src, input.pageOrigin)) return { mode: 'capped', volume: 1 }

  return { mode: 'adopt', gain }
}
