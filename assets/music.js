/* 悬浮光碟播放器
   - 默认曲目：assets/music/flower-dance.mp3（花之舞）
   - 点光碟：播放 / 暂停
   - 长按光碟（约 0.55s）或右键：打开文件选择，选本地音乐（会记在 IndexedDB，下次自动带回来） */
(function () {
  var DEFAULT_SRC = "assets/music/flower-dance.mp3";
  var DEFAULT_NAME = "花之舞 · Flower Dance";

  var audio = new Audio();
  audio.loop = true;
  audio.preload = "none";
  audio.volume = 0.65;

  var disc = document.createElement("div");
  disc.className = "music-disc";
  disc.setAttribute("role", "button");
  disc.setAttribute("tabindex", "0");
  disc.setAttribute("aria-label", "背景音乐：点击播放或暂停，长按更换音乐");
  disc.innerHTML =
    '<div class="disc-ring"></div>' +
    '<div class="disc-label"><span class="disc-icon">♪</span></div>' +
    '<div class="disc-pause" aria-hidden="true">❚❚</div>' +
    '<div class="disc-tip" role="status"></div>';
  document.body.appendChild(disc);

  var tipEl = disc.querySelector(".disc-tip");
  var tipTimer = null;
  function tip(text, ms) {
    tipEl.textContent = text;
    tipEl.classList.add("show");
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { tipEl.classList.remove("show"); }, ms || 2400);
  }

  var currentName = DEFAULT_NAME;
  var objectUrl = null;

  function setSource(src, name, isObject) {
    if (objectUrl && objectUrl !== src) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    if (isObject) objectUrl = src;
    audio.src = src;
    currentName = name || DEFAULT_NAME;
    disc.setAttribute("data-title", currentName);
  }

  function play() {
    audio.play().then(function () {
      disc.classList.add("playing");
      tip("正在播放：" + currentName, 1800);
    }).catch(function () {
      disc.classList.remove("playing");
      tip("无法播放：" + currentName, 2600);
    });
  }

  function pause() {
    audio.pause();
    disc.classList.remove("playing");
  }

  disc.addEventListener("click", function (e) {
    if (longPressed) { longPressed = false; return; }
    if (audio.paused) play(); else { pause(); tip("已暂停", 1200); }
  });

  disc.addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); disc.click(); }
  });

  /* ---------- 长按换歌 ---------- */
  var picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "audio/*";
  picker.style.display = "none";
  document.body.appendChild(picker);

  var pressTimer = null;
  var longPressed = false;

  function startPress() {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      longPressed = true;
      if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) {} }
      picker.click();
      tip("选一首你喜欢的歌", 2600);
    }, 550);
  }
  function endPress() { clearTimeout(pressTimer); }

  disc.addEventListener("pointerdown", startPress);
  disc.addEventListener("pointerup", endPress);
  disc.addEventListener("pointerleave", endPress);
  disc.addEventListener("pointercancel", endPress);
  disc.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    picker.click();
  });

  picker.addEventListener("change", function () {
    var f = picker.files && picker.files[0];
    if (!f) return;
    var url = URL.createObjectURL(f);
    setSource(url, f.name.replace(/\.[^.]+$/, ""), true);
    play();
    saveCustom(f);
  });

  /* ---------- 记住上次选的本地音乐 ---------- */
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
      var tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ blob: file, name: file.name, type: file.type }, KEY);
    }).catch(function () {});
  }

  function restoreCustom() {
    openDB().then(function (db) {
      var tx = db.transaction(STORE, "readonly");
      var req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = function () {
        var rec = req.result;
        if (rec && rec.blob) {
          setSource(URL.createObjectURL(rec.blob), (rec.name || "").replace(/\.[^.]+$/, ""), true);
          disc.classList.add("has-custom");
          tip("已恢复上次的音乐：" + currentName, 2600);
        }
      };
    }).catch(function () {});
  }

  audio.addEventListener("error", function () {
    if (objectUrl) return;
    disc.classList.remove("playing");
    tip("没找到 花之舞 音频 · 长按光碟换歌", 3600);
  });

  setSource(DEFAULT_SRC, DEFAULT_NAME, false);
  restoreCustom();

  /* 首次进入轻提示一次（不自动播放，浏览器会拦） */
  setTimeout(function () { tip("点击光碟播放 · 长按换歌", 3200); }, 1600);
})();
