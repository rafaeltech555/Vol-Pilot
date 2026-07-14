# 動畫瘋（ani.gamer.com.tw）廣告播放 DOM 特徵研究

研究日期：2026-07-14
方法：直接 fetch 動畫瘋正式頁面與其實際載入的 player JS（一手證據），交叉比對 GitHub/Greasyfork 上的維護中 userscript（二手佐證）。禁止推測，全部結論皆附來源與定位線索。

---

## 0. 證據來源總覽

| # | 來源 | 類型 | URL | 狀態 |
|---|---|---|---|---|
| 1 | 動畫瘋影片頁 HTML | 一手 | `https://ani.gamer.com.tw/animeVideo.php?sn=49644`（2026-07-14 fetch，79886 bytes） | 200 OK |
| 2 | 動畫瘋 player 正式 JS bundle | 一手 | `https://i2.bahamut.com.tw/build/js/anime_player.js?v=1783578030`（頁面 `<script src>` 抓到的實際版本號，2026-07-14 fetch，794182 bytes） | 200 OK，本地存於 scratchpad/anime_player.js |
| 3 | AutoSkip-for-BahaAni userscript | 二手 | `https://raw.githubusercontent.com/hollen9/AutoSkip-for-BahaAni/master/autoskip4bahaani.user.js` | 200 OK；GitHub API 確認 repo 未 archived，`pushed_at: 2020-01-28`（非近期更新，但長年穩定可用，class 名稱與 2026 現行 player JS 完全吻合，見下方交叉比對） |
| 4 | ani-gamer-toolbox（maple3142）repo | 二手（間接） | `https://github.com/maple3142/ani-gamer-toolbox`，`src/adskip.js` | repo `pushed_at: 2024-06-04`（較新），但 `src/adskip.js` 本身只是導流連結到另一個 Greasyfork script（370155），未含 selector 實作，**未查到**其自有 selector 邏輯 |
| 5 | Greasyfork「動畫瘋-自動跳過廣告」(id 407426) | 二手 | `https://greasyfork.org/scripts/407426-.../code/....user.js` | 200 OK，但**腳本主體為空**（只有 metadata header，函式體 `(async function(){})()` 無內容）——**未查到**可用 selector |
| 6 | Greasyfork「跳過動畫瘋廣告」(id 370155) | 二手 | `https://greasyfork.org/zh-TW/scripts/370155-...` | 404 Not Found（已下架）——**未查到** |
| 7 | AdguardFilters issue #30059 | 二手 | `https://github.com/AdguardTeam/AdguardFilters/issues/30059` | 已讀，內容僅為使用者回報「片頭廣告未被過濾」+ 截圖，**無** selector 文字內容，**未查到**可用資訊 |

結論：最可靠、最新鮮的證據就是來源 #1/#2（動畫瘋現行實際 JS，2026-07-14 抓取），來源 #3（2020 年 userscript）作為交叉驗證，證實其中兩個 class 名稱（`nativeAD-skip-button`、`vast-skip-button`）自 2020 年至 2026 年現行 player 完全未變，穩定性高。

---

## 1. Player 架構總覽（來自 anime_player.js 一手程式碼）

### 1.1 Player 容器與 video 元素建立

`anime_player.js` 內建立 player 的程式碼：

```js
Ko=document.getElementById("video-container");
Nn.breakPoint=Ko.dataset.videoBreakPoint;
var vr=document.createElement("video-js");
vr.className="video-js vjs-default-skin",vr.id="ani_video",vr.poster=Ko.dataset.videoPoster;
var Xo=document.createElement("source");
Xo.src=h0,Xo.type="application/x-mpegURL",vr.appendChild(Xo),Ko.appendChild(vr);
...
var he=B("ani_video",{preload:"auto",techOrder:["html5"],...})
```

（`B` 即 video.js 的建構函式，`he` 為 player instance）

