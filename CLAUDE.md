# Vol-Pilot（vol-pilot）

通用規則見 `~/sideproject/CLAUDE.md` 與 `playbook/`。

## 專案是什麼

Chrome MV3 extension（Brave/Edge 通用）：跨網站每站記憶音量（0–400%，按需接管——≤100% 只調原生 volume，>100% 才動用 GainNode、開頁自動套用），廣告偵測自動靜音、回正片恢復（動畫瘋先行，per-site adapter 擴充）。
架構與行為的權威源：`docs/superpowers/specs/2026-07-14-vol-pilot-design.md`。

## 專案特有紅線（spec §4.4，改動需使用者核准）

1. 任何音量調整入口不得另開視窗／分頁——不得中斷影片全螢幕。全螢幕中的調整只靠 commands 快捷鍵＋頁內 HUD。
2. 廣告偵測 selector 一律以真實 DOM fixture 為據，不憑印象寫。

## 技術棧

TypeScript（strict）+ Vite 8 + `@crxjs/vite-plugin` + vitest 4；
音量換算與判斷邏輯集中 `src/core/`（純函式、無 chrome/DOM 依賴）；
平台差異集中 `src/sites/` per-site adapter，站方改版只修外圍。

## 里程碑

- **M0（scaffold）**（done）：Vite + `@crxjs` MV3 擴充套件骨架
- **M1（音量引擎）**（done）：GainNode 接管、每站記憶、CORS fallback
- **M2（popup+badge）**（done）：滑桿與 badge 音量顯示
- **M3（快捷鍵+HUD）**（done）：commands 快捷鍵、全螢幕安全頁內 HUD
- **M4（廣告偵測+動畫瘋）**（done）：廣告自動靜音/回正 adapter，含分頁級靜音修正
- **M5（雙瀏覽器驗證+打包）**（done，驗收完成 2026-07-26）：README 與打包說明就緒；使用者實機驗收於 1.0.2 通過（1.0.1 的全站靜音 bug 已修，見 `docs/research/2026-07-26-silent-video-rootcause.md`）

進度細節以本檔為準；`~/sideproject/projects.yaml` 的 milestone 欄位是 portfolio 層的簡短摘要說明，不再是唯一真相源。
