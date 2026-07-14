/**
 * VolumeEngine：音量套用權威。單一 lazy AudioContext，每個 media 元素接
 * MediaElementAudioSourceNode → 共用 GainNode → destination；CORS 判定為 fallback 的元素
 * 改直接控 video.volume（上限 100%）。
 *
 * Web Audio（AudioContext/GainNode）無法在 happy-dom 單元測試，本檔刻意拆薄：
 * 可測的純判斷邏輯（CORS 預檢、effective volume）都抽到 src/core/，這裡只做組裝與副作用。
 */

import { needsCorsFallback } from '../core/cors-fallback'
import { effectivePercent } from '../core/effective-volume'
import { percentToGain } from '../core/volume'
import { DEFAULT_PERCENT, clampPercent } from '../core/settings'
import type { TabAudioState } from '../core/messages'

interface TrackedMedia {
  el: HTMLMediaElement
  fallback: boolean
}

export class VolumeEngine {
  private ctx: AudioContext | null = null
  private gainNode: GainNode | null = null
  private tracked: TrackedMedia[] = []

  private percent = DEFAULT_PERCENT
  private muted = false
  private adMuted = false

  private getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
    }
    return this.ctx
  }

  private getGainNode(): GainNode {
    if (!this.gainNode) {
      const ctx = this.getContext()
      this.gainNode = ctx.createGain()
      this.gainNode.connect(ctx.destination)
    }
    return this.gainNode
  }

  /** 接管一個新出現的 media 元素；CORS 判定不可接管者走 fallback，不呼叫 createMediaElementSource。 */
  adopt(el: HTMLMediaElement): void {
    const src = el.currentSrc || el.getAttribute('src') || ''
    const fallback = needsCorsFallback(src, el.crossOrigin, location.origin)

    if (fallback) {
      this.tracked.push({ el, fallback: true })
      this.applyFallbackVolume(el)
      return
    }

    try {
      const ctx = this.getContext()
      const source = ctx.createMediaElementSource(el)
      source.connect(this.getGainNode())
    } catch {
      // 接管失敗（例如已被其他 source 接管過）：仍視為 fallback，避免整頁靜音。
      this.tracked.push({ el, fallback: true })
      this.applyFallbackVolume(el)
      return
    }

    this.tracked.push({ el, fallback: false })
    // autoplay policy：ctx 可能 suspended，play 時嘗試 resume。
    el.addEventListener('play', () => {
      void this.getContext().resume()
    })
    this.applyGain()
  }

  setPercent(percent: number): void {
    this.percent = clampPercent(percent)
    this.applyState()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyState()
  }

  setAdMuted(adMuted: boolean): void {
    this.adMuted = adMuted
    this.applyState()
  }

  private applyState(): void {
    this.applyGain()
    for (const t of this.tracked) {
      if (t.fallback) this.applyFallbackVolume(t.el)
    }
  }

  private applyGain(): void {
    if (!this.gainNode) return
    const effective = effectivePercent({ percent: this.percent, muted: this.muted, adMuted: this.adMuted })
    this.gainNode.gain.value = percentToGain(effective)
  }

  private applyFallbackVolume(el: HTMLMediaElement): void {
    const effective = effectivePercent({ percent: this.percent, muted: this.muted, adMuted: this.adMuted })
    el.volume = Math.min(effective, 100) / 100
  }

  hasFallback(): boolean {
    return this.tracked.some((t) => t.fallback)
  }

  mediaCount(): number {
    return this.tracked.length
  }

  getState(hostname: string): TabAudioState {
    return {
      hostname,
      percent: this.percent,
      muted: this.muted,
      adMuted: this.adMuted,
      fallback: this.hasFallback(),
      mediaCount: this.mediaCount(),
    }
  }
}