- HTML 原始頁面只有空的 `<div id="video-container">`（confirm via `gamer-video.html` 第 572 行：`<div id="video-container" ...></div>`）。
- player 實際 DOM 是由 JS 動態建立：`<video-js id="ani_video" class="video-js vjs-default-skin">`，video.js 初始化後這個元素會變成 player 的根 wrapper（`player.el()`），內含真正的 `<video>` tag。
- **監看目標建議：`#ani_video`**（player 根元素），觀察其 `classList` 變化即可判斷廣告狀態，不需要另外找廣告專屬容器。

### 1.2 廣告型態（多種輪替）

程式碼中定義廣告型態陣列與輪替邏輯：

```js
var mr=[["video"],["ima"],["rewarded"],["native"],["PAD"]],gr=30,
e0=class extends Z_{
  ...
  #d(){
    if(!this.#i.enableAd){this.#e();return}
    switch(this.#E(qt.SHOW),this.#g()){
      case"video":this.#p(gr);break;
      case"rewarded":this.#v();break;
      case"ima":this.#T(this.#t);break;
      case"native":this.#y(gr-this.#_());break;
      case"PAD":this.player.pause();let e=getMinorAd();
        this.#i.adId=e?e[0]:"",this.#i.adUrl=e?e[1]:"",this.#i.adSid=e?e[2]:"",
        this.#p(gr-this.#_());break;
      default: /* 錯誤訊息 */
    }
  }
  ...
}
B.registerPlugin("adHandler",e0);
```

`mr` 陣列的順序即輪替優先序，`"video"` 排最前 → 這是最常見、預設的廣告型態（HLS 影片廣告，見 1.3）。其餘型態（`ima`＝Google IMA VAST、`rewarded`＝獎勵廣告、`native`＝發布商原生廣告、`PAD`＝付費/次要廣告）為輪替備援，選用邏輯見 `#h()`。

**這五種廣告型態各自的 DOM 特徵不同**（詳見第 2 節），但有一個**共同、跨型態、頂層的 class**可作為單一偵測點：`vjs-anigamer-m3u8-ad-playing`（見 1.3 節）。

---

## 2. 各廣告型態的 DOM 特徵細節

### 2.1 頂層／跨型態指標：`vjs-anigamer-m3u8-ad-playing`（強烈建議監看此 class）

此 class 掛在 `player` 根元素（即 `#ani_video`）上，由頂層 state machine（`s0` class，`m3u8` plugin）依 `state.playingAd` 布林值驅動：

```js
handleStateChanged(e){
  e.changes.playingAd && (
    e.changes.playingAd.to
      ? this.player.addClass("vjs-anigamer-m3u8-ad-playing")
      : this.player.removeClass("vjs-anigamer-m3u8-ad-playing")
  ),
  ...
}
```

`playingAd` state 何時被設為 `true`／`false`：

```js
// 進廣告：
#T(){
  return new Promise((e,t)=>{
    this.setState({playingAd:!0,playingVideo:!1}),
    this.trigger("playingAd"),
    this.player.adHandler().play(this.state.videoSn,this.#r,()=>{e()})
  }).catch(e=>console.error(e))
}

// 廣告結束、切回正片：
let u=()=>{
  this.#f(qt.REMOVE),
  this.setState({playingAd:!1,playingVideo:!0}),
  this.trigger({type:"videoLoaded",detail:{videoSn:this.state.videoSn}}),
  a({videoSn:this.state.videoSn})
};
this.player.one(...)  // loadedmetadata 之類事件觸發 u()
```

**結論：`document.querySelector('#ani_video').classList.contains('vjs-anigamer-m3u8-ad-playing')` 為 true ⇔ 廣告播放中；變回 false ⇔ 已切回正片。** 這是最單純、跨所有廣告型態（video/ima/rewarded/native/PAD）皆會觸發的訊號，因為它是頂層 state machine 統一管理的。

### 2.2 adHandler 層另有一組相近但不完全相同的 class：`vjs-anigamer-ad-playing`

