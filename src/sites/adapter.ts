/**
 * SiteAdapter：per-site 廣告偵測介面（跨 milestone 共用合約，見實作計畫 M4 節）。
 * 每個平台一個 adapter 檔，宣告適用 hostname（hostSuffix）與廣告偵測邏輯。
 */

export interface SiteAdapter {
  hostSuffix: string
  /** 開始監看廣告狀態，狀態變化時呼叫 onChange；回傳 unwatch function。 */
  watchAds(onChange: (adPlaying: boolean) => void): () => void
}

/**
 * 依 hostname 找出對應的 adapter；hostSuffix 比對含子網域
 * （hostname === suffix 或 hostname.endsWith('.' + suffix)），不相干網域回傳 null。
 */
export function adapterFor(hostname: string, adapters: SiteAdapter[]): SiteAdapter | null {
  return adapters.find((a) => hostname === a.hostSuffix || hostname.endsWith(`.${a.hostSuffix}`)) ?? null
}
