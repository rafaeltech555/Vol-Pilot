# Vol-Pilot（vol-pilot）

通用規則見 `~/sideproject/CLAUDE.md` 與 `playbook/`。

## 專案是什麼

Chrome MV3 extension（Brave/Edge 通用）：跨網站每站記憶音量（0–400%，GainNode 接管、開頁自動套用），廣告偵測自動靜音、回正片恢復（動畫瘋先行，per-site adapter 擴充）。
架構與行為的權威源：`docs/superpowers/specs/2026-07-14-vol-pilot-design.md`。

## 專案特有紅線（spec §4.4，改動需使用者核准）

1. 任何音量調整入口不得另開視窗／分頁——不得中斷影片全螢幕。全螢幕中的調整只靠 commands 快捷鍵＋頁內 HUD。
2. 廣告偵測 selector 一律以真實 DOM fixture 為據，不憑印象寫。

## 技術棧

TypeScript（strict）+ Vite 8 + `@crxjs/vite-plugin` + vitest 4；
音量換算與判斷邏輯集中 `src/core/`（純函式、無 chrome/DOM 依賴）；
平台差異集中 `src/sites/` per-site adapter，站方改版只修外圍。

## Milestones

M0 scaffold → M1 音量引擎 → M2 popup+badge → M3 快捷鍵+HUD → M4 廣告偵測+動畫瘋 → M5 雙瀏覽器驗證。
進度以 `~/sideproject/projects.yaml` 的 milestone 欄位為準。
