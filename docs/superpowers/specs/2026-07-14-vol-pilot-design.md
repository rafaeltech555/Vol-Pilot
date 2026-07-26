# Vol-Pilot 設計 spec

> 撰寫：2026-07-14，經 `/produce` 站 0–1（收斂關＋brainstorming）與使用者核准。
> 本檔為專案權威 spec；進度以 `~/sideproject/projects.yaml` 的 milestone 欄位為準。

## 收斂關紀錄（2026-07-14）

1. **能否併入既有專案？** 開新專案。既有 Chrome 擴充套件（Submersive＝YouTube 雙語字幕、買一送一照妖鏡＝UberEats 比價）領域皆與音量控制不重疊，硬併會失焦。
2. **變現分級？** 作品集（自用工具＋展示 Chrome 擴充套件能力，與 Submersive 同層）。
3. **確定開新 repo？** 開。目錄 `~/sideproject/vol-pilot/`，remote `https://github.com/rafaeltech555/Vol-Pilot`（使用者預建）。

## 1. 問題與目標

使用者在 Brave/Edge 看串流影片時：

- 各平台響度不一致，切換平台就要重調音量。
- 廣告（尤以巴哈姆特動畫瘋）音量爆大。

Vol-Pilot 是 Chrome MV3 擴充套件（Brave/Edge 均為 Chromium 系，同一份程式碼三瀏覽器通用）：

1. **每站記憶音量**：使用者對每個網站設定音量（0–400%），開頁自動套用。
2. **廣告自動靜音**：偵測到廣告 → 音量歸零；回正片 → 恢復該站記憶音量。首個支援平台：動畫瘋（ani.gamer.com.tw），架構留 per-site adapter 擴充。

## 2. 核心技術選型（使用者核定）

**方案 A：content script + Web Audio GainNode。**

- content script 捕捉頁面 `<video>`/`<audio>`，接 `AudioContext → MediaElementAudioSourceNode → GainNode → destination`，gain 0–4.0 對應 0–400%。
- 選 A 不選 B（tabCapture + offscreen）的理由：`tabCapture` 必須使用者手勢才能啟動，「開頁自動套用記憶音量」做不到，違反核心需求。
- 已知風險與對策：跨域且無 CORS header 的媒體接 `MediaElementAudioSourceNode` 會輸出靜音 → 偵測到此情況 fallback 為原生 `video.volume`（上限 100%），並在 UI 標示 fallback 狀態。

> **修正（2026-07-26）**：原設計為「每個 media 元素一律接 GainNode」。實機驗證發現此策略在 Threads/IG/動畫瘋等站會造成全站無聲，且不可逆：(1) content script 在 `<video>` 插入 DOM 當下（此時多為空 src）就呼叫 `createMediaElementSource()`，CORS 預檢因空 src 放行，之後站方才填入跨源 src，source node 永久 CORS-tainted；(2) `document_start` 建立的 AudioContext 恆為 suspended，`resume()` 在無 user activation 時 promise 永久 pending，不會因使用者之後點擊而自動恢復。改為**按需接管**：≤100%（含預設值）一律只寫 `el.volume`，完全不建立 AudioContext、不呼叫 `createMediaElementSource`；只有 >100% 才接管，且須「src 已確定 ∧ 通過 CORS 檢查 ∧ AudioContext 已 `running`」三者皆備，否則維持 100% 並回報 capped；`resume()` 改綁在使用者手勢（`pointerdown`/`keydown`/`touchstart`）上重試。決策邏輯集中於 `src/core/apply-plan.ts`。完整實測證據見 `docs/research/2026-07-26-silent-video-rootcause.md`。

## 3. 架構

工具鏈沿用 Submersive scaffold：TypeScript（strict）+ Vite + `@crxjs/vite-plugin` + vitest；版本跟照妖鏡的新版（Vite 8、vitest 4）。

