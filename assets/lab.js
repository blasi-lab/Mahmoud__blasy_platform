/* ============================================================
   lab.js — تجربة القذيفة (الحركة في بعدين)
   SVG خفيف، من غير أي مكتبة. بتحسب المسار من الزاوية والسرعة
   وبتعيد رسمه مع كل حركة للسلايدر. مفيش أي رحلة شبكة.
   ============================================================ */
(function () {
  var root = document.getElementById("lab");
  if (!root) return;

  var svg = document.getElementById("lab-arc");
  var path = document.getElementById("lab-path");
  var ball = document.getElementById("lab-ball");
  var apexDot = document.getElementById("lab-apex");
  var grid = document.getElementById("lab-grid");
  var angle = document.getElementById("lab-angle");
  var speed = document.getElementById("lab-speed");
  var angleOut = document.getElementById("lab-angle-out");
  var speedOut = document.getElementById("lab-speed-out");
  var rangeOut = document.getElementById("lab-range");
  var heightOut = document.getElementById("lab-height");
  var timeOut = document.getElementById("lab-time");
  var hint = document.getElementById("lab-hint");
  var playBtn = document.getElementById("lab-play");
  if (!svg || !path || !angle || !speed) return;

  var G = 9.8;
  var W = 600, H = 320, PAD = 34;

  function calc() {
    var a = (+angle.value) * Math.PI / 180;
    var v = +speed.value;
    var range = (v * v * Math.sin(2 * a)) / G;
    var height = (v * v * Math.sin(a) * Math.sin(a)) / (2 * G);
    var time = (2 * v * Math.sin(a)) / G;
    return { a: a, v: v, range: range, height: height, time: time };
  }

  function scaleFor(m) {
    var maxX = Math.max(m.range, 12) * 1.06;
    var maxY = Math.max(m.height, 6) * 1.35;
    var sx = (W - PAD * 2) / maxX;
    var sy = (H - PAD * 2) / maxY;
    var s = Math.min(sx, sy);
    return { s: s, ground: H - PAD, left: PAD };
  }

  function pointAt(m, k, sc) {
    // k من 0 لـ 1 على طول الزمن
    var t = k * m.time;
    var x = m.v * Math.cos(m.a) * t;
    var y = m.v * Math.sin(m.a) * t - 0.5 * G * t * t;
    return { x: sc.left + x * sc.s, y: sc.ground - Math.max(y, 0) * sc.s };
  }

  function draw() {
    var m = calc();
    var sc = scaleFor(m);
    var d = "";
    var steps = 44;
    for (var i = 0; i <= steps; i++) {
      var p = pointAt(m, i / steps, sc);
      d += (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1) + " ";
    }
    path.setAttribute("d", d.trim());

    var end = pointAt(m, 1, sc);
    var apex = pointAt(m, 0.5, sc);
    if (apexDot) {
      apexDot.setAttribute("cx", apex.x.toFixed(1));
      apexDot.setAttribute("cy", apex.y.toFixed(1));
    }
    if (ball) {
      ball.setAttribute("cx", sc.left.toFixed(1));
      ball.setAttribute("cy", sc.ground.toFixed(1));
    }
    if (grid) {
      grid.setAttribute("width", (m.range).toFixed(0));
      grid.setAttribute("height", (m.height).toFixed(0));
    }

    if (angleOut) angleOut.textContent = angle.value + "\u00B0";
    if (speedOut) speedOut.textContent = speed.value + " \u0645/\u062B";
    if (rangeOut) rangeOut.textContent = m.range.toFixed(1) + " \u0645";
    if (heightOut) heightOut.textContent = m.height.toFixed(1) + " \u0645";
    if (timeOut) timeOut.textContent = m.time.toFixed(1) + " \u062B";

    if (hint) {
      var a = +angle.value;
      if (a >= 43 && a <= 47) hint.textContent = "عند 45\u00B0 المدى أكبر ما يمكن لنفس السرعة. جرّب 30\u00B0 و60\u00B0: المدى بيرجع قريب من بعضه.";
      else if (a < 43) hint.textContent = "\u0632\u0627\u0648\u064A\u0629 \u0645\u0646\u062E\u0641\u0636\u0629: \u0627\u0644\u0643\u0631\u0629 \u0628\u062A\u0637\u064A\u0631 \u0623\u0642\u0644 \u0648\u0642\u062A \u0648\u062A\u0645\u0634\u064A \u0623\u0643\u062A\u0631 \u0623\u0641\u0642\u064A. \u0632\u0648\u0651\u062F \u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0648\u0634\u0648\u0641 \u0627\u0644\u0645\u062F\u0649 \u0628\u064A\u0632\u064A\u062F \u0644\u062D\u062F \u0627\u064A\u0647.";
      else hint.textContent = "\u0632\u0627\u0648\u064A\u0629 \u0639\u0627\u0644\u064A\u0629: \u0627\u0644\u0643\u0631\u0629 \u0628\u062A\u0637\u064A\u0631 \u0623\u0639\u0644\u0649 \u0648\u062A\u0642\u0639 \u0623\u0642\u0631\u0628. \u0627\u0644\u0637\u0627\u0642\u0629 \u0628\u062A\u062A\u0648\u0632\u0639 \u0628\u064A\u0646 \u0631\u0623\u0633\u064A \u0648\u0623\u0641\u0642\u064A.";
    }
    root.dataset.range = m.range.toFixed(1);
  }

  var raf = 0;
  function play() {
    if (!ball) return;
    var m = calc(), sc = scaleFor(m), start = 0, dur = Math.max(700, m.time * 260);
    if (raf) cancelAnimationFrame(raf);
    function frame(ts) {
      if (!start) start = ts;
      var k = Math.min((ts - start) / dur, 1);
      var p = pointAt(m, k, sc);
      ball.setAttribute("cx", p.x.toFixed(1));
      ball.setAttribute("cy", p.y.toFixed(1));
      if (k < 1) raf = requestAnimationFrame(frame);
      else raf = 0;
    }
    raf = requestAnimationFrame(frame);
  }

  ["input", "change"].forEach(function (ev) {
    angle.addEventListener(ev, draw);
    speed.addEventListener(ev, draw);
  });
  if (playBtn) playBtn.addEventListener("click", play);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  draw();

  /* سؤال واحد: يجاوب ويشوف التفسير */
  var quiz = document.getElementById("lab-quiz");
  if (quiz) {
    var answer = quiz.getAttribute("data-answer");
    quiz.addEventListener("click", function (e) {
      var b = e.target.closest("[data-opt]");
      if (!b) return;
      var picked = b.getAttribute("data-opt");
      Array.prototype.forEach.call(quiz.querySelectorAll("[data-opt]"), function (x) {
        x.classList.toggle("is-picked", x === b);
        x.classList.toggle("is-right", x.getAttribute("data-opt") === answer);
        x.classList.toggle("is-wrong", x === b && picked !== answer);
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
      var exp = quiz.querySelector(".quiz-why");
      if (exp) exp.hidden = false;
    });
  }
})();
