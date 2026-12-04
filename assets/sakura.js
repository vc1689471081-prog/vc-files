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


  /* ---------- 隐藏页入口：连点 10 次花瓣 ---------- */
  var SECRET_PAGE = "galgame.html";
  var PASS = "VC分享";
  var clicks = 0;
  var gateShown = false;

  function openGate() {
    if (gateShown) return;
    gateShown = true;

    var mask = document.createElement("div");
    mask.className = "vc-gate";
    mask.innerHTML =
      '<div class="vc-gate-card" role="dialog" aria-modal="true" aria-label="口令">' +
      '  <h3>口令</h3>' +
      '  <p class="vc-gate-sub">输入口令才能进入</p>' +
      '  <input class="vc-gate-input" type="password" autocomplete="off" placeholder="请输入口令" />' +
      '  <div class="vc-gate-row">' +
      '    <button class="vc-gate-ok" type="button">进入</button>' +
      '    <button class="vc-gate-cancel" type="button">取消</button>' +
      '  </div>' +
      '  <p class="vc-gate-err"></p>' +
      '</div>';
    document.body.appendChild(mask);

    var input = mask.querySelector(".vc-gate-input");
    var err = mask.querySelector(".vc-gate-err");
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);

    function close() {
      gateShown = false;
      mask.remove();
    }
    function submit() {
      if (input.value.trim() === PASS) {
        try { localStorage.setItem("vc_gal_ok", "1"); } catch (e) {}
        location.href = SECRET_PAGE;
      } else {
        err.textContent = "口令不对";
        mask.querySelector(".vc-gate-card").classList.remove("shake");
        void mask.offsetWidth;
        mask.querySelector(".vc-gate-card").classList.add("shake");
      }
    }

    mask.querySelector(".vc-gate-ok").addEventListener("click", submit);
    mask.querySelector(".vc-gate-cancel").addEventListener("click", close);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") submit();
      if (e.key === "Escape") close();
    });
    mask.addEventListener("click", function (e) { if (e.target === mask) close(); });
  }

  /* 入口：连点「非官方版本」这 4 个字 10 次 */
  function bindSecretTrigger() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll("strong, b, span, p, li"))
      .filter(function (el) {
        return el.children.length === 0 &&
               (el.textContent || "").trim().replace(/[：:：\s]/g, "") === "非官方版本";
      });
    if (!nodes.length) return;

    nodes.forEach(function (el) {
      el.classList.add("secret-tap");
      el.addEventListener("click", function (e) {
        e.preventDefault();
        if (gateShown) return;
        clicks++;
        if (clicks === 5) {
          // 到一半给个很轻的提示，不用太明显
          el.style.transition = "color .2s";
          el.style.color = "var(--accent)";
          setTimeout(function () { el.style.color = ""; }, 600);
        }
        if (clicks >= 10) { clicks = 0; openGate(); }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSecretTrigger);
  } else {
    bindSecretTrigger();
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
