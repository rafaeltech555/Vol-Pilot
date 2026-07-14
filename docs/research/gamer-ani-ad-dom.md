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

---

## §7 rewarded 廣告補充研究（2026-07-14 追加）

方法：官方文件 fetch（developers.google.com/publisher-tag、support.google.com/admanager、developer.chrome.com/docs/extensions）+ 重新 fetch 動畫瘋現行 `anime_player.js`（`https://i2.bahamut.com.tw/build/js/anime_player.js?v=1783578030`，2026-07-14 二次 fetch，size 794182 bytes，與 §0 來源#2 為同一版本）+ 直接 curl 抓取 `securepubads.g.doubleclick.net/tag/js/gpt.js`（116356 bytes，200 OK）驗證其內容。全部證據附來源 URL；查不到者標「未查到」。

### 7.1 問題1：GPT rewarded web ads 官方文件

**`#goog_rewarded` URL fragment 的加上/移除時機：官方文件中未查到。**
- 搜尋範圍涵蓋：`developers.google.com/publisher-tag/samples/display-rewarded-ad`（200 OK，可讀）、`developers.google.com/publisher-tag/guides/get-started`（200 OK）、`developers.google.com/publisher-tag/guides/rewarded-ads`（404 Not Found，此頁不存在）、`support.google.com/admanager/answer/9116812`（Traffic rewarded ads for web，200 OK）、`support.google.com/admanager/answer/6023110`（SafeFrame，200 OK）——皆**未提及**任何 URL fragment / hash / `history.pushState` 相關行為。
- 直接 curl 抓取 GPT loader 本體 `https://securepubads.g.doubleclick.net/tag/js/gpt.js`（2026-07-14，116356 bytes，200 OK）並 grep `"rewarded"` 字串：**0 個匹配**。說明 rewarded 廣告的實際邏輯（含可能的 URL fragment 操作）是由 gpt.js 動態載入的其他 module 執行，非本檔靜態可查；受任務效率上限限制，未再深入追蹤該動態 module。
- Web 搜尋（多組關鍵字：`"goog_rewarded" hash`、`goog_rewarded url fragment`、`back button hijacking goog_rewarded` 等）皆未命中任何提及此 fragment 的官方或社群文件。
- **結論：`#goog_rewarded` fragment 行為屬未公開的 GPT 內部實作細節，Google 官方文件未記載其加上/移除時機。** 使用者截圖觀察到的現象（廣告顯示時 URL 出現 `#goog_rewarded`）是實測經驗證據，但沒有官方文件可佐證其精確語意（例如是否在 `rewardedSlotClosed`／`rewardedSlotGranted` 時移除）。**Vol-Pilot 若要用此 fragment 做偵測，建議視為「觀察到的經驗訊號」而非「文件保證的 API 行為」，需搭配 §7.2 的 DOM/class 訊號做雙重驗證，不可單獨依賴。**

**DOM 結構（container / iframe）：部分官方確認，部分僅社群佐證。**
- 官方確認（`developers.google.com/publisher-tag/samples/display-rewarded-ad`）：「Unlike other ad types, it's not necessary to define a `<div>` for rewarded ads. Rewarded ads automatically create and insert their own container into the page when an ad fills.」→ 不需預先定義 `<div>`，GPT 於廣告填入時自動建立並插入容器。
- 官方確認（`support.google.com/admanager/answer/9116812`，Traffic rewarded ads for web）：「GPT creates an `ins` element at the bottom of the `body` element」，該元素初始 `display:none`（此為 GPT out-of-page slot 的一般行為，非 rewarded 專屬敘述，但 rewarded 屬於 out-of-page 格式，見 7.2 一手程式碼證實）。
- iframe id 命名模式 `google_ads_iframe_*`：**官方文件未查到**明確記載此命名規則；僅由第三方技術指南佐證（例：`https://www.thyngster.com/guide-to-tracking-google-ad-manager-impressions-and-clicks/` 描述格式為 `google_ads_iframe_<adUnitPath>_<n>`）。此為社群觀察，非 Google 官方保證的穩定 API 命名。
- iframe 來源網域：**未查到**官方文件明確列出 rewarded 廣告 iframe 的具體網域。可查證的相關事實：GPT loader 本身由 `securepubads.g.doubleclick.net` 提供（本次直接 curl 確認 200 OK）；SafeFrame 官方文件（`support.google.com/admanager/answer/6023110`）僅描述 SafeFrame 通訊機制，未列出具體網域；社群來源指向 SafeFrame 內容常見網域為 `tpc.googlesyndication.com`，廣告請求走 `pubads.g.doubleclick.net`（此與既有 §2.4 IMA 廣告請求網域 `pubads.g.doubleclick.net/gampad/ads` 一致，屬同一 Google 廣告基礎設施），但這兩者皆**非本次直接一手驗證**，列為社群佐證層級。