```js
#b(){
  this.#o || (
    this.#o=!0,
    this.player.el().classList.add("vjs-anigamer-ad-playing"),
    fetch("/ajax/videoCastcishu.php?s="+this.#i.adSid+"&sn="+this.#t)
  )
}
#f(){
  this.player.el().classList.remove("vjs-anigamer-ad-playing"),
  fetch("/ajax/videoCastcishu.php?s="+this.#i.adSid+"&sn="+this.#t+"&ad=end")
    .then(()=>{this.#e()})
}
```

- `#b()` 在**第一次**廣告開始播放時觸發（`adHandler` plugin 的 `AD_EVENTS.START`），對 `player.el()`（同樣是 `#ani_video`）加上 `vjs-anigamer-ad-playing`，同時打點 `/ajax/videoCastcishu.php?...`（廣告曝光紀錄，非廣告 DOM，但可作輔助訊號）。
- `#f()` 在**所有輪替廣告都播完**（`this.#_()>=gr`，即累積已播放廣告秒數達到門檻 `gr=30`）時觸發，移除該 class，並打 `...&ad=end`，然後呼叫 `this.#e()`（回到正片）。

**注意**：`vjs-anigamer-ad-playing`（adHandler 層）與 `vjs-anigamer-m3u8-ad-playing`（頂層 state machine）是兩個不同 class，但語意基本重疊（廣告開始到廣告全部結束）。建議兩者都監看以提高穩健性，任一存在即判定為廣告中：
```js
el.classList.contains('vjs-anigamer-m3u8-ad-playing') || el.classList.contains('vjs-anigamer-ad-playing')
```

### 2.3 「video」型廣告（最常見，HLS 廣告串流，與正片共用同一個 `<video>` 元素）

Class 名：`K_`，註冊為 `B.registerPlugin("animeAd",K_)`。

