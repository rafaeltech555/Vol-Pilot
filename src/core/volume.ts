/**
 * 音量換算：百分比（0–400%）↔ GainNode gain 值（0–4.0）。
 * 純函式，無 chrome/DOM 依賴，超界一律 clamp。
 */

const MIN_PERCENT = 0
const MAX_PERCENT = 400
const MIN_GAIN = 0
const MAX_GAIN = 4.0

export function percentToGain(percent: number): number {
  const clamped = Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, percent))
  return clamped / 100
}

export function gainToPercent(gain: number): number {
  const clamped = Math.min(MAX_GAIN, Math.max(MIN_GAIN, gain))
  return clamped * 100
}