**Event 名稱：官方文件 + 一手程式碼雙重確認。**
- `developers.google.com/publisher-tag/reference` 頁面列出的 rewarded 事件類別：`RewardedSlotReadyEvent`、`RewardedSlotGrantedEvent`、`RewardedSlotClosedEvent`、`RewardedSlotVideoCompletedEvent`（該頁另有 `RewardedSlotVideoCompletedEvent`，動畫瘋現行程式碼未使用到此事件）。
- **一手程式碼強力佐證**（見 7.2）：動畫瘋 `anime_player.js` 的 `rewardedAd` plugin 實際呼叫 `pubads().addEventListener("rewardedSlotReady", ...)`、`addEventListener("rewardedSlotGranted", ...)`、`addEventListener("rewardedSlotClosed", ...)` 三個事件名稱字串，與官方 reference 頁面列出的類別名稱（去除 `Event` 後綴、轉 camelCase）完全吻合，交叉驗證通過。

### 7.2 問題2：anime_player.js 現行 rewarded 分支 `#v()` 一手程式碼

來源：`https://i2.bahamut.com.tw/build/js/anime_player.js?v=1783578030`，2026-07-14 重新 fetch，794182 bytes（與 §0 版本相同，版號未變）。

**`#v()` 呼叫鏈（adHandler 層，`e0` class）：**

```js
#v(){
  this.#a || (
    this.#a = this.player.rewardedAd(),
    this.#m(this.#a, "rewarded")
  ),
  this.#a.play()
}
```

呼叫 `this.player.rewardedAd()` —— 這是 video.js plugin，實際定義為 `J_` class，`B.registerPlugin("rewardedAd", J_)`。

**`rewardedAd` plugin（`J_` class）實際內容 —— 確認直接呼叫 googletag rewarded：**

```js
var Q_ = { video: "/1017768/AD_rwdweb_ani_videorewarded" },
J_ = class extends Rn {
  #e; #t; #i;
  constructor(e, t) {
    super(e, t),
    this.#e = window.googletag || { cmd: [] },
    this.#i = !1,
    this.#s()
  }
  play() {
    super.play(),
    this.#e.pubads || this.destroy(!0),
    this.#t || (
      this.#t = this.#e.defineOutOfPageSlot(
        Q_.video,
        this.#e.enums.OutOfPageFormat.REWARDED
      ).addService(this.#e.pubads()),
      this.#e.enableServices()
    ),
    this.#i = !1,
    this.#e.display(this.#t),
    this.startAdTimeout()
  }
  #s() {
    this.#e.pubads && (
      this.#e.pubads().addEventListener("rewardedSlotReady", e => {
        e.slot === this.#t && (
          this.clearAdTimeout(),
          document.querySelector("body").classList.add("rewardedFix"),
          e.makeRewardedVisible(),
          this.trigger(this.AD_EVENTS.START)
        )
      }),
      this.#e.pubads().addEventListener("rewardedSlotGranted", e => {
        e.slot === this.#t && (this.#i = !0)
      }),
      this.#e.pubads().addEventListener("rewardedSlotClosed", e => {
        this.trigger(this.#i ? this.AD_EVENTS.END : this.AD_EVENTS.CANCEL),
        this.destroy()
      })
    )
  }
  getAdTimeoutTime() { return 3e3 }
  destroy(e = !1) {
    super.destroy(e),
    this.#t && (this.#e.destroySlots([this.#t]), this.#t = null, this.#i = !1),
    document.querySelector("body").classList.remove("rewardedFix")
  }
};
B.registerPlugin("rewardedAd", J_);
```

**要點（回答問題2的三個子問）：**

1. **是否呼叫 googletag rewarded？是，明確直接呼叫。** `defineOutOfPageSlot("/1017768/AD_rwdweb_ani_videorewarded", googletag.enums.OutOfPageFormat.REWARDED)` —— 標準 GPT rewarded out-of-page slot API，ad unit path 為 `/1017768/AD_rwdweb_ani_videorewarded`（與既有 §2.5 native 型廣告的 `/1017768/AD_desktopweb_preroll_button_left`、§2.4 ima 型的 `/1017768/ANI_PREROLL` 屬同一 network code `1017768`）。

