/* ============================================================
   labs.js — تلات تجارب كمان: المستوى المائل، البندول، التصادم
   نفس لغة lab.js: SVG خفيف، حسابات حقيقية، من غير أي مكتبة.
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var G = 9.8;
  var rafs = {};

  function num(n, d) { return n.toFixed(d === undefined ? 1 : d); }
  function raf(key, fn) {
    if (rafs[key]) cancelAnimationFrame(rafs[key]);
    var step = function (ts) { rafs[key] = requestAnimationFrame(function (t) { fn(t, step); }); };
    rafs[key] = requestAnimationFrame(function (t) { fn(t, step); });
  }
  function stop(key) { if (rafs[key]) { cancelAnimationFrame(rafs[key]); rafs[key] = 0; } }

  /* ---------- 1) المستوى المائل ---------- */
  (function incline() {
    var svg = $("inc-arc"); if (!svg) return;
    var block = $("inc-block"), angle = $("inc-angle"), mass = $("inc-mass");
    var aOut = $("inc-angle-out"), mOut = $("inc-mass-out");
    var rA = $("inc-a"), rT = $("inc-t"), rV = $("inc-v"), hint = $("inc-hint"), playBtn = $("inc-play");
    var L = 6;                 // طول المستوى بالمتر
    var PX = 470;              // طول الوتر على الشاشة
    var BASE_Y = 286, RIGHT_X = 566;

    function model() {
      var th = (+angle.value) * Math.PI / 180;
      var a = G * Math.sin(th);
      var t = Math.sqrt((2 * L) / a);
      var v = Math.sqrt(2 * a * L);
      return { th: th, a: a, t: t, v: v };
    }
    // طول الوتر على الشاشة بيتقصّر عند الزوايا الكبيرة عشان المستوى ميتقصّش من فوق
    function chord(th) {
      var maxRise = BASE_Y - 34;
      return Math.min(PX, maxRise / Math.max(0.2, Math.sin(th)));
    }
    function place(th, k) {
      var P = chord(th);
      var apexX = RIGHT_X - P * Math.cos(th), apexY = BASE_Y - P * Math.sin(th);
      var x = apexX + (RIGHT_X - apexX) * k, y = apexY + (BASE_Y - apexY) * k;
      // البلوك يقعد على السطح: نزيحه بنص ارتفاعه في اتجاه عمودي على المستوى
      var off = 16;
      x += off * Math.sin(th); y -= off * Math.cos(th);
      block.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + (th * 180 / Math.PI).toFixed(1) + ")");
    }
    function draw() {
      var m = model();
      var P = chord(m.th);
      svg.querySelector("path").setAttribute("d", "M34 " + BASE_Y + " L" + RIGHT_X + " " + BASE_Y + " L" + (RIGHT_X - P * Math.cos(m.th)).toFixed(1) + " " + (BASE_Y - P * Math.sin(m.th)).toFixed(1) + " Z");
      place(m.th, 0);
      aOut.textContent = angle.value + "\u00B0";
      mOut.textContent = mass.value + " \u0643\u062C\u0645";
      rA.textContent = num(m.a) + " \u0645/\u062B\u00B2";
      rT.textContent = num(m.t, 2) + " \u062B";
      rV.textContent = num(m.v) + " \u0645/\u062B";
      if (hint) hint.textContent = "الطول 6 \u0645 والكتلة " + mass.value + " \u0643\u062C\u0645. التسارع = g \u00D7 \u062C\u0627(" + angle.value + "\u00B0) = " + num(m.a) + " \u0645/\u062B\u00B2 \u2014 \u0627\u0644\u0643\u062A\u0644\u0629 \u0645\u0634 \u0628\u062A\u0641\u0631\u0642 \u0641\u064A \u0627\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0623\u0645\u0644\u0633.";
      return m;
    }
    function play() {
      var m = model(), t0 = 0, dur = reduce ? 0 : Math.min(2600, Math.max(900, m.t * 700));
      if (!dur) { place(m.th, 1); return; }
      if (playBtn) playBtn.disabled = true;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        place(m.th, k);
        if (k < 1) rafs["inc"] = requestAnimationFrame(step);
        else { rafs["inc"] = 0; if (playBtn) playBtn.disabled = false; }
      };
      stop("inc"); rafs["inc"] = requestAnimationFrame(step);
    }
    angle.addEventListener("input", draw); mass.addEventListener("input", draw);
    if (playBtn) playBtn.addEventListener("click", play);
    window.__incDraw = draw;
    draw();
  })();

  /* ---------- 2) البندول ---------- */
  (function pendulum() {
    var svg = $("pen-arc"); if (!svg) return;
    var rod = $("pen-rod"), bob = $("pen-bob"), arcp = $("pen-arcpath");
    var len = $("pen-len"), grav = $("pen-g");
    var lOut = $("pen-len-out"), gOut = $("pen-g-out");
    var rT = $("pen-t"), rF = $("pen-f"), rV = $("pen-v"), hint = $("pen-hint"), playBtn = $("pen-play");
    var AMP = 25 * Math.PI / 180;     // سعة الإزاحة 25°
    var PIVOT = { x: 300, y: 40 };

    function model() {
      var L = +len.value, g = +grav.value;
      var T = 2 * Math.PI * Math.sqrt(L / g);
      var f = 1 / T;
      var vmax = Math.sqrt(2 * g * L * (1 - Math.cos(AMP)));
      return { L: L, g: g, T: T, f: f, vmax: vmax };
    }
    function rodPx(L) { return 60 + ((L - 0.4) / 2.6) * 190; }
    function place(theta) {
      var r = rodPx(+len.value);
      var x = PIVOT.x + r * Math.sin(theta), y = PIVOT.y + r * Math.cos(theta);
      rod.setAttribute("x1", PIVOT.x); rod.setAttribute("y1", PIVOT.y);
      rod.setAttribute("x2", x.toFixed(1)); rod.setAttribute("y2", y.toFixed(1));
      bob.setAttribute("cx", x.toFixed(1)); bob.setAttribute("cy", y.toFixed(1));
    }
    function draw() {
      var m = model();
      var r = rodPx(m.L);
      var a1 = PIVOT.x + r * Math.sin(-AMP), b1 = PIVOT.y + r * Math.cos(AMP);
      var a2 = PIVOT.x + r * Math.sin(AMP), b2 = b1;
      if (arcp) arcp.setAttribute("d", "M" + a1.toFixed(1) + " " + b1.toFixed(1) + " A" + r.toFixed(1) + " " + r.toFixed(1) + " 0 0 1 " + a2.toFixed(1) + " " + b2.toFixed(1));
      place(-AMP);
      lOut.textContent = num(m.L, 1) + " \u0645";
      gOut.textContent = num(m.g, 1) + " \u0645/\u062B\u00B2";
      rT.textContent = num(m.T, 2) + " \u062B";
      rF.textContent = num(m.f, 2) + " \u0647\u0632\u0629/\u062B";
      rV.textContent = num(m.vmax, 2) + " \u0645/\u062B";
      if (hint) hint.textContent = "\u0627\u0644\u062F\u0648\u0631 = 2\u03C0 \u00D7 \u062C\u0630\u0631(" + num(m.L, 1) + " \u00F7 " + num(m.g, 1) + ") = " + num(m.T, 2) + " \u062B. \u063a\u064A\u0651\u0631 \u0627\u0644\u0637\u0648\u0644 \u0648\u0634\u0648\u0641 \u0627\u0644\u062F\u0648\u0631 \u0628\u064A\u062A\u063A\u064A\u0631 \u0625\u0632\u0627\u064A.";
      return m;
    }
    function play() {
      var m = model();
      var dur = reduce ? 0 : Math.min(4000, Math.max(1200, m.T * 1400));
      if (!dur) { place(AMP); return; }
      if (playBtn) playBtn.disabled = true;
      var t0 = 0, w = 2 * Math.PI / m.T;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var el = (ts - t0) / 1000;
        var k = (ts - t0) / dur;
        place(AMP * Math.cos(w * el * 1000 / 1000));
        if (k < 1) rafs["pen"] = requestAnimationFrame(step);
        else { rafs["pen"] = 0; place(-AMP); if (playBtn) playBtn.disabled = false; }
      };
      stop("pen"); rafs["pen"] = requestAnimationFrame(step);
    }
    len.addEventListener("input", draw); grav.addEventListener("input", draw);
    if (playBtn) playBtn.addEventListener("click", play);
    window.__penDraw = draw;
    draw();
  })();

  /* ---------- 3) التصادم ---------- */
  (function collision() {
    var svg = $("col-arc"); if (!svg) return;
    var A = $("col-a"), B = $("col-b");
    var m1 = $("col-m1"), m2 = $("col-m2");
    var m1Out = $("col-m1-out"), m2Out = $("col-m2-out");
    var rV = $("col-v"), rP = $("col-p"), rE = $("col-e"), hint = $("col-hint"), playBtn = $("col-play");
    var mode = "elastic";
    var V0 = 4, Y = 200, LEFT = 90, RIGHT = 470;

    function model() {
      var a = +m1.value, b = +m2.value;
      var p = a * V0;
      var ke0 = 0.5 * a * V0 * V0;
      var v1, v2, ke1;
      if (mode === "elastic") {
        v1 = ((a - b) / (a + b)) * V0;
        v2 = ((2 * a) / (a + b)) * V0;
        ke1 = 0.5 * a * v1 * v1 + 0.5 * b * v2 * v2;
      } else {
        v1 = v2 = (a * V0) / (a + b);
        ke1 = 0.5 * (a + b) * v1 * v1;
      }
      return { a: a, b: b, p: p, v1: v1, v2: v2, lost: Math.max(0, ke0 - ke1) };
    }
    function radius(m) { return 14 + m * 2.2; }
    function layout(m, x1, x2) {
      A.setAttribute("r", radius(m.a).toFixed(1)); B.setAttribute("r", radius(m.b).toFixed(1));
      A.setAttribute("cx", x1.toFixed(1)); B.setAttribute("cx", x2.toFixed(1));
      A.setAttribute("cy", Y); B.setAttribute("cy", Y);
    }
    function draw() {
      var m = model();
      layout(m, LEFT, RIGHT);
      m1Out.textContent = m.a + " \u0643\u062C\u0645";
      m2Out.textContent = m.b + " \u0643\u062C\u0645";
      rV.textContent = mode === "elastic" ? (num(m.v1) + " \u00B7 " + num(m.v2)) : num(m.v1);
      rP.textContent = num(m.p) + " \u0643\u062C\u0645\u00B7\u0645/\u062B";
      rE.textContent = num(m.lost) + " \u062C\u0648\u0644";
      if (hint) hint.textContent = mode === "elastic"
        ? "\u062A\u0635\u0627\u062F\u0645 \u0645\u0631\u0646: \u0627\u0644\u0637\u0627\u0642\u0629 \u0627\u0644\u062D\u0631\u0643\u064A\u0629 \u0645\u062D\u0641\u0648\u0638\u0629\u060C \u0648\u0627\u0644\u0623\u062C\u0633\u0627\u0645 \u0628\u062A\u062A\u0641\u0631\u0642. \u0643\u0645\u064A\u0629 \u0627\u0644\u062D\u0631\u0643\u0629 = " + num(m.p) + " \u0643\u062C\u0645\u00B7\u0645/\u062B \u0642\u0628\u0644 \u0648\u0628\u0639\u062F."
        : "\u062A\u0635\u0627\u062F\u0645 \u063A\u064A\u0631 \u0645\u0631\u0646: \u0627\u0644\u062C\u0633\u0645\u064A\u0646 \u0628\u064A\u0644\u0632\u0642\u0648\u0627 \u0648\u064A\u0645\u0634\u0648\u0627 \u0628\u0633\u0631\u0639\u0629 " + num(m.v1) + " \u0645/\u062B. \u0641\u0642\u062F\u0646\u0627 " + num(m.lost) + " \u062C\u0648\u0644 \u0645\u0646 \u0627\u0644\u0637\u0627\u0642\u0629.";
      return m;
    }
    function play() {
      var m = model();
      var pxPerM = 60;                       // سكيل الرسم
      var rA = radius(m.a), rB = radius(m.b);
      var contact = RIGHT - rB - rA;         // مكان تلامس الجسمين
      var dur = reduce ? 0 : 2000;
      if (!dur) { layout(m, contact - rA, RIGHT); return; }
      if (playBtn) playBtn.disabled = true;
      var t0 = 0;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        var x1, x2;
        if (k < 0.5) {
          var kk = k / 0.5;
          x1 = LEFT + (contact - rA - LEFT) * kk; x2 = RIGHT;
        } else {
          var kk2 = (k - 0.5) / 0.5;
          var base1 = contact - rA, base2 = RIGHT;
          if (mode === "elastic") {
            x1 = base1 + m.v1 * pxPerM * kk2 * 0.5; x2 = base2 + m.v2 * pxPerM * kk2 * 0.5;
          } else {
            x1 = base1 + m.v1 * pxPerM * kk2 * 0.5; x2 = x1 + (base2 - base1);
          }
        }
        layout(m, x1, x2);
        if (k < 1) rafs["col"] = requestAnimationFrame(step);
        else { rafs["col"] = 0; if (playBtn) playBtn.disabled = false; }
      };
      stop("col"); rafs["col"] = requestAnimationFrame(step);
    }
    [m1, m2].forEach(function (el) { el.addEventListener("input", draw); });
    document.querySelectorAll(".col-mode-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        mode = b.getAttribute("data-mode");
        document.querySelectorAll(".col-mode-btn").forEach(function (o) {
          var on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", on ? "true" : "false");
        });
        draw();
      });
    });
    if (playBtn) playBtn.addEventListener("click", play);
    window.__colDraw = draw;
    draw();
  })();

  /* ---------- السؤال: تصحيح لكل تجربة ---------- */
  document.querySelectorAll(".lab-quiz").forEach(function (quiz) {
    if (quiz.id === "lab-quiz") return;      // الأول بيتصلّح في lab.js
    var answer = quiz.getAttribute("data-answer");
    quiz.addEventListener("click", function (e) {
      var b = e.target.closest("[data-opt]"); if (!b) return;
      var picked = b.getAttribute("data-opt");
      quiz.querySelectorAll("[data-opt]").forEach(function (o) {
        o.classList.toggle("is-picked", o === b);
        o.classList.toggle("is-right", o.getAttribute("data-opt") === answer);
        o.classList.toggle("is-wrong", o === b && picked !== answer);
        o.setAttribute("aria-pressed", o === b ? "true" : "false");
      });
      var why = quiz.querySelector(".quiz-why"); if (why) why.hidden = false;
    });
  });

  /* ---------- المبدّل بين التجارب ---------- */
  var tabs = document.querySelectorAll(".lab-tab");
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      var n = t.getAttribute("data-lab");
      tabs.forEach(function (o) {
        var on = o === t;
        o.classList.toggle("is-active", on);
        o.setAttribute("aria-selected", on ? "true" : "false");
      });
      document.querySelectorAll(".lab-pane").forEach(function (p) {
        var on = p.id === "lab-pane-" + n;
        p.classList.toggle("is-active", on);
        if (on) { p.removeAttribute("hidden"); } else { p.setAttribute("hidden", ""); }
      });
      if (n === "2" && window.__incDraw) window.__incDraw();
      if (n === "3" && window.__penDraw) window.__penDraw();
      if (n === "4" && window.__colDraw) window.__colDraw();
    });
  });
})();
