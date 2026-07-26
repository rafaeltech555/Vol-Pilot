# Vol-Pilot

跨網站每站記憶音量控制的 Chrome MV3 擴充套件（Brave / Edge / Chrome 通用）。

各串流平台的響度不一致，切換平台就要重調音量；廣告（尤其巴哈姆特動畫瘋）音量往往爆大；而市面上一些音量工具會另開視窗調整，直接把正在播放的影片全螢幕打斷。Vol-Pilot 按需接管音量：≤100%（含預設值）只調整媒體元素原生音量，只有放大超過 100% 時才動用 Web Audio 的 GainNode 接管，記住每個網站的設定並在開頁時自動套用，全程不另開任何視窗或分頁。

## 功能特色

- **每站記憶音量**：對每個網站設定 0–400% 音量，存進 `chrome.storage.sync`，下次開該站自動套用。同步跨裝置、跨分頁即時生效。
- **廣告自動靜音**：偵測到廣告即靜音，回到正片自動恢復該站記憶音量。首個支援平台為動畫瘋（ani.gamer.com.tw），架構以 per-site adapter 擴充。
- **全螢幕安全的調整**：popup 滑桿、工具列 badge 即時顯示音量；快捷鍵配頁內 HUD 提示，全螢幕中也能調整，絕不另開視窗或分頁打斷影片。

## 安裝

需要 Node.js 與 npm。

```bash
git clone <repo-url>
cd vol-pilot
npm install
npm run build
```

build 產物在 `dist/`。以「載入未封裝擴充套件」方式安裝：

1. 開啟擴充套件管理頁：
   - Brave：`brave://extensions`
   - Edge：`edge://extensions`
   - Chrome：`chrome://extensions`
2. 開啟右上角「開發人員模式 / Developer mode」。
3. 點「載入未封裝項目 / Load unpacked」，選擇專案內的 `dist/` 資料夾。

## 使用說明

點工具列圖示開啟 popup，拖曳滑桿即可調整當前網站音量（0–400%）。滑桿在 100% 處有刻度對齊。若該站的媒體走相容模式，popup 會顯示「相容模式：上限 100%」。

工具列 badge 顯示當前分頁狀態：

| Badge | 意義 |
|---|---|
| 數字（如 `150`） | 目前套用的音量百分比 |
| `✕` | 使用者手動靜音中 |
| `AD` | 廣告偵測靜音中 |
| （空白） | 此分頁沒有偵測到影音 |

快捷鍵（`commands` API，全螢幕中一樣有效）：

| 快捷鍵 | 動作 |
|---|---|
| `Alt+Shift+↑` | 音量 +10% |
| `Alt+Shift+↓` | 音量 −10% |
| `Alt+Shift+M` | 切換靜音 |

影片全螢幕時，用快捷鍵調整音量會在畫面右上角浮現頁內 HUD（顯示 `120%`、`已靜音`、`廣告靜音中` 等），約 1 秒後淡出。HUD 是頁內 DOM 元素，會掛在全螢幕容器內，因此全螢幕中也看得到，且不會中斷播放。

## 動畫瘋廣告靜音

在動畫瘋（ani.gamer.com.tw），Vol-Pilot 監看播放器根元素 `#ani_video` 的廣告 class（`vjs-anigamer-m3u8-ad-playing` 等）判定廣告是否播放中，廣告出現即靜音、回正片即恢復。selector 依 `docs/research/gamer-ani-ad-dom.md` 的真實 DOM 證據，而非憑印象撰寫。

## 已知限制

- **CORS 相容模式**：僅在使用者要求 >100% 時才會觸發接管，此時須同時滿足「src 已確定、通過 CORS 檢查、AudioContext 已 `running`」三個條件才會接上 GainNode；任一不成立（例如跨域且未帶 CORS header 的媒體）則維持原生 `video.volume`，音量上限只有 100%，且 popup 會標示相容模式。
- **Google IMA／rewarded 型廣告已由分頁級靜音涵蓋**：部分廣告走 Google IMA SDK / VAST 或 GPT rewarded out-of-page slot（doubleclick.net），另開獨立廣告容器（含獨立 iframe 內的 `<video>`）、不共用主 `<video>`，GainNode 歸零管不到其音量。此類廣告改由分頁級靜音（`chrome.tabs.update({ muted })`）處理：廣告偵測觸發時整個分頁靜音，恢復時只解除本擴充套件造成的靜音（不影響使用者手動靜音）（見 `docs/research/gamer-ani-ad-dom.md` §2.4、§7.2–§7.3）。
- **DRM 平台未驗證**：Netflix、Disney+ 等 EME/DRM 保護的媒體尚未實測，行為未知。

## 開發

```bash
npm test        # vitest 單元測試
npm run typecheck  # tsc --noEmit
npm run build   # vite build → dist/
```

架構分三層：`src/core/` 為純邏輯（音量 % ↔ gain 換算、settings、badge 文字、有效音量判定，無 chrome/DOM 依賴，單元測試覆蓋），其中 `src/core/apply-plan.ts` 負責「該用 el.volume、GainNode、還是先按需接管」的策略決策；`src/content/` 為音量引擎（MutationObserver 追蹤 `<video>`/`<audio>`、按需 AudioContext → GainNode 接管、user gesture 觸發的 resume 重試、頁內 HUD）；`src/sites/` 為 per-site adapter（廣告偵測，站方改版只需修外圍）。background service worker 負責快捷鍵轉發與 badge 更新，popup 為設定 UI。