2. **播 rewarded 時 `#ani_video` 會不會也加上 `vjs-anigamer-m3u8-ad-playing`？會，且是「整個廣告輪替 break」層級的訊號，非特定於某一 type。** 依據 §1.3／§2.1 既有摘錄：頂層 state machine（`s0` class）的 `#T()` 在**呼叫 `adHandler().play()` 之前**就先 `setState({playingAd:!0, playingVideo:!1})`，此時尚未決定會輪到哪一種廣告 type（`video`/`ima`/`rewarded`/`native`/`PAD`），故不論最終選中 rewarded 與否，`vjs-anigamer-m3u8-ad-playing` 一律在整個廣告 break 開始時就加到 `player`（即 `#ani_video`）上，直到全部廣告輪替播畢才移除。**同理 adHandler 層的 `vjs-anigamer-ad-playing`（`#b()`）也會被觸發**：因為 `J_`（`rewardedAd`）與其他型態一樣繼承共同基底類別 `Rn`（本次一手程式碼確認其真名為 `W_`，`AD_EVENTS=Object.freeze({START:"start",END:"end",ERROR:"error",CANCEL:"cancel"})`），且 `e0.#m(e,t)` 對任何 ad 型態 plugin 一視同仁掛上 `AD_EVENTS.START → this.#b()`（加 class + 打點 `/ajax/videoCastcishu.php`）；`rewardedAd` 在 `rewardedSlotReady` handler 內明確 `this.trigger(this.AD_EVENTS.START)`，故會觸發 `#b()`。**但 rewarded 不會加上 `vjs-ad-playing`**（那是 `K_`「video」型專屬，§2.3），也不會插入 `.vast-blocker`／`#adSkipButton` 之類的 video 型 DOM 元素——rewarded 走 googletag out-of-page slot，容器由 GPT 自動建立（見 7.1），不是 anime_player.js 自行插入的 DOM。

3. **rewarded 結束（`rewardedSlotClosed`／`rewardedSlotGranted`）後怎麼回到正片：**
   - `rewardedSlotGranted` 觸發時：僅設定內部旗標 `this.#i = !0`（記錄「已 granted / 已看完拿到獎勵」），**不會**立即結束或關閉廣告——rewarded 廣告的關閉時機是使用者自行關閉（或影片播完）觸發的 `rewardedSlotClosed`。
   - `rewardedSlotClosed` 觸發時：`this.trigger(this.#i ? this.AD_EVENTS.END : this.AD_EVENTS.CANCEL)`——依 granted 旗標決定觸發 `END`（已授予獎勵、正常看完關閉）或 `CANCEL`（中途關閉、未授予獎勵），接著呼叫 `this.destroy()`：執行 `googletag.destroySlots([slot])`、清空 slot 參照、移除 `<body>` 的 `rewardedFix` class。
   - 回到 `e0`（adHandler）層的 `#m()` hook：`AD_EVENTS.END` handler 記錄該 type 的播放時長（`performance.now()` 差值）；`AD_EVENTS.CANCEL` handler 則記錄 `{start:0, end:0}`（**中途取消/未授予的 rewarded 廣告，時長計為 0 秒，不計入累積廣告秒數門檻**）。兩種情況都會把 `"rewarded"` push 進 `#l`（已播型態清單），然後呼叫 `#h()`（輪替決策）。
   - `#h()`：若累積已播秒數 `this.#_() >= gr`（`gr=30`），呼叫 `#f()`——移除 `vjs-anigamer-ad-playing`、打點 `...&ad=end`、呼叫 `this.#e()`（完成回呼，回溯到 §1.3 既有摘錄的 `u()` 流程：`setState({playingAd:!1, playingVideo:!0})`，移除 `vjs-anigamer-m3u8-ad-playing`，觸發 `videoLoaded`，換回正片 src）。若累積秒數未達門檻，則從 `mr` 輪替陣列中挑選下一個尚未播過的型態（且已播過 `ima`／`rewarded` 者不會重複選中同型態——見 `#h()` 中 `s`／`r` 旗標過濾邏輯），遞迴呼叫 `#d()` 播下一個廣告 type，直到累積秒數達標為止。