```js
K_=class extends Rn{
  #e;#t;#i;#s;#a;#r;#n={};
  constructor(e,t){super(e,t),this.#e=B.dom}
  play(e={}){
    super.play(),
    e.adId||this.destroy(!0),
    this.#a="https://bahamut.akamaized.net/ad/"+e.adId+"/playlist.m3u8",
    this.#r=e.skipTime||30,
    e.skipText||(e.skipText="廣告 %%TIME%% 秒，如何消除廣告？"),
    this.#t=this.#e.createEl("a",{className:"vast-blocker"},{href:e.adUrl,target:"_blank"}),
    this.#t.onclick=t=>{ this.player.paused()?(this.player.play(),t.preventDefault()):this.player.pause() },
    this.#i=this.#e.createEl("div",{className:"vast-skip-button",id:"adSkipButton","style.display":"block"}),
    this.#i.style.display="block",
    this.#i.onclick=()=>{
      if(this.#r<=0){
        this.player.removeClass("vjs-ad-playing"),this.destroy(),this.trigger(this.AD_EVENTS.END);
        return
      }
      window.open("https://ani.gamer.com.tw/animePay.php")
    },
    this.player.el().appendChild(this.#t),
    this.player.el().appendChild(this.#i),
    this.#n={
      loadedmetadata:()=>{ this.trigger(this.AD_EVENTS.START), this.player.play(), this.player.addClass("vjs-ad-playing") },
      play:()=>{ this.#s=setInterval(()=>this.#o(e.skipText),1e3) },
      pause:()=>{ clearInterval(this.#s) },
      ended:()=>{ this.destroy(), this.trigger(this.AD_EVENTS.END) },
      error:()=>{ this.player.removeClass("vjs-ad-playing"), this.destroy(!0) }
    },
    this.player.one("loadedmetadata",this.#n.loadedmetadata),
    this.player.on("play",this.#n.play),
    this.player.on("pause",this.#n.pause),
    this.player.one("ended",this.#n.ended),
    this.player.one("error",this.#n.error),
    this.player.src({src:this.#a,type:"application/x-mpegURL"})   // ← 關鍵：呼叫 player.src()，同一個 player/video 元素換源，不是另開 <video>
  }
  #o(e){
    if(this.#r--,this.#r<=0){
      this.#i.innerHTML='<p class="vast-skip-button-text">點此跳過廣告</p>',
      this.#i.classList.add("enable"),
      clearInterval(this.#s);
      return
    }
    this.#i.innerHTML=`<p class="vast-skip-button-text">${e.replace("%%TIME%%",this.#r)}</p>`
  }
  destroy(e=!1){
    super.destroy(e);
    for(const t in this.#n) this.player.off(t,this.#n[t]);
    this.player.src()==this.#a && this.player.pause(),
    this.player.removeClass("vjs-ad-playing"),
    this.#t && (this.#t.remove(),this.#t=null),
    this.#i && (this.#i.remove(),this.#i=null),
    clearInterval(this.#s)
  }
}
```

**要點**：
- 廣告來源：`https://bahamut.akamaized.net/ad/{adId}/playlist.m3u8`，用 `this.player.src({src, type:"application/x-mpegURL"})` 換源 —— **同一個 `<video>` 元素**（video.js 的 tech 換源，不是插入新 `<video>` tag）。
- 開始播放：對 `player`（`#ani_video`）加 class **`vjs-ad-playing`**（注意：不是 `vjs-anigamer-ad-playing`，是另一個更短的 class，三者並存）。
- 動態插入兩個子元素到 `player.el()`（即 `#ani_video` 內）：
  - `<a class="vast-blocker">`：點擊會暫停/播放（點擊穿透保護層），`href` 指向廣告連結
  - `<div class="vast-skip-button" id="adSkipButton" style="display:block">`：跳過廣告按鈕
    - 倒數期間：`innerHTML` 為 `<p class="vast-skip-button-text">廣告 {n} 秒，如何消除廣告？</p>`
    - 倒數結束、可跳過時：`innerHTML` 換成 `<p class="vast-skip-button-text">點此跳過廣告</p>`，且**自身多加一個 `enable` class** → 判斷「可跳過」用 `#adSkipButton.enable` 或 `.vast-skip-button.enable`
- 結束/銷毀：移除 `vjs-ad-playing`、移除 `.vast-blocker` 與 `#adSkipButton` 兩個元素、`clearInterval`。

### 2.4「ima」型廣告（Google IMA SDK / VAST，走 doubleclick.net，另開廣告容器、不一定共用主 `<video>`）

Class 名：`X_`，註冊為 `B.registerPlugin("imaAd",X_)`。

```js
X_=class extends Rn{
  #l(){
    this.#a=this.player.el().querySelector("video"),
    this.#e=this.#s.createEl("div",{className:"video-google-AD"}),
    this.#t=this.#s.createEl("div",{className:"video-google-AD-ima-content"}),
    this.#i=this.#s.createEl("div",{className:"video-google-AD-custom-mask",innerHTML:'<div class="btn-google-AD-play"></div>'}),
    this.#i.onclick=()=>{this.#o&&this.#o.resume()},
    this.#e.appendChild(this.#t),
    this.#e.appendChild(this.#i),
    this.player.el().appendChild(this.#e),
    this.#n=new google.ima.AdDisplayContainer(this.#t,this.#a)
  }
  play(e,t=null){
    super.play(),
    t=t||"https://pubads.g.doubleclick.net/gampad/ads?iu=/1017768/ANI_PREROLL&description_url=...&output=vast&...",
    this.#n||this.#l(),
    this.#r=new google.ima.AdsLoader(this.#n),
    ...
    this.#n.initialize(),
    this.#e.classList.remove("vjs-hidden"),      // ← 顯示廣告容器
    let s=new google.ima.AdsRequest;
    s.adTagUrl=t, ...
    this.#r.requestAds(s),
    this.player.controlBar.hide(),
    this.startAdTimeout()
  }
  #u(e){
    ...
    this.#o=e.getAdsManager(this.#a,t),
    this.#o.setVolume(.3),                        // ← 廣告音量由 IMA AdsManager 獨立控制，非主 <video> 的 volume/muted！
    this.#o.addEventListener(google.ima.AdEvent.Type.STARTED,this.#d.bind(this)),
    ...
  }
  #d(e){
    switch(e.getAd().isLinear()||this.destroy(!0), e.type){
      case google.ima.AdEvent.Type.STARTED:
        this.#i.classList.remove("active"), this.trigger(this.AD_EVENTS.START); break;
      case google.ima.AdEvent.Type.SKIPPED:
      case google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED:
      case google.ima.AdEvent.Type.ALL_ADS_COMPLETED:
        this.#i.classList.remove("active"), this.destroy(), this.trigger(this.AD_EVENTS.END); break;
      case google.ima.AdEvent.Type.PAUSED:
        this.#i.classList.add("active"); break;
      case google.ima.AdEvent.Type.RESUMED:
        this.#i.classList.remove("active"); break;
    }
  }
  destroy(e=!1){
    super.destroy(e),
    this.#o&&(this.#o.destroy(),this.#r.contentComplete(),this.#o=null),
    this.#r&&this.#r.destroy(),
    this.player&&this.player.controlBar.show(),
    this.#e&&this.#e.classList.add("vjs-hidden")    // ← 廣告結束：容器加回 vjs-hidden
  }
}
B.registerPlugin("imaAd",X_);
```

**要點（重要，影響靜音策略）**：
- 廣告容器：`.video-google-AD`（外層）> `.video-google-AD-ima-content`（IMA 渲染區）+ `.video-google-AD-custom-mask`（含 `.btn-google-AD-play` 手動播放遮罩）。
- 顯示／隱藏用 `classList.remove/add("vjs-hidden")` 切換，而不是元素新增/移除。
- **音量控制走 `AdsManager.setVolume()`（Google IMA API），不是 HTML5 `<video>.muted` / `.volume`**。若只對 `<video>` 元素做靜音，對 ima 型廣告的聲音**很可能無效**——這點在動畫瘋的 fixture／實作中要特別處理（需偵測到 `.video-google-AD` 存在時改用其他策略，或提示使用者這類廣告無法用純 DOM 靜音法處理，需另外研究 IMA SDK hook）。
- IMA 廣告請求 URL：`https://pubads.g.doubleclick.net/gampad/ads?iu=/1017768/ANI_PREROLL&...`（可作為網路請求層級的輔助偵測訊號）。

### 2.5「native」型廣告（發布商原生廣告，`Y_` class，非影片）

```js
Y_=class extends Rn{
  #p(){
    if(!(window.googletag&&googletag.apiReady))return;
    this.#t=this.#e.createEl("div",{className:"video-google-AD"}),
    this.#i=this.#e.createEl("div",{className:"nativeAD-skip-button",innerHTML:"<p>廣告載入中...</p>"}),
    this.#i.onclick=()=>{
      if(this.#i.classList.contains("enable")){
        this.trigger(this.AD_EVENTS.END),this.destroy();return
      }
      window.open("https://ani.gamer.com.tw/animePay.php")
    },
    ...
  }
  ...
}
```

- 跳過按鈕 class：`nativeAD-skip-button`，準備好可跳過時同樣加上 **`enable`** class（`.nativeAD-skip-button.enable`）—— 這正是 2020 年 AutoSkip-for-BahaAni userscript 使用的 selector，**六年後現行 player 依然完全吻合**，證實此 class 命名相當穩定。
- googletag slot：`/1017768/AD_desktopweb_preroll_button_left`（在別處 `skipCountDown` 附近程式碼看到，`this.#s.defineSlot("/1017768/AD_desktopweb_preroll_button_left",[[336,280]],zo)`）。

### 2.6「PAD」型（付費/次要廣告，`getMinorAd()`）

僅在 `#d()` 的 `case"PAD"` 分支看到呼叫 `getMinorAd()` 取得 `[adId, adUrl, adSid]` 陣列後，仍是走 `#p()`（即 2.3 節的 `K_`／`vast-skip-button` 邏輯），**沒有獨立的 DOM class**，可視為 2.3 節的變形（來源不同，DOM 特徵相同）。

### 2.7 廣告載入中的 loading 遮罩

```js
#n = this.#e.createEl("div",{className:"video-adHandler-background-blocker"}),
// switch(e){ case qt.HIDE: this.#n.classList.remove("loading"), ...; case qt.SHOW: this.#n.classList.add("loading"), ... }
```

- `.video-adHandler-background-blocker`：廣告載入中的黑幕遮罩，內含 `loading` class 開關（`qt.SHOW`/`qt.HIDE`）與一張 loading 圖 `https://i2.bahamut.com.tw/anime/loading-apng1f.png`。這是「廣告即將開始／載入中」的**前置**訊號，可能比 `vjs-anigamer-m3u8-ad-playing` 更早出現。

---

## 3. 交叉驗證：AutoSkip-for-BahaAni userscript（2020）

來源：`https://raw.githubusercontent.com/hollen9/AutoSkip-for-BahaAni/master/autoskip4bahaani.user.js`（GitHub repo 未 archived，最後 push 2020-01-28）

```js
var sn_PlayButton = ".vjs-big-play-button .vjs-hidden",
    sn_agree = ".choose-btn-agree",
    sn_skipAds = ".nativeAD-skip-button.enable",
    sn_fullscreen = ".vjs-fullscreen-control";
...
function invHandler_parseAdsWaitTime(){
    var text = $(sn_skipAds).text();
    if (text === "點此跳過廣告") {
        clearInterval(parseAds_interval);
        $(sn_skipAds).click();
    }
}
```

**交叉比對結果**：`.nativeAD-skip-button.enable` 與現行（2026-07-14）`anime_player.js` 中的 `Y_` class（2.5 節）完全一致；且 script 註解中出現 `.vast-skip-button`（K_ class，2.3 節）字樣，兩者皆與一手證據吻合。這代表這組 class 命名至少從 2020 年沿用至今（6 年+），可信度高、適合寫進 fixture。

（Greasyfork 上其餘兩個候選 script 分別為：370155 已 404 下架、407426 主體為空，皆**未查到**可用內容，不納入交叉比對。）

---

## 4. 廣告開始 / 結束的 DOM 行為總結

### 廣告開始（無論哪種 type）
1. （可能先出現）`#ani_video` 內插入 `.video-adHandler-background-blocker.loading` 遮罩（loading 中）。
2. `#ani_video` 這個 player 根元素被加上：
   - `vjs-anigamer-m3u8-ad-playing`（頂層 state machine，**建議主要監看點**）
   - `vjs-anigamer-ad-playing`（adHandler 層，首次進廣告輪替時）
   - 若為 `video`/`PAD` 型：額外加 `vjs-ad-playing`，並在 `#ani_video` 內插入 `.vast-blocker` 與 `#adSkipButton.vast-skip-button` 兩個新元素，`<video>` 的 `src` 被換成廣告 m3u8。
   - 若為 `ima` 型：`#ani_video` 內插入 `.video-google-AD` 容器（原本可能不存在，或存在但帶 `vjs-hidden`，此時移除 `vjs-hidden`），主 `<video>` 本身不換源，音量由獨立的 `google.ima.AdsManager` 控制。
   - 若為 `native` 型：插入 `.video-google-AD` + `.nativeAD-skip-button`，非影片形式（發布商素材）。

### 廣告結束、切回正片
1. 對應 type 的 destroy：移除 `vjs-ad-playing` / `.vast-blocker` / `#adSkipButton`（`video` 型）；或 `.video-google-AD` 加回 `vjs-hidden`（`ima` 型）。
2. 若所有輪替廣告播畢（`#_()>=gr`，累積秒數達門檻）：`#f()` 觸發，移除 `vjs-anigamer-ad-playing`。
3. 頂層 state machine：`playingAd` state 變 `false` → 移除 `vjs-anigamer-m3u8-ad-playing`；同時 `playingVideo` 變 `true`，觸發 `videoLoaded` 事件，正片 `<video>` 換回正片 src（`video` 型場景下就是同一個 `<video>` 元素再次 `src()` 換源）。

### 廣告與正片是否共用同一個 `<video>`
- **`video`／`PAD` 型（最常見，優先輪替）：是，同一個 `<video>` 元素**，只是透過 `player.src({src, type:"application/x-mpegURL"})` 換源（先指到 `bahamut.akamaized.net/ad/{id}/playlist.m3u8`，結束後再換回正片 m3u8）。
- **`ima` 型：不一定**——IMA SDK 透過 `AdDisplayContainer` 可能在獨立容器內渲染自己的廣告播放介面，音量獨立於主 `<video>`。
- **`native` 型：非影片**，純圖文/互動廣告 div。

---

## 5. 給 Vol-Pilot 的具體建議（監看容器與 selector）

```js
const PLAYER_ROOT_SELECTOR = '#ani_video';

// 廣告中判斷（任一為 true 即視為廣告播放中）：
function isAdPlaying(root) {
  return root.classList.contains('vjs-anigamer-m3u8-ad-playing')  // 首選：頂層 state machine
      || root.classList.contains('vjs-anigamer-ad-playing')       // adHandler 層
      || root.classList.contains('vjs-ad-playing');                // video/PAD 型專屬
}

// 輔助訊號（可選，用來更早偵測「即將進廣告」）：
// root.querySelector('.video-adHandler-background-blocker.loading')

// video 型廣告的跳過按鈕（可跳過時）：
// root.querySelector('#adSkipButton.enable') || root.querySelector('.vast-skip-button.enable')

// native 型廣告的跳過按鈕（可跳過時）：
// root.querySelector('.nativeAD-skip-button.enable')

// ima 型廣告容器是否顯示中：
// root.querySelector('.video-google-AD:not(.vjs-hidden)')
```

**MutationObserver 建議**：對 `#ani_video`（`{attributes:true, attributeFilter:['class'], childList:true, subtree:true}`）監看，class 變化即觸發判斷 `isAdPlaying()`；同時對主 `<video>` 元素（`root.querySelector('video')`）在廣告中執行 `video.muted = true`，正片恢復時 `video.muted = false`。

**已知限制（需在 fixture／PR 描述中註記）**：
- 上述靜音策略對 `video`/`PAD` 型廣告有效（同一 `<video>` 元素）。
- 對 `ima` 型廣告效果**未經證實可能無效**，因其音量由 Google IMA `AdsManager.setVolume()` 獨立控制，且渲染可能不經過主 `<video>` 元素；若要覆蓋，需另外 hook `google.ima.AdsManager`（例如透過 `AdsManager.setVolume(0)`），此為**未查到**、需要額外研究的範圍，本次任務未深入。
- `native` 型廣告無聲音疑慮（非影片素材），可忽略。

---

## 6. 「未查到」清單（誠實列出）

- Greasyfork script 370155：已 404，無法取得內容。
- Greasyfork script 407426：頁面可存取，但腳本主體為空，無實作內容。
- ani-gamer-toolbox 的 adskip.js 本身無 selector 邏輯（只是導流連結）。
- 是否存在其他更新（2024–2026）且維護中、內含完整 selector 實作的 userscript：搜尋範圍內未查到（AutoSkip-for-BahaAni 雖是 2020 年最後更新，但其 selector 與現行一手 JS 完全吻合，故仍採用作為交叉驗證）。
- IMA 型廣告若要做「靜音」的具體 hook 方式（`AdsManager.setVolume()` 覆蓋時機、是否可從 content script 存取到該 instance）：未深入研究，超出本次任務範圍。
