/* ============================================================
   site-auth.js — دخول سريع من الصفحة الرئيسية
   نفس Supabase auth اللي login.html بيستخدمه، ونفس الوجهة (app.html)
   ============================================================ */
(function () {
  var URL = "https://iuxyxgvuhxurdgpididu.supabase.co";
  var KEY = "sb_publishable_16t6U-DQ0OKGUWeFcMB6Zw_wrBR70hf";
  var PENDING_GROUP_KEY = "blasy_pending_group";

  var panel = document.getElementById("login-panel");
  var form = document.getElementById("quick-login");
  if (!panel || !form) return;

  var openBtn = document.getElementById("login-open");
  var closeBtn = document.getElementById("login-close");
  var msg = document.getElementById("quick-login-msg");
  var submit = form.querySelector('button[type="submit"]');
  var label = submit ? submit.textContent : "دخول";

  function client() {
    if (typeof sb !== "undefined" && sb) return sb;              // app.js عمل العميل خلاص
    if (!window.supabase) return null;
    return window.supabase.createClient(URL, KEY);
  }
  function say(text, ok) {
    if (!msg) return;
    msg.textContent = text;
    msg.className = "login-panel__msg" + (ok ? " is-ok" : " is-err");
  }
  function busy(on) {
    if (!submit) return;
    submit.disabled = on;
    submit.setAttribute("aria-busy", on ? "true" : "false");
    submit.textContent = on ? "بيدخل…" : label;
  }
  function open(force) {
    var show = force === undefined ? panel.hidden : force;
    panel.hidden = !show;
    if (openBtn) openBtn.setAttribute("aria-expanded", show ? "true" : "false");
    if (show) {
      var first = form.querySelector('input[name="email"]');
      if (first) setTimeout(function () { first.focus(); }, 60);
    }
  }

  if (openBtn) openBtn.addEventListener("click", function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // سيب الفتح في تاب جديد
    e.preventDefault();
    open();
    var nav = document.querySelector(".site-header nav.open");
    if (nav) nav.classList.remove("open");
  });
  if (closeBtn) closeBtn.addEventListener("click", function () { open(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") open(false); });
  document.addEventListener("click", function (e) {
    if (panel.hidden) return;
    if (panel.contains(e.target) || (openBtn && openBtn.contains(e.target))) return;
    open(false);
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var f = new FormData(form);
    var email = String(f.get("email") || "").trim();
    var pass = String(f.get("password") || "");
    var c = client();

    if (!c) { say("مش قادر أوصل للمنصة دلوقتي. جرّب تحدّث الصفحة."); return; }
    if (!email || !pass) { say("اكتب بريدك وكلمة المرور."); return; }

    busy(true);
    say("");
    try {
      /* الدخول بالموبايل: بنجيب بريد الحساب من الرقم الأول */
      if (email.indexOf("@") === -1) {
        var look = await c.rpc("email_for_phone", { p_phone: email });
        if (look.error) throw look.error;
        if (!look.data) { busy(false); say("مفيش حساب بالرقم ده. جرّب البريد اللي سجلت بيه، أو اعمل حساب جديد."); return; }
        email = look.data;
      }
      var res = await c.auth.signInWithPassword({ email: email, password: pass });
      if (res.error) throw res.error;

      var pending = null;
      try { pending = localStorage.getItem(PENDING_GROUP_KEY); } catch (err) {}
      if (pending) {
        var en = await c.rpc("enroll_self_in_group", { p_group_id: pending });
        if (!en.error) { try { localStorage.removeItem(PENDING_GROUP_KEY); } catch (err) {} }
      }

      var u = await c.auth.getUser();
      var uid = u && u.data && u.data.user ? u.data.user.id : null;
      var prof = uid ? await c.from("profiles").select("role").eq("id", uid).maybeSingle() : { data: null };
      if (!prof.data) {
        await c.rpc("ensure_profile");
        prof = uid ? await c.from("profiles").select("role").eq("id", uid).maybeSingle() : { data: null };
      }
      if (!prof.data || !prof.data.role) {
        await c.auth.signOut();
        say("الحساب ده مش متسجل في المنصة. كلّم د محمود يظبط الدور.");
        return;
      }
      say("تمام، بندخّلك…", true);
      location.href = "app.html";
    } catch (err) {
      var m = (err && err.message) || String(err || "");
      if (/Invalid login credentials/i.test(m)) say("البريد أو كلمة المرور مش صح. لو معندكش حساب، اضغط «سجّل الآن» فوق.");
      else if (/Email not confirmed/i.test(m)) say("لازم تأكد بريدك الأول: افتح رسالة التأكيد وبعدها ادخل.");
      else if (/only request this after (\d+) seconds?/i.test(m)) say("محاولات كتير. استنى شوية وجرّب تاني.");
      else if (/Failed to fetch|NetworkError|Load failed/i.test(m)) say("مش قادر أوصل للسيرفر. اتأكد من النت وجرّب تاني.");
      else say(m || "حصل خطأ غير متوقع.");
    } finally {
      busy(false);
    }
  });
})();
