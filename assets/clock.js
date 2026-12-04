/* 顶部渐变时间：每秒刷新，纯文本节点更新，开销可以忽略 */
(function () {
  var el = document.createElement("div");
  el.className = "top-clock";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<span class="clock-time">--:--:--</span><span class="clock-date"></span>';
  document.body.appendChild(el);

  var tEl = el.querySelector(".clock-time");
  var dEl = el.querySelector(".clock-date");
  var WEEK = ["日", "一", "二", "三", "四", "五", "六"];

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function tick() {
    var d = new Date();
    tEl.textContent = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    dEl.textContent = (d.getMonth() + 1) + "月" + d.getDate() + "日 · 周" + WEEK[d.getDay()];
  }

  tick();
  setInterval(tick, 1000);
})();
