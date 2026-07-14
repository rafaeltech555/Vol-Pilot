/**
 * media-tracker：初掃 document 內既有 video/audio，並用 MutationObserver 捕捉動態插入的 media 元素。
 * WeakSet 防重複回呼；Web Audio 無關，純 DOM，可用 happy-dom 測試。
 */

export type MediaCallback = (el: HTMLMediaElement) => void

function isMediaElement(node: Node): node is HTMLMediaElement {
  return node.nodeType === 1 && (node.nodeName === 'VIDEO' || node.nodeName === 'AUDIO')
}

/**
 * 開始追蹤 root 底下的 media 元素，新出現（含動態插入）時呼叫 onMedia。
 * 回傳 stop function，呼叫後停止 MutationObserver。
 */
export function trackMedia(root: Document, onMedia: MediaCallback): () => void {
  const seen = new WeakSet<HTMLMediaElement>()

  function handle(el: HTMLMediaElement): void {
    if (seen.has(el)) return
    seen.add(el)
    onMedia(el)
  }

  function scan(node: ParentNode): void {
    node.querySelectorAll('video,audio').forEach((el) => handle(el as HTMLMediaElement))
  }

  scan(root)

  const target = root.documentElement ?? root.body
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (isMediaElement(node)) {
          handle(node)
        }
        if (node.nodeType === 1) {
          scan(node as Element)
        }
      })
    }
  })

  if (target) {
    observer.observe(target, { childList: true, subtree: true })
  }

  return () => observer.disconnect()
}
