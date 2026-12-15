/* 悬浮光碟播放器（可拖动 / 点击展开 / 有暂停键）
   · 点击光碟：展开或收起小面板
   · 面板里：播放·暂停、换歌、关闭
   · 长按或右键光碟：直接换歌
   · 默认曲目 assets/music/flower-dance.m4a；按需加载，首次交互后才开始下载；没有文件时用内置的柔和小调环境音兜底
*/
(function () {
  var DEFAULT_SRC = "assets/music/flower-dance.m4a";
  var DEFAULT_NAME = "花之舞 · Flower Dance";
  var FALLBACK_NAME = "环境音（花之舞未上传）";

  /* ---------------- DOM ---------------- */
  var wrap = document.createElement("div");
  wrap.className = "music-widget";
  wrap.innerHTML =
    '<div class="music-panel" hidden>' +
    '  <div class="mp-head"><span class="mp-title">花之舞 · Flower Dance</span></div>' +
    '  <div class="mp-progress">' +
    '    <span class="mp-time mp-cur">0:00</span>' +
    '    <input class="mp-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="播放进度">' +
    '    <span class="mp-time mp-dur">0:00</span>' +
    '  </div>' +
    '  <div class="mp-row">' +
    '    <button class="mp-btn mp-play" type="button" aria-label="播放或暂停">▶</button>' +
    '    <button class="mp-btn mp-pick" type="button">换歌</button>' +
    '    <button class="mp-btn mp-close" type="button" aria-label="收起">✕</button>' +
    '  </div>' +
    '  <div class="mp-vol">' +
    '    <span class="mp-vol-icon">🔊</span>' +
    '    <input class="mp-vol-range" type="range" min="0" max="100" value="60" step="1" aria-label="音量">' +
    '    <span class="mp-vol-num">60</span>' +
    '  </div>' +
    '  <div class="mp-note">长按光碟也能换歌<br>若你还在放别的音乐，两边会同时响、可能混在一起</div>' +
    '</div>' +
    '<div class="music-disc" role="button" tabindex="0" aria-label="背景音乐：点一下展开">' +
    '  <div class="disc-ring"></div>' +
    '  <div class="disc-label"><span class="disc-icon">♪</span></div>' +
    '</div>';
  document.body.appendChild(wrap);

  var disc = wrap.querySelector(".music-disc");
  var panel = wrap.querySelector(".music-panel");
  var playBtn = wrap.querySelector(".mp-play");
  var pickBtn = wrap.querySelector(".mp-pick");
  var closeBtn = wrap.querySelector(".mp-close");
  var titleEl = wrap.querySelector(".mp-title");
  var seekEl = wrap.querySelector(".mp-seek");
  var curEl = wrap.querySelector(".mp-cur");
  var durEl = wrap.querySelector(".mp-dur");
  var volEl = wrap.querySelector(".mp-vol-range");
  var volNum = wrap.querySelector(".mp-vol-num");
  var volIcon = wrap.querySelector(".mp-vol-icon");

  /* ---------------- 音频 ---------------- */
  var audio = new Audio();
  audio.loop = true;
  audio.preload = "none";
  audio.volume = 0.6;
  var lazyStarted = false;

  var currentName = DEFAULT_NAME;
  var objectUrl = null;
  var usingFallback = false;
  var objectiveSrc = "m4a";

  /* 内置兜底音源：柔和小调琶音（原创，非花之舞） */
  var synth = null;
  function Synth() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    var ctx = new Ctx();
    var master = ctx.createGain();
    master.gain.value = 0.12;
    master.connect(ctx.destination);
    var timer = null;
    // Am – F – C – G 的分解和弦
    var chords = [
      [440.0, 523.25, 659.25, 880.0],
      [349.23, 440.0, 523.25, 698.46],
      [523.25, 659.25, 783.99, 1046.5],
      [392.0, 493.88, 587.33, 783.99]
    ];
    var step = 0;

    function note(freq, t, dur) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.9, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }

    return {
      start: function () {
        if (ctx.state === "suspended") ctx.resume();
        if (timer) return;
        var i = 0;
        function tick() {
          var ch = chords[Math.floor(i / 4) % chords.length];
          var f = ch[i % 4];
          var t = ctx.currentTime + 0.02;
          note(f, t, 1.6);
          if (i % 8 === 0) note(f / 2, t, 2.4);
          i++; step = i;
        }
        tick();
        timer = setInterval(tick, 480);
      },
      stop: function () {
        clearInterval(timer); timer = null;
        try { ctx.suspend(); } catch (e) {}
      },
      setVolume: function (v) {
        try { master.gain.value = 0.12 * Math.max(0, Math.min(1, v)); } catch (e) {}
      }
    };
  }

  function showPanel(show) {
    panel.hidden = !show;
    wrap.classList.toggle("open", show);
  }

  function setPlayingUI(on) {
    wrap.classList.toggle("playing", on);
    playBtn.textContent = on ? "❚❚" : "▶";
    playBtn.setAttribute("aria-label", on ? "暂停" : "播放");
  }

  function ensureSource() {
    if (!usingFallback && !audio.getAttribute("src")) {
      setSource(DEFAULT_SRC, DEFAULT_NAME, false);
    }
  }

  function play() {
    ensureSource();
    lazyStarted = true;
    markPlaying(true);
    startHeartbeat();
    if (usingFallback) {
      if (!synth) synth = Synth();
      if (synth) { synth.start(); setPlayingUI(true); return; }
    }
    audio.play().then(function () { setPlayingUI(true); })
      .catch(function () { useFallback("无法播放，已切到内置环境音"); });
  }

  function pause() {
    markPlaying(false);
    stopHeartbeat();
    if (usingFallback && synth) synth.stop();
    audio.pause();
    setPlayingUI(false);
  }

  function toggle() {
    var on = wrap.classList.contains("playing");
    if (on) pause(); else play();
  }

  function useFallback(msg) {
    usingFallback = true;
    wrap.classList.add("no-seek");
    currentName = FALLBACK_NAME;
    titleEl.textContent = FALLBACK_NAME;
    if (msg) flash(msg);
    play();
  }

  function setSource(src, name, isObject) {
    wrap.classList.remove("no-seek");
    if (objectUrl && objectUrl !== src) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
    if (isObject) objectUrl = src;
    usingFallback = false;
    audio.src = src;
    currentName = name || DEFAULT_NAME;
    titleEl.textContent = currentName;
  }

  var triedMp3 = false;
  audio.addEventListener("error", function () {
    if (objectiveSrc === "m4a" && !triedMp3) {
      triedMp3 = true;
      audio.src = "assets/music/flower-dance.mp3";
      if (wrap.classList.contains("playing")) play();
      return;
    }
    useFallback(null);
  });



  /* ---------------- 其它页面/其它音频检测 ----------------
     浏览器拿不到「别的 App 在放歌」这种系统信息，
     但可以知道「本站另一个标签页正在放」，以及「本页是不是在后台」。
     规则：只要已经有一处在响，本页就不自动播，避免两个声音糊在一起。 */
  var TAB_ID = Math.random().toString(36).slice(2);
  var LOCK_KEY = "vc_music_playing_at";
  var ch = null;
  try { ch = new BroadcastChannel("vc-music"); } catch (e) {}

  function markPlaying(on) {
    try {
      if (on) localStorage.setItem(LOCK_KEY, String(Date.now()));
      else if (localStorage.getItem(LOCK_KEY)) localStorage.removeItem(LOCK_KEY);
    } catch (e) {}
    if (ch) {
      try { ch.postMessage({ type: on ? "play" : "pause", id: TAB_ID }); } catch (e) {}
    }
  }

  function someoneElsePlaying() {
    try {
      var v = parseInt(localStorage.getItem(LOCK_KEY) || "0", 10);
      return v && Date.now() - v < 5000;
    } catch (e) { return false; }
  }

  var heartbeat = null;
  function startHeartbeat() {
    stopHeartbeat();
    heartbeat = setInterval(function () {
      if (!audio.paused || wrap.classList.contains("playing")) markPlaying(true);
    }, 2000);
  }
  function stopHeartbeat() { if (heartbeat) { clearInterval(heartbeat); heartbeat = null; } }

  window.addEventListener("pagehide", function () { markPlaying(false); stopHeartbeat(); });
  window.addEventListener("beforeunload", function () { markPlaying(false); });

  if (ch) {
    ch.onmessage = function (ev) {
      var d = ev.data || {};
      if (d.id === TAB_ID) return;
      if (d.type === "play" && wrap.classList.contains("playing")) {
        // 别的页面开始放了，本页主动让位，避免混音
        pause();
        setNote("另一个页面正在播放，本页已暂停");
      }
    };
  }

  function setNote(txt) {
    var n = wrap.querySelector(".mp-note");
    if (n && txt) n.innerHTML = txt;
  }

  /* ---------------- 自动播放 ---------------- */
  var waitingGesture = false;

  function unlockOnGesture() {
    var evts = ["pointerdown", "touchstart", "keydown", "wheel", "scroll"];
    function once() {
      evts.forEach(function (e) { window.removeEventListener(e, once, true); });
      waitingGesture = false;
      audio.muted = false;
      audio.volume = 0.6;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    }
    evts.forEach(function (e) {
      window.addEventListener(e, once, { once: true, capture: true, passive: true });
    });
  }

  function tryAutoplay() {
    if (document.visibilityState !== "visible") {
      setPlayingUI(false);
      installOneTapStart();
      return;
    }
    if (someoneElsePlaying()) {
      setPlayingUI(false);
      setNote("检测到另一个页面正在播放音乐<br>本页不自动播放，避免两个声音混在一起");
      installOneTapStart();
      return;
    }
    audio.muted = false;
    audio.volume = 0.6;
    var p = audio.play();
    if (!p || !p.then) { setPlayingUI(true); return; }
    p.then(function () {
      setPlayingUI(true);
    }).catch(function () {
      // 被浏览器拦了：先静音播（这样碟片会转），等用户动一下再开声音
      audio.muted = true;
      var q = audio.play();
      if (q && q.then) {
        q.then(function () {
          setPlayingUI(true);
          waitingGesture = true;
          unlockOnGesture();
        }).catch(function () { installOneTapStart(); });
      } else {
        installOneTapStart();
      }
    });
  }

  /* 连静音播放都不行时的兜底：任意一次点击就播 */
  function installOneTapStart() {
    function go() {
      window.removeEventListener("pointerdown", go, true);
      window.removeEventListener("keydown", go, true);
      audio.muted = false;
      audio.volume = 0.6;
      var p = audio.play();
      if (p && p.then) p.then(function () { setPlayingUI(true); }).catch(function () {});
    }
    window.addEventListener("pointerdown", go, { once: true, capture: true });
    window.addEventListener("keydown", go, { once: true, capture: true });
  }

  /* ---------------- 交互 ---------------- */
  var dragging = false, moved = false, startX = 0, startY = 0, originX = 0, originY = 0;
  var pressTimer = null;

  disc.addEventListener("pointerdown", function (e) {
    dragging = true; moved = false;
    startX = e.clientX; startY = e.clientY;
    var r = wrap.getBoundingClientRect();
    originX = r.left; originY = r.top;
    wrap.classList.add("dragging");
    try { disc.setPointerCapture(e.pointerId); } catch (err) {}
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      if (!moved) { picker.click(); }
    }, 700);
  });

  disc.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    if (!moved) return;
    var x = Math.min(Math.max(originX + dx, 6), window.innerWidth - wrap.offsetWidth - 6);
    var y = Math.min(Math.max(originY + dy, 6), window.innerHeight - wrap.offsetHeight - 6);
    wrap.style.left = x + "px";
    wrap.style.top = y + "px";
    wrap.style.right = "auto";
    wrap.style.bottom = "auto";
  });

  disc.addEventListener("pointerup", function (e) {
    dragging = false;
    clearTimeout(pressTimer);
    wrap.classList.remove("dragging");
    if (!moved) {
      var open = !panel.hidden;
      showPanel(!open);
    } else {
      try {
        localStorage.setItem("vc_disc_pos", JSON.stringify({
          l: parseFloat(wrap.style.left), t: parseFloat(wrap.style.top)
        }));
      } catch (err) {}
    }
  });

  disc.addEventListener("contextmenu", function (e) { e.preventDefault(); picker.click(); });
  disc.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showPanel(panel.hidden); }
  });

  playBtn.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
  closeBtn.addEventListener("click", function (e) { e.stopPropagation(); showPanel(false); });


  /* ---------------- 进度条 / 音量 ---------------- */
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), sec = Math.floor(t % 60);
    return m + ":" + (sec < 10 ? "0" + sec : sec);
  }

  var seeking = false;

  function syncProgress() {
    var d = audio.duration;
    if (!isFinite(d) || d <= 0) {
      durEl.textContent = "0:00";
      seekEl.value = 0;
      curEl.textContent = "0:00";
      return;
    }
    durEl.textContent = fmt(d);
    if (!seeking) {
      var pos = Math.round((audio.currentTime / d) * 1000);
      seekEl.value = String(pos);
      seekEl.style.setProperty("--pct", (pos / 10) + "%");
      curEl.textContent = fmt(audio.currentTime);
    }
  }

  audio.addEventListener("timeupdate", syncProgress);
  audio.addEventListener("loadedmetadata", syncProgress);
  audio.addEventListener("durationchange", syncProgress);

  seekEl.addEventListener("pointerdown", function () { seeking = true; });
  seekEl.addEventListener("input", function () {
    seeking = true;
    var d = audio.duration;
    seekEl.style.setProperty("--pct", (seekEl.value / 10) + "%");
    if (isFinite(d) && d > 0) curEl.textContent = fmt((seekEl.value / 1000) * d);
  });
  seekEl.addEventListener("change", function () {
    var d = audio.duration;
    if (isFinite(d) && d > 0) {
      audio.currentTime = (seekEl.value / 1000) * d;
    }
    seeking = false;
    syncProgress();
  });
  ["pointerup", "pointercancel", "blur"].forEach(function (e) {
    seekEl.addEventListener(e, function () { seeking = false; });
  });

  /* 音量 */
  function applyVolume(v, save) {
    v = Math.max(0, Math.min(100, v));
    audio.volume = v / 100;
    if (synth && synth.setVolume) synth.setVolume(v / 100);
    volEl.value = String(v);
    volEl.style.setProperty("--pct", v + "%");
    volNum.textContent = v;
    volIcon.textContent = v === 0 ? "🔇" : (v < 40 ? "🔈" : "🔊");
    if (save) { try { localStorage.setItem("vc_volume", String(v)); } catch (e) {} }
  }

  volEl.addEventListener("input", function () { applyVolume(parseInt(volEl.value, 10), true); });

  var savedVol = 60;
  try {
    var sv = parseInt(localStorage.getItem("vc_volume") || "", 10);
    if (!isNaN(sv)) savedVol = sv;
  } catch (e) {}
  applyVolume(savedVol, false);

  /* ---------------- 换歌 ---------------- */
  var picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "audio/*";
  picker.style.display = "none";
  document.body.appendChild(picker);
  pickBtn.addEventListener("click", function () { picker.click(); });

  picker.addEventListener("change", function () {
    var f = picker.files && picker.files[0];
    if (!f) return;
    setSource(URL.createObjectURL(f), f.name.replace(/\.[^.]+$/, ""), true);
    audio.muted = false;
    play();
    saveCustom(f);
    flash("已切换：" + currentName);
  });

  function flash(text) {
    titleEl.textContent = text;
    clearTimeout(flash._t);
    flash._t = setTimeout(function () { titleEl.textContent = currentName; }, 2200);
  }

  /* ---------------- 记住位置和自定义音乐 ---------------- */
  try {
    var pos = JSON.parse(localStorage.getItem("vc_disc_pos") || "null");
    if (pos && typeof pos.l === "number") {
      wrap.style.left = pos.l + "px"; wrap.style.top = pos.t + "px";
      wrap.style.right = "auto"; wrap.style.bottom = "auto";
    }
  } catch (e) {}

  var DB_NAME = "vc-music", STORE = "files", KEY = "custom";
  function openDB() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("no idb"));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }
  function saveCustom(file) {
    openDB().then(function (db) {
      db.transaction(STORE, "readwrite").objectStore(STORE)
        .put({ blob: file, name: file.name }, KEY);
    }).catch(function () {});
  }
  function restoreCustom() {
    openDB().then(function (db) {
      var req = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      req.onsuccess = function () {
        var rec = req.result;
        if (rec && rec.blob) {
          setSource(URL.createObjectURL(rec.blob), (rec.name || "").replace(/\.[^.]+$/, ""), true);
        }
      };
    }).catch(function () {});
  }

  audio.setAttribute("playsinline", "");

  restoreCustom();

  /* 按需加载：默认曲目不提前挂 src，也不预下载。
     用户第一次在播放器之外操作时，再加载默认曲目并沿用原来的自动播放逻辑；
     直接点播放器按钮时由 play() 自己补上音源，避免第一次点击被误判成暂停。 */
  function startLazyAudio(event) {
    if (lazyStarted) return;
    var target = event && event.target;
    if (target && target.nodeType === 1 && wrap.contains(target)) return;
    lazyStarted = true;
    ensureSource();
    ["pointerdown", "touchstart", "keydown"].forEach(function (name) {
      window.removeEventListener(name, startLazyAudio, { capture: true });
    });
    tryAutoplay();
  }
  ["pointerdown", "touchstart", "keydown"].forEach(function (name) {
    window.addEventListener(name, startLazyAudio, { capture: true, passive: true });
  });
})();
