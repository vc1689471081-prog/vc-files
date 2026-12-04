/* 樱花飘落 · 轻量版
   思路：只用 transform + opacity（合成层动画，不触发重排/重绘），
   花瓣用「外层下落 + 内层摆动」两层包裹，避免同一元素上多个 transform 打架。
   目标：30 帧的老手机也不掉帧 —— 桌面 30 片 / 平板 22 片 / 手机 16 片。 */
(function () {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var layer = document.createElement("div");
  layer.className = "sakura-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  /* ---------- 点花瓣的暖心话 ---------- */
  var TIPS = [
    "今天也辛苦啦，记得喝口水 🌸",
    "慢一点也没关系，你已经很努力了。",
    "如果累了，就抬头看看窗外。",
    "有人惦记你，只是没说出来而已。",
    "坏运气会过去的，像花瓣一样。",
    "你比昨天更厉害了一点。",
    "别忘了好好吃饭呀。",
    "难过的时候，允许自己难过一会儿。",
    "深呼吸，一切都会好起来的。",
    "你值得被温柔对待。",
    "把烦恼交给风吧。",
    "今天也要开心一点点。"
  ];
  var lastTip = -1;

  var tipBox = document.createElement("div");
  tipBox.className = "petal-tip";
  tipBox.setAttribute("role", "status");
  document.body.appendChild(tipBox);
  var tipTimer = null;

  function showTip(x, y) {
    var i = (Math.random() * TIPS.length) | 0;
    if (i === lastTip) i = (i + 1) % TIPS.length;
    lastTip = i;
    tipBox.textContent = TIPS[i];
    tipBox.style.left = Math.min(Math.max(x, 90), window.innerWidth - 90) + "px";
    tipBox.style.top = Math.min(Math.max(y - 54, 64), window.innerHeight - 80) + "px";
    tipBox.classList.add("show");
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { tipBox.classList.remove("show"); }, 2600);
  }

  var COLORS = [
    "#ffd9e4", "#ffc4d6", "#ffe8f0", "#f7b7cb", "#fff1f6"
  ];

  function count() {
    var w = window.innerWidth;
    if (w < 560) return 16;
    if (w < 900) return 22;
    return 30;
  }

  function petal() {
    var outer = document.createElement("span");
    outer.className = "petal-wrap";

    var inner = document.createElement("i");
    inner.className = "petal";

    var size = 7 + Math.random() * 13;            // 7 ~ 20 px
    var dur = 13 + Math.random() * 13;            // 13 ~ 26 s
    var swayDur = 3.4 + Math.random() * 3.2;      // 3.4 ~ 6.6 s
    var sway = 30 + Math.random() * 110;          // 横向摆幅
    var rot = 180 + Math.random() * 260;          // 自转角度
    var op = 0.35 + Math.random() * 0.45;

    outer.style.left = (Math.random() * 104 - 2) + "%";
    outer.style.animationDuration = dur + "s";
    outer.style.animationDelay = (-Math.random() * dur) + "s";
    outer.style.opacity = op.toFixed(2);

    inner.style.width = size + "px";
    inner.style.height = (size * 0.78).toFixed(1) + "px";
    inner.style.background = COLORS[(Math.random() * COLORS.length) | 0];
    inner.style.animationDuration = swayDur + "s, " + (dur * 0.35).toFixed(1) + "s";
    inner.style.setProperty("--sway", sway.toFixed(0) + "px");
    inner.style.setProperty("--rot", rot.toFixed(0) + "deg");

    inner.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      showTip(e.clientX, e.clientY);
    });

    outer.appendChild(inner);
    layer.appendChild(outer);
  }

  for (var i = 0; i < count(); i++) petal();

  var timer = null;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var want = count();
      var have = layer.childElementCount;
      if (want > have) {
        for (var i = have; i < want; i++) petal();
      } else {
        for (var i = have; i > want; i--) layer.removeChild(layer.lastElementChild);
      }
    }, 400);
  });

  /* 切到后台就暂停动画，回来再继续 —— 省电 */
  document.addEventListener("visibilitychange", function () {
    layer.style.animationPlayState = document.hidden ? "paused" : "";
    layer.style.display = document.hidden ? "none" : "";
  });
})();
