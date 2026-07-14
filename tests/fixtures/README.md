# 動畫瘋（ani.gamer.com.tw）廣告偵測 fixtures（M4 gamer-ani adapter 測試用）

來源：2026-07-14 直接 fetch 動畫瘋影片頁與其實際載入的 `anime_player.js`（一手證據），交叉比對
`AutoSkip-for-BahaAni` userscript（2020，二手佐證）。完整研究過程與逐行程式碼引用見
`docs/research/gamer-ani-ad-dom.md`（入庫版，與研究當下 scratchpad 內容一致）。

**這兩份 fixture 是依研究結論重建的最小 DOM，不是瀏覽器直接存檔**（動畫瘋 player 是 video.js
動態產生的 DOM，直接存檔會夾帶整份 SPA 與大量與判斷邏輯無關的節點）。重建時只保留研究檔證實
存在、且與廣告判斷邏輯直接相關的元素與 class；`待真實廣告播放時人工確認`——這點在 M4 驗收與
未盡事項中列出。

## 研究結論摘要（詳見 docs/research/gamer-ani-ad-dom.md）

- **監看容器**：`#ani_video`（video.js 初始化後的 player 根元素，`anime_player.js` 用
  `document.createElement('video-js')` 動態建立並設 `id="ani_video"`；原始 HTML 只有空的
  `<div id="video-container">`，這個 id 是 JS 跑完才出現）。
- **廣告中判斷（任一 class 存在即為廣告播放中）**：
  - `vjs-anigamer-m3u8-ad-playing`（頂層 state machine，依 `playingAd` state 加/移除，涵蓋全部
    廣告型態：video/ima/rewarded/native/PAD）
  - `vjs-anigamer-ad-playing`（adHandler 層，第一次進廣告輪替時加上，全部輪替廣告播完才移除）
  - `vjs-ad-playing`（video/PAD 型廣告專屬，`K_` class 加上；與正片共用同一個 `<video>`，只是
    `player.src()` 換源）
- **video 型廣告（最常見）額外子元素**（開始時插入、結束時移除）：
  - `<a class="vast-blocker">`：點擊穿透保護層
  - `<div class="vast-skip-button" id="adSkipButton">`：跳過廣告按鈕，倒數期間文字為
    「廣告 N 秒，如何消除廣告？」，可跳過時加 `enable` class 且文字換成「點此跳過廣告」
- **class 由頂層 state machine／adHandler 加減驅動，非輪詢**：`MutationObserver` 監看
  `#ani_video` 的 `attributes`（`attributeFilter: ['class']`）即可捕捉廣告開始/結束，不需要監看
  子樹或輪詢。
- **ima 型廣告**（Google `AdsManager` 獨立控制音量，走 `.video-google-AD` 容器）：若其廣告
  `<video>` 元素進入 DOM，會被 M1 的 `media-tracker` 掃到並吃同一個共用 `GainNode`，`gain=0`
  對它同樣有效，因此本次 fixture 不需要為 ima 型另建一份（`isAdPlaying()` 判斷仍只看
  `#ani_video` 的三個 class，這三個 class 涵蓋所有型態，ima 型不例外）。

## Fixture 清單

| 檔案 | 狀態 | 對應研究檔章節 |
|---|---|---|
| `gamer-ani-ad.html` | 廣告播放中：`#ani_video` 帶三個廣告 class＋`vast-blocker`／`#adSkipButton` | §1.1、§2.1–2.3、§5 |
| `gamer-ani-normal.html` | 正片播放中：`#ani_video` 無廣告 class、無廣告子元素 | §1.1、§4 |

## 已知限制 / 待辦

- 這兩份 fixture 是「依現行 `anime_player.js` 原始碼推導出的預期 DOM 結構」，**尚未在真實廣告
  播放時用瀏覽器 DevTools 現場核對過**。M4 驗收後應找一次真實動畫瘋廣告播放，人工核對
  `#ani_video` 的實際 `classList` 是否與本 fixture 一致，若有出入回來更新這兩份檔案與
  `docs/research/gamer-ani-ad-dom.md`。
- ima 型（Google IMA）廣告的獨立音量控制（`AdsManager.setVolume()`）不受本專案 GainNode 靜音
  影響，這是已知限制，非本次 fixture 或 adapter 要解決的範圍（見研究檔 §2.4、§5 已知限制）。
