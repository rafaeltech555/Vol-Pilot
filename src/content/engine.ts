/**
 * VolumeEngine：音量套用權威。策略決策全在 src/core/apply-plan.ts（純函式、可測），
 * 這裡只做組裝與副作用（AudioContext / GainNode / el.volume）。
 *
 * 核心原則——**按需接管**：createMediaElementSource 不可逆，接錯就是永久靜音，
 * 所以 ≤100% 一律只寫 el.volume，完全不碰 Web Audio；只有使用者真的要求 >100%
 * 時才接管，且接管前必須「src 已確定 ∧ 通過 CORS 檢查 ∧ AudioContext 已 running」。
 * 理由與實測見 apply-plan.ts 檔頭。
 *
 * Web Audio（AudioContext/GainNode）無法在 happy-dom 單元測試，本檔刻意拆薄。
 */

import { effectivePercent } from '../core/effective-volume'
import { canAdoptSource, planApply } from '../core/apply-plan'
import { DEFAULT_PERCENT, clampPercent } from '../core/settings'
import type { TabAudioState } from '../core/messages'

interface TrackedMedia {
  el: HTMLMediaElement
  /** 已接進 Web Audio（不可逆，一旦為 true 永不回頭）。 */
  adopted: boolean
  /** 要求 >100% 但此元素接管不了，實際只給到 100%。 */
  capped: boolean
}

const GESTURE_EVENTS = ['pointerdown', 'keydown', 'touchstart'] as const

export class VolumeEngine {
  private ctx: AudioContext | null = null
  private gainNode: GainNode | null = null
  private tracked: TrackedMedia[] = []
  private gestureListenersAttached = false

  private percent = DEFAULT_PERCENT
  private muted = false
  private adMuted = false

  /** 開始管理一個 media 元素。此時**不**接管 Web Audio，只套用元素音量。 */
  track(el: HTMLMediaElement): void {
    const t: TrackedMedia = { el, adopted: false, capped: false }
    this.tracked.push(t)

    // 站方稍後才設定或抽換 src（Threads/IG 就是插入後才填），src 一確定就重新評估：
    // 此前判定 capped 的元素可能在這時才變成可接管。
    el.addEventListener('loadedmetadata', () => this.applyTo(t))
    el.addEventListener('play', () => this.applyTo(t))

    this.applyTo(t)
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
    for (const t of this.tracked) this.applyTo(t)
  }

  private applyTo(t: TrackedMedia): void {
    const effective = effectivePercent({ percent: this.percent, muted: this.muted, adMuted: this.adMuted })
    const src = { currentSrc: t.el.currentSrc || t.el.getAttribute('src') || '', crossOrigin: t.el.crossOrigin }

    // 只有「真的要超過 100% 且這個來源接管得了」才值得建 AudioContext；建立本身無害
    // （不可逆的是接管），但沒建就永遠 contextRunning=false，接管機會不會出現。
    if (effective > 100 && !t.adopted && canAdoptSource(src, location.origin)) this.ensureContext()

    const plan = planApply({
      effectivePercent: effective,
      adopted: t.adopted,
      contextRunning: this.ctx?.state === 'running',
      src,
      pageOrigin: location.origin,
    })

    switch (plan.mode) {
      case 'element':
        t.capped = false
        t.el.volume = plan.volume
        return
      case 'capped':
        t.capped = true
        t.el.volume = plan.volume
        return
      case 'gain':
        t.capped = false
        this.setGain(plan.gain)
        return
      case 'adopt':
        this.adoptIntoWebAudio(t, plan.gain)
        return
    }
  }

  /** 不可逆的那一步。失敗（例如已被站方或其他擴充接管過）則退回 100% 上限，不讓整頁靜音。 */
  private adoptIntoWebAudio(t: TrackedMedia, gain: number): void {
    const ctx = this.ensureContext()
    try {
      const source = ctx.createMediaElementSource(t.el)
      source.connect(this.getGainNode())
    } catch {
      t.capped = true
      t.el.volume = 1
      return
    }
    t.adopted = true
    t.capped = false
    // 接管後元素音量成為進入 graph 前的係數，交由 gain 全權控制，這裡固定為 1。
    t.el.volume = 1
    this.setGain(gain)
  }

  private setGain(gain: number): void {
    this.getGainNode().gain.value = gain
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext()
    if (this.ctx.state !== 'running') this.requestResume()
    return this.ctx
  }

  private getGainNode(): GainNode {
    if (!this.gainNode) {
      const ctx = this.ensureContext()
      this.gainNode = ctx.createGain()
      this.gainNode.connect(ctx.destination)
    }
    return this.gainNode
  }

  /**
   * 無 user activation 時建立的 AudioContext 恆為 suspended，且 resume() 的 promise
   * **永久 pending**——使用者之後點擊頁面也不會自動恢復、舊 promise 也不會 resolve（實測）。
   * 所以唯一可靠的做法是在真實使用者手勢中重新呼叫 resume()，成功後再重跑一次套用
   * （此時先前 capped 的元素才有機會接管）。
   */
  private requestResume(): void {
    void this.ctx?.resume().then(() => this.applyState()).catch(() => {})
    if (this.gestureListenersAttached) return
    this.gestureListenersAttached = true

    const onGesture = (): void => {
      const ctx = this.ctx
      if (!ctx || ctx.state === 'running') return
      void ctx.resume().then(() => this.applyState()).catch(() => {})
    }
    for (const type of GESTURE_EVENTS) {
      document.addEventListener(type, onGesture, { capture: true, passive: true })
    }
  }

  /** 是否有元素因為接管不了而被壓在 100%（popup 用來提示上限）。 */
  hasFallback(): boolean {
    return this.tracked.some((t) => t.capped)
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
