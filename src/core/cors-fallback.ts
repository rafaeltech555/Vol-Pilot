/**
 * CORS 預檢（不可逆陷阱）：createMediaElementSource 之前就要判定，接錯無法回復。
 *
 * 規則：src 為 http(s) 且與頁面 origin 不同且元素 crossOrigin 為 null（未設）→ 不可接管，走 fallback。
 * blob:、data:、空 src（MSE 尚未設值）、同源 → 可接管。
 * crossOrigin 已設值（代表站方已宣告 CORS 模式）→ 交由瀏覽器處理，不預先判 fallback。
 */

export function needsCorsFallback(
  src: string | null | undefined,
  crossOrigin: string | null | undefined,
  pageOrigin: string,
): boolean {
  if (!src) return false

  let url: URL
  try {
    url = new URL(src, pageOrigin)
  } catch {
    return false
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  if (url.origin === pageOrigin) return false
  if (crossOrigin != null) return false

  return true
}
