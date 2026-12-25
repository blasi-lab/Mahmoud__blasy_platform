/* ============================================================
   mini-lab.js — نسخة مصغّرة من تجربة القذيفة في أول شاشة
   نفس معادلات assets/lab.js بالظبط: v0 ثابتة 18 م/ث، g = 9.8
   ============================================================ */
(function () {
  var svg = document.getElementById("mini-arc");
  if (!svg) return;
  var path = document.getElementById("mini-path");
  var ball = document.getElementById("mini-ball");
  var apex = document.getElementById("mini-apex");
  var slider = document.getElementById("mini-angle");
  var out = document.getElementById("mini-angle-out");
  var rRange = document.getElementById("mini-range");
  var rH = document.getElementById("mini-h");
  var rT = document.getElementById("mini-t");

  var V0 = 18, G = 9.8;
  var W = 320, H = 96, BASE = 88, PAD = 10;
  var XMAX = 34;                 // مقياس ثابت عشان الأقواس تتقارن
  var YMAX = 17;                 // أقصى ارتفاع عند 80°

  function model(deg) {
    var th = deg * Math.PI / 180;
    var range = (V0 * V0 * Math.sin(2 * th)) / G;
    var maxH = Math.pow(V0 * Math.sin(th), 2) / (2 * G);
    var t = (2 * V0 * Math.sin(th)) / G;
    return { th: th, range: range, maxH: maxH, t: t };
  }
  function px(x) { return PAD + (x / XMAX) * (W - PAD * 2); }
  function py(y) { return BASE - (y / YMAX) * (BASE - 14); }

  function draw() {
    var deg = Number(slider.value) || 45;
    var m = model(deg);
    var d = "", i, n = 36, x, y;
    for (i = 0; i <= n; i++) {
      x = (m.range * i) / n;
      y = x * Math.tan(m.th) - (G * x * x) / (2 * V0 * V0 * Math.cos(m.th) * Math.cos(m.th));
      d += (i ? " L" : "M") + px(x).toFixed(1) + " " + py(Math.max(0, y)).toFixed(1);
    }
    if (path) path.setAttribute("d", d);
    if (ball) { ball.setAttribute("cx", px(0)); ball.setAttribute("cy", py(0)); }
    if (apex) { apex.setAttribute("cx", px(m.range / 2)); apex.setAttribute("cy", py(m.maxH)); }
    if (out) out.textContent = deg + "°";
    if (rRange) rRange.textContent = m.range.toFixed(1);
    if (rH) rH.textContent = m.maxH.toFixed(1);
    if (rT) rT.textContent = m.t.toFixed(1);
  }

  slider.addEventListener("input", draw);
  draw();
})();
