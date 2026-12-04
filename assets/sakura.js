/* 樱花飘落：纯 DOM + CSS，轻量、可关闭（prefers-reduced-motion） */
(function () {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var layer = document.createElement("div");
  layer.className = "sakura-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  var COLORS = ["#f8c6d4", "#fbd7e2", "#f7b9cb", "#ffe6ee"];
  var MAX = window.innerWidth < 640 ? 14 : 24;

  function petal() {
    var p = document.createElement("i");
    p.className = "petal";
    var size = 8 + Math.random() * 12;
    var left = Math.random() * 100;
    var dur = 9 + Math.random() * 10;
    var delay = -Math.random() * dur;
    var sway = 40 + Math.random() * 90;
    p.style.cssText =
      "left:" + left + "%;" +
      "width:" + size + "px;height:" + (size * 0.82) + "px;" +
      "background:" + COLORS[(Math.random() * COLORS.length) | 0] + ";" +
      "animation-duration:" + dur + "s," + (3 + Math.random() * 3).toFixed(1) + "s;" +
      "animation-delay:" + delay + "s,0s;" +
      "--sway:" + sway + "px;" +
      "opacity:" + (0.45 + Math.random() * 0.45).toFixed(2) + ";";
    layer.appendChild(p);
  }

  for (var i = 0; i < MAX; i++) petal();

  window.addEventListener("resize", function () {
    var want = window.innerWidth < 640 ? 14 : 24;
    if (want > layer.childElementCount) {
      for (var i = layer.childElementCount; i < want; i++) petal();
    }
  });
})();