**結論：rewarded 廣告的靜音策略無法沿用 §2.3（`video`/`PAD` 型的 `<video>.muted`），因為 rewarded 不使用主 `<video>` 元素播放，而是 GPT out-of-page slot（獨立 iframe/容器）。若要對 rewarded 靜音，需要偵測 `#ani_video` 的 `vjs-anigamer-ad-playing` / `vjs-anigamer-m3u8-ad-playing` class（two 一手已確認會觸發）或 `<body>.rewardedFix` class 作為訊號，再對整個 tab 做 `chrome.tabs.update({muted:true})`（見 7.3），而非嘗試對特定 `<video>`／iframe 元素靜音——這與既有 §5 建議的「per-video 靜音」策略不同，需要另立 rewarded 專屬分支（tab 級靜音）。**

### 7.3 問題3：`chrome.tabs.update({muted:true})` 權限需求

來源：`https://developer.chrome.com/docs/extensions/reference/api/tabs`，2026-07-14 直接 curl 抓取原始 HTML（332874 bytes，200 OK，非透過摘要工具二次轉述，逐字比對）。

**`update()` 的 `muted` 參數：不需要任何權限。** 頁面 Permissions 段落原文（逐字引用）：

> "Permissions. Most features don't require any permissions to use. For example: creating a new tab, reloading a tab, navigating to another URL, etc. There are three permissions developers should be aware of when working with the Tabs API. The "tabs" permission — This permission does not give access to the chrome.tabs namespace. Instead, it grants an extension the ability to call tabs.query() against four sensitive properties on tabs.Tab instances: url, pendingUrl, title, and favIconUrl."

`"tabs"` 權限的作用範圍**明確限定於四個敏感屬性**（`url`、`pendingUrl`、`title`、`favIconUrl`），`muted`（`update()` 參數）與 `mutedInfo`（`Tab` 屬性）皆不在此四項之列。頁面官方範例程式（Mute the specified tab 段落）直接示範：

```js
async function toggleMuteState(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const muted = !tab.mutedInfo.muted;
  await chrome.tabs.update(tabId, { muted });
  console.log(`Tab ${tab.id} is ${muted ? "muted" : "unmuted"}`);
}
```

此範例程式碼**沒有** manifest.json 權限宣告的說明或警語，與同頁其他需要 `"tabs"` 權限的範例（會標註需要 `"tabs"`）形成對比。

**`tab.mutedInfo` 讀取權限：不需要 `"tabs"` 權限。** 逐字比對頁面上標註「僅在有 `"tabs"` 權限或 host permissions 時才存在」的屬性，全文（原始 HTML 逐字掃描）只出現 4 處這段限定文字，對應且僅對應 `favIconUrl`、`pendingUrl`、`title`、`url` 四個屬性：

> `favIconUrl`: "This property is only present if the extension has the "tabs" permission or has host permissions for the page."
> `pendingUrl`: "This property is only present if the extension has the "tabs" permission or has host permissions for the page and there is a pending navigation."
> `title`: "This property is only present if the extension has the "tabs" permission or has host permissions for the page."
> `url`: "This property is only present if the extension has the "tabs" permission or has host permissions for the page."

`mutedInfo` 的官方描述文字為（逐字引用，無任何權限限定語句）：

> "mutedInfo — MutedInfo optional — Chrome 46+ — The tab's muted state and the reason for the last state change."

**結論：Vol-Pilot 對動畫瘋（或任何網站）分頁執行 `chrome.tabs.update(tabId, {muted: true})` 與讀取 `tab.mutedInfo`，manifest 完全不需要宣告 `"tabs"` 權限，也不需要 host permissions。** 這與既有 `docs/superpowers/specs/2026-07-14-vol-pilot-design.md` 若已規劃的權限清單可交叉核對：若該 spec 目前有宣告 `"tabs"` 權限僅為了 mute 功能，屬非必要（除非另有需要 `url`/`title`/`favIconUrl` 的用途，例如 per-site adapter 判斷網域）。

### 7.4 本次「未查到」清單（誠實列出，§7 範圍內）

- `#goog_rewarded` URL fragment 加上/移除的精確時機與官方語意：官方文件全數未提及，`gpt.js` loader 本體 grep 不到 "rewarded" 字串（動態載入的子 module 未追蹤），純屬未公開實作細節。
- rewarded 廣告 iframe 的確切 id 命名規則（`google_ads_iframe_*`）與確切來源網域（`tpc.googlesyndication.com` 等）：僅第三方技術部落格佐證，Google 官方文件未查到逐字記載。
- `RewardedSlotVideoCompletedEvent` 的觸發時機與逐字描述：官方 reference 頁面僅列出類別名稱，未能取得逐字描述文字（頁面內容過大，工具擷取受限）；動畫瘋現行程式碼未使用此事件，故未進一步追查。
