# 安裝後影片全站沒聲音：根因調查

調查日期：2026-07-26。回報症狀：安裝 Vol-Pilot 1.0.1 後，Threads、Instagram、動畫瘋等站的影片有畫面但完全沒聲音。
所有數據皆在使用者本機 Chrome、真實登入的 threads.com 頁面上實測，非推論。

## 結論

兩個**各自獨立、都足以造成全站靜音**的 bug，在 Threads/IG 上同時命中，所以修其中一個沒有用。

---

## 根因 1：接管時機早於 src 設定，CORS 預檢被架空（不可逆）

`media-tracker.ts` 在 `<video>` **插入 DOM 的當下**就回呼 `engine.adopt()`，而 `cors-fallback.ts`
的規則是「空 src → 可接管」（原意是讓 MSE 尚未設值的元素能被接管）。

實測：在 threads.com 掛一個與 `media-tracker` 同語意的 MutationObserver，捲動載入新貼文，
**新插入的 4 個 `<video>` 全部**在插入當下 `src` 與 `currentSrc` 皆為空，之後才被設值：

| 插入當下 attr src | 插入當下 currentSrc | 稍後 |
|---|---|---|
| (empty) | (empty) | `https://scontent-tpe1-1.cdninstagram.com/...`，`crossOrigin = null` |
| (empty) | (empty) | 同上 |
| (empty) | (empty) | 同上 |
| (empty) | (empty) | 同上 |

於是預檢放行 → `createMediaElementSource()` 執行 → 站方填入跨源 src → 該
MediaElementAudioSourceNode 變成 CORS-tainted，**輸出恆為靜音且無法回復**。

接管確實發生的直接證據：自造一個空 src 的 `<video>` 插入頁面，0.8 秒後在主世界對它呼叫
`createMediaElementSource` → 丟 `InvalidStateError`（元素已被別的 context 接管），
證明擴充在插入瞬間就接管了尚未有 src 的元素。

## 根因 2：AudioContext 停在 suspended，`resume()` 永遠不會成功

`engine.ts` 在 content script 啟動（`document_start`，無 user activation）時建立 AudioContext，
只在 `play` 事件呼叫一次 `resume()`。實測：

| 測試 | 結果 |
|---|---|
| `new AudioContext().state`（無 activation） | `suspended` |
| `await ctx.resume()`（無 activation） | 3 秒仍 **pending**，永不 resolve |
| 使用者真實點擊後（`navigator.userActivation.hasBeenActive === true`） | 狀態**仍是** `suspended`，舊 promise 依然不 resolve |
| 滑鼠滾輪捲動 | 不構成 user activation（`hasBeenActive` 維持 false） |

Threads/IG/動畫瘋的影片都是 autoplay，`play` 早於任何點擊 → 那次 `resume()` 永久掛住，
Chrome 既不會自動恢復也不會重試 → context 卡在 suspended → 所有走 Web Audio 的元素全部無聲。

**關鍵推論**：一次性 `resume()` 不夠，必須在真實使用者手勢中**重新呼叫**。

---

## 修法（2026-07-26 實作）

改為**按需接管**，見 `src/core/apply-plan.ts`：

- `≤100%`：一律只寫 `el.volume`，完全不建 AudioContext、不呼叫 `createMediaElementSource`。
  預設值就是 100%，所以一般使用情境下那個不可逆操作根本不會發生。
- `>100%`：才付出接管代價，且三個條件同時成立才動手——src 已確定、通過 CORS 檢查、
  AudioContext 已 `running`。任一不成立則維持 100% 並回報 capped（popup 顯示「相容模式：上限 100%」）。
- `resume()` 綁在 `pointerdown`/`keydown`/`touchstart`（capture）上重試，成功後重跑套用，
  讓先前 capped 的元素在此時才有機會接管。

### 已知殘留風險

SPA 會重用同一個 `<video>` 元素播下一則影片。若使用者在某站調到 >100% 而該元素當下同源／blob
因而被接管，之後站方把同一元素的 src 換成跨源，該元素會再次永久靜音且無法回復——Chrome 沒有
解除接管的 API。發生條件受限於「使用者主動要求 >100%」，預設情境不受影響。