```
src/
  manifest.ts          # crxjs defineManifest（MV3）：storage 權限、<all_urls> content script、
                       #   background service worker（type: module）、action popup、commands
  background/          # service worker：commands 快捷鍵處理、badge 文字更新
  content/             # media 元素追蹤（MutationObserver 捕捉動態出現的 <video>/<audio>）、
                       #   GainNode 接管、頁內 HUD overlay
  core/                # 純邏輯，無 chrome/DOM 依賴，可單元測試：
                       #   音量換算（% ↔ gain）、settings 資料模型
  sites/               # SiteAdapter 介面 + gamer-ani adapter（動畫瘋廣告偵測）
  popup/               # popup.html + 滑桿 UI
tests/                 # 鏡像 src 結構（照妖鏡慣例）+ fixtures/（動畫瘋廣告 DOM fixture）
```

## 4. 行為規格

### 4.1 音量引擎

- 每個 media 元素接上 GainNode；同頁多個 media 元素共用同一站點音量值。
- gain 範圍 0–4.0（0–400%），預設 1.0（100%），100% 處 UI 有刻度對齊。
- CORS fallback：偵測 GainNode 路徑靜音（或元素 crossOrigin 受限）→ 改用 `video.volume`（上限 100%）。

> **修正（2026-07-26）**：上述「每個 media 元素接上 GainNode」已改為按需接管，見 §2 修正說明與 `docs/research/2026-07-26-silent-video-rootcause.md`。≤100% 不再建立 GainNode；CORS fallback 的觸發條件也從「偵測到跨域即 fallback」改為「要求 >100% 且 src／CORS／AudioContext 狀態三者未同時就緒」。

### 4.2 每站記憶

- `chrome.storage.sync`，key = hostname，value = 音量 %；未設定的站用預設 100%。
- content script 於 `document_start` 注入，media 元素出現時即套用記憶音量。

### 4.3 廣告自動靜音

- `SiteAdapter` 介面：每個平台一個 adapter 檔，宣告適用 hostname 與廣告偵測邏輯（MutationObserver 監看站方廣告特徵元素）。
- 動畫瘋 adapter：監看廣告倒數等特徵元素（確切 selector 待 M4 以真實 DOM fixture 確認，不憑印象寫）。
- 廣告出現 → gain 歸 0；廣告結束 → 恢復該站記憶音量。badge 顯示靜音狀態。

### 4.4 UI 與全螢幕紅線

- **popup**：工具列圖示點開，滑桿 0–400% 調當前站音量；顯示 fallback 狀態。
- **badge**：顯示當前分頁音量數字；廣告靜音中顯示靜音標記。
- **快捷鍵**（`commands` API，全螢幕中有效）：音量 +10%、−10%、靜音切換。
- **頁內 HUD**：快捷鍵調整時頁面內浮現音量 %（類 YouTube 原生提示），約 1 秒淡出；為頁內 DOM，不影響全螢幕。
- **紅線：任何音量調整入口不得另開視窗／分頁**（使用者曾因他款擴充套件另開視窗導致全螢幕中斷，此為本專案存在理由之一）。

## 5. Milestones

| M | 內容 | 完成判準 |
|---|---|---|
| M0 | scaffold：crxjs + vitest + CI + CLAUDE.md + projects.yaml 登錄 | 能 build 出可載入 dist、vitest 一綠 placeholder、typecheck 過 |
| M1 | 音量引擎：GainNode 接管、每站記憶、開頁自動套用、CORS fallback | 單元測試＋手動載入實測 |
| M2 | popup 滑桿 + badge 音量顯示 | 手動驗收 |
| M3 | 快捷鍵 + 頁內 HUD | 全螢幕實測不中斷 |
| M4 | 廣告偵測框架 + 動畫瘋 adapter | 需使用者配合抓廣告播放時的 DOM fixture；實測廣告靜音／恢復 |
| M5 | Brave/Edge 雙瀏覽器驗證 + README 打包說明 | 使用者實機驗收 |

## 6. 測試策略

- `core/` 與 `sites/` 判斷邏輯為純函式，vitest 單元測試。
- DOM 相關（media 追蹤、adapter 偵測）用 happy-dom ＋ fixtures（動畫瘋真實 DOM 快照，仿照妖鏡 `tests/fixtures/` + `fixtures/README.md` 慣例記錄抓取日期與特性）。
- Web Audio 實際出聲、全螢幕行為、跨瀏覽器：人工驗收（M3/M5 判準）。
