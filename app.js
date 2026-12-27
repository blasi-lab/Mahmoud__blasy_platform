/* ============================================================
   إعدادات Supabase - Project Settings > API
   خد Project URL زي ما هو بالظبط من غير /rest/v1 في الآخر،
   لأن المكتبة بتضيف المسار بنفسها (لو حطيته بتلف وتفشل كل الطلبات).
   المفتاح اللي هنا هو anon / publishable فقط.
   ممنوع تحط service_role key في المتصفح.
   ============================================================ */
const SUPABASE_URL = "https://iuxyxgvuhxurdgpididu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_16t6U-DQ0OKGUWeFcMB6Zw_wrBR70hf";
const supabaseReady = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");
const sb = window.supabase && supabaseReady ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* نسبة مئوية: الرقم وعلامة % وحدة واحدة LTR معزولة، عشان في سياق RTL العلامة
   ما تروحش للناحية التانية وتتقري %75 بدل 75% */
const pctHtml = n => `<span class="ltr-num" dir="ltr">${esc(n)}%</span>`;
/* رقم واتساب: أرقام بس، وبكود الدولة. 01xxxxxxxxx المصري بيبقى 201xxxxxxxxx */
function waPhone(raw) {
  let d = String(raw || "").replace(/[^0-9]/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "20" + d.slice(1);
  else if (d.length === 10 && d.startsWith("1")) d = "20" + d;
  return d.length >= 10 ? d : "";
}
/* 201018157098 -> 01018157098 : التخزين دولي والعرض محلي */
function waLocal(raw) {
  const d = waPhone(raw) || String(raw || "").replace(/[^0-9]/g, "");
  if (!d) return "";
  if (d.startsWith("20") && d.length === 12) return "0" + d.slice(2);
  if (d.length === 10 && d.startsWith("1")) return "0" + d;
  return d;
}
const waLink = (phone, text) => "https://wa.me/" + waPhone(phone) + "?text=" + encodeURIComponent(text);
/* كلمة مرور تتقري وتتكتب على التليفون: مقاطع بسيطة + رقمين، من غير حروف بتتلخبط (0 O 1 l I) */
function readablePass() {
  const C = "bdfgkmnprstvz", V = "aeiou";
  const pick = a => a[Math.floor(Math.random() * a.length)];
  let w = "";
  for (let i = 0; i < 4; i++) w += pick(C) + pick(V);
  w = w[0].toUpperCase() + w.slice(1);
  return w + String(10 + Math.floor(Math.random() * 90));
}
/* نسخ من غير ما يحتاج يحدد نص في جدول */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* بنكمل بالطريقة التانية */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove(); return ok;
  } catch (e) { return false; }
}
/* 16:30 -> 4:30 م */
function fmtTime(t) {
  if (!t) return "";
  const m = String(t).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  let h = Number(m[1]); const mm = m[2];
  const ap = h < 12 ? "ص" : "م";
  h = h % 12; if (h === 0) h = 12;
  return `${h}:${mm} ${ap}`;
}
/* المواعيد: الوقت لازم يبقى معاه ص/م، عشان الطالب ميبقاش مش عارف صباح ولا مساء */
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function scheduleMarker(text) {
  const m = String(text || "").trim().match(/(ص|م)$/);
  return m ? m[1] : "";
}
function stripScheduleMarker(text) {
  return String(text || "").replace(/\s*(?:ص|م|صباح(?:اً|ا)?|مساء(?:ً|ا)?|AM|PM|am|pm)\s*$/i, "").trim();
}
function normalizeSchedule(text, marker) {
  const base = stripScheduleMarker(text);
  if (!base) return null;
  const hasTime = /[٠-٩0-9]{1,2}\s*[:.]\s*[٠-٩0-9]{2}/.test(base);
  return hasTime && marker ? base + " " + marker : base;
}
/* الحصة بتعدي بعد ميعادها: التاريخ لوحده مش كفاية (حصة 6:00 م مش "جاية" 7:26 م) */
function sessionStart(s) {
  const d = String((s && s.date) || "").slice(0, 10);
  if (!d) return null;
  const t = s.start_time ? String(s.start_time).slice(0, 5) : "23:59";
  const dt = new Date(d + "T" + t + ":00");
  return isNaN(dt.getTime()) ? null : dt;
}
function isUpcoming(s) { const dt = sessionStart(s); return !!dt && dt.getTime() >= Date.now(); }
/* كارت الحصص القادمة: أقرب 4 حصص على كل المجموعات */
function nextSessionsHTML(sessions, nameOf, today) {
  const rows = (sessions || [])
    .filter(s => isUpcoming(s))
    .sort((a, b) => (sessionStart(a)?.getTime() || 0) - (sessionStart(b)?.getTime() || 0))
    .slice(0, 4);
  const head = '<div class="panel-heading"><div><span class="eyebrow">الجدول</span><h2>الحصص القادمة</h2></div></div>';
  if (!rows.length) {
    return '<section class="panel">' + head + '<div class="empty-state">مفيش حصص قادمة. ضيف حصة من تاب الحضور: المجموعة والتاريخ والوقت والموضوع.</div></section>';
  }
  return '<section class="panel">' + head + '<ul class="next-list">' + rows.map(s => {
    const when = s.start_time ? fmtTime(s.start_time) : "";
    return `<li class="next-item">
      <span class="next-date">${esc(formatDate(s.date))}</span>
      <span class="next-body"><b>${esc(s.topic || "حصة")}</b><small>${esc(nameOf(s.group_id))}${when ? " · " + esc(when) : ""}</small></span>
    </li>`;
  }).join("") + '</ul></section>';
}
const money = n => `${Number(n || 0).toLocaleString("ar-EG")} ج.م`;
const SHELL = "app.html";
const DASHBOARD = { teacher: SHELL, secretary: SHELL, student: SHELL, parent: SHELL };
/* كل دور بيشوف تاباته بس. لو حد ليه أكتر من دور، زوّد اسمه هنا. */
const ROLE_TABS = {
  teacher:   [{ role: "teacher",   label: "مدرس",     page: "teacher.html" }],
  student:   [{ role: "student",   label: "طالب",     page: "student.html" }],
  secretary: [{ role: "secretary", label: "سكرتارية", page: "secretary.html" }],
  parent:    [{ role: "parent",    label: "ولي أمر",  page: "parent.html" }]
};
const ROLE_LABEL = { teacher: "مدرس", secretary: "سكرتارية", student: "طالب", parent: "ولي أمر" };
const PENDING_GROUP_KEY = "blasy_pending_group";

function toast(msg) { const el = $("#toast"); if (!el) return; el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 3200); }
function message(id, msg, error = true) { const el = $(id); if (el) { el.textContent = msg; el.style.color = error ? "#a33" : "#1d6b58"; } }
function needConfig() { if (!sb) { toast("أضف بيانات مشروع Supabase داخل app.js أولاً."); return true; } return false; }
function friendlyError(err) {
  const msg = (err && err.message) || String(err || "");
  if (/permission denied/i.test(msg)) return "الموقع مش قادر يقرأ البيانات: صلاحيات الجداول ناقصة. شغّل ملف supabase_secretary.sql في Supabase SQL Editor.";
  if (/Invalid path/i.test(msg)) return "رابط Supabase في app.js غلط. خده من Project Settings > API من غير /rest/v1 في الآخر.";
  if (/JWT|apikey|Invalid API key/i.test(msg)) return "مفتاح Supabase (anon) في app.js غلط.";
  const wait = msg.match(/only request this after (\d+) seconds?/i);
  if (wait) return `لأسباب أمنية، سوبابيز رافضة الطلب دلوقتي. استنى ${wait[1]} ثانية وجرّب تاني.`;
  if (/for security purposes|rate limit|too many requests/i.test(msg)) return "محاولات كتير في وقت قصير. استنى دقيقة وجرّب تاني.";
  if (/already registered|already been registered|already exists/i.test(msg)) return "البريد ده متسجل قبل كده. جرّب تدخل بيه، أو استخدم بريد تاني.";
  if (/Email not confirmed/i.test(msg)) return "لازم تأكد بريدك الأول: افتح رسالة التأكيد اللي وصلتك واضغط على اللينك، وبعدها ادخل.";
  if (/Invalid login credentials/i.test(msg)) return "البريد الإلكتروني أو كلمة المرور مش صح.";
  if (/Password should be at least|password.*at least/i.test(msg)) return "كلمة المرور قصيرة: لازم 8 حروف على الأقل.";
  return msg || "حصل خطأ غير متوقع.";
}
function formatDate(v) { if (!v) return "—"; return new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }); }
function currentPage() { return location.pathname.split("/").pop() || "index.html"; }

/* ---------- الحساب والدور ---------- */
async function getProfile() {
  const { data: { user }, error: userError } = await sb.auth.getUser();
  if (userError || !user) return null;
  let { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (!data) {
    /* حساب قديم من غير صف في profiles: نصلّحه تلقائياً بدل ما الصفحة تفضل فاضية */
    const { error: healError } = await sb.rpc("ensure_profile");
    if (healError) console.warn(healError);
    const retry = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (retry.error) throw retry.error;
    data = retry.data;
  }
  if (!data) throw new Error("ملف حسابك غير موجود في قاعدة البيانات. جرّب تعمل حساب جديد أو كلّم د محمود.");
  return { user, profile: data };
}

async function routeByRole() {
  try {
    const ctx = await getProfile();
    if (!ctx) { location.href = "login.html"; return; }
    const home = DASHBOARD[ctx.profile.role];
    if (!home) {
      await sb.auth.signOut();
      message("#login-message", `حسابك دوره «${ctx.profile.role || "غير محدد"}» ومش متسجل في المنصة. كلّم د محمود يظبط الدور من قاعدة البيانات.`);
      return;
    }
    location.href = home;
  } catch (err) {
    message("#login-message", friendlyError(err));
  }
}

async function requireRole(...roles) {
  if (needConfig()) return null;
  try {
    const ctx = await getProfile();
    if (!ctx) { location.href = "login.html"; return null; }
    if (roles.includes(ctx.profile.role)) return ctx;
    /* معاينة: المدرس بس، وبيشتغل بصلاحياته هو، وموسوم على الشاشة */
    const wanted = new URLSearchParams(location.search).get("preview");
    if (ctx.profile.role === "teacher" && wanted && roles.includes(wanted)) {
      document.body.classList.add("preview-mode");
      const banner = document.createElement("div");
      banner.className = "preview-banner";
      banner.textContent = `معاينة واجهة ${ROLE_LABEL[wanted] || wanted} — بصلاحيات حسابك كمدرس. التعديل هنا بيتحفظ باسمك.`;
      document.body.prepend(banner);
      return ctx;
    }
    const home = DASHBOARD[ctx.profile.role];
    if (home && home !== currentPage()) { location.href = home; return null; }
    toast(`الصفحة دي مش متاحة لدور «${ROLE_LABEL[ctx.profile.role] || ctx.profile.role}».`);
    return null;
  } catch (err) {
    toast(friendlyError(err));
    return null;
  }
}


/* ---------- محتوى الصفحة الرئيسية من قاعدة البيانات ---------- */
const SITE_KEYS = [
  { k: "header.cta_login",    l: "زر الدخول في الهيدر",        s: "header .btn-ghost",            m: "text" },
  { k: "header.cta_register", l: "زر التسجيل في الهيدر",        s: "header .btn-gold",             m: "text" },
  { k: "hero.brand",          l: "اسم المنصة في الهيرو",        s: ".hero-brand b",                m: "text" },
  { k: "hero.brand_sub",      l: "سطر تحت اسم المنصة",          s: ".hero-brand-sub",              m: "text" },
  { k: "hero.title_line1",    l: "عنوان الهيرو - السطر الأول",  s: "#hero-title",                  m: "lines1" },
  { k: "hero.title_accent",   l: "عنوان الهيرو - السطر الذهبي", s: "#hero-title",                  m: "lines2" },
  { k: "hero.lead",           l: "وصف الهيرو",                  s: ".hero-lead",                   m: "text" },
  { k: "hero.cta_primary",    l: "زر الهيرو الأساسي",           s: ".brand-anim .btn-gold.btn-lg",       m: "btn" },
  { k: "hero.cta_secondary",  l: "زر الهيرو الثاني",            s: ".brand-anim .btn-outline.btn-lg",    m: "text" },
  { k: "hero.video_src",      l: "فيديو الهيرو",                s: "video",                        m: "attr:data-src" },
  { k: "hero.video_poster",   l: "صورة غلاف الفيديو",           s: "video",                        m: "attr:poster" },
  { k: "hero.portrait_src",   l: "صورة البورتريه",              s: ".lesson-still",                m: "attr:src" },
  { k: "hero.portrait_alt",   l: "وصف صورة البورتريه",          s: ".lesson-still",                m: "attr:alt" },
  { k: "ticker.items",        l: "الشريط المتحرك (افصل بـ ·)",  s: ".ticker-track",                m: "ticker" },
  { k: "stages.title",        l: "عنوان قسم المراحل",           s: "#stages h2",                   m: "text" },
  { k: "stages.intro",        l: "وصف قسم المراحل",             s: "#stages .stages-head p",       m: "text" },
  { k: "about.title_line1",   l: "عنوان قسم الفلسفة",           s: "#about h2",                    m: "lines1" },
  { k: "about.title_accent",  l: "سطر الفلسفة الذهبي",          s: "#about h2",                    m: "lines2" },
  { k: "about.pull_quote",    l: "الجملة المميزة",              s: "#about .pull-quote",           m: "text" },
  { k: "how.title",           l: "عنوان قسم الخطوات",           s: "#how h2",                      m: "text" },
  { k: "how.intro",           l: "وصف قسم الخطوات",             s: "#how p",                       m: "text" },
  { k: "gallery.title",       l: "عنوان قسم السبورات",          s: "#material h2",                 m: "text" },
  { k: "gallery.intro",       l: "وصف قسم السبورات",            s: "#material p",                  m: "text" },
  { k: "features.title",      l: "عنوان قسم المميزات",          s: "#features h2",                 m: "text" },
  { k: "features.intro",      l: "وصف قسم المميزات",            s: "#features p",                  m: "text" },
  { k: "groups.title",        l: "عنوان قسم المجموعات",         s: "#groups h2",                   m: "text" },
  { k: "groups.intro",        l: "وصف قسم المجموعات",           s: "#groups p",                    m: "text" },
  { k: "lab.title_line1",     l: "عنوان قسم التجربة",           s: "#lab-title",                   m: "lines1" },
  { k: "lab.title_accent",    l: "سطر التجربة الذهبي",          s: "#lab-title",                   m: "lines2" },
  { k: "contact.whatsapp",    l: "رقم الواتساب (صيغة دولية)",   s: "[data-site='whatsapp']",       m: "text" },
  { k: "hero.note",           l: "سطر زيادة في الهيرو",         s: "[data-site='hero-note']",      m: "text" },
  { k: "prices.note",         l: "ملاحظة تحت الأسعار",          s: "[data-site='prices-note']",    m: "text" },
  { k: "payment.note",        l: "ملاحظة الدفع",                s: "[data-site='payment-note']",   m: "text" }
];
/* الحقول السريعة في تاب صفحة الموقع: الأربعة اللي بتتعدل كل شوية */
const SITE_QUICK = [
  { k: "contact.whatsapp", l: "رقم الواتساب",        h: "مثال 01012345678، وبيتخزن دولي لوحده", rows: 1 },
  { k: "hero.note",        l: "سطر في الهيرو",       h: "سطر قصير تحت وصف الهيرو",        rows: 2 },
  { k: "prices.note",      l: "ملاحظة تحت الأسعار",  h: "تفاصيل الاشتراك أو اللي بيشمله",  rows: 2 },
  { k: "payment.note",     l: "ملاحظة الدفع",        h: "طريقة الدفع والمواعيد",           rows: 2 }
];

function siteApply(rows) {
  const val = key => {
    const r = rows.find(x => x.key === key);
    return r && r.value && String(r.value).trim() ? String(r.value).trim() : null;
  };
  for (const def of SITE_KEYS) {
    const v = val(def.k);
    if (!v) continue;
    const node = document.querySelector(def.s);
    if (!node) continue;
    try {
      if (def.m === "text") node.textContent = def.k === "contact.whatsapp" ? waLocal(v) : v;
      else if (def.m === "btn") {                       /* الزرار فيه سهم svg: بنغيّر النص بس */
        const textNode = [...node.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if (textNode) textNode.textContent = v + " "; else node.insertBefore(document.createTextNode(v + " "), node.firstChild);
      }
      else if (def.m === "lines1" || def.m === "lines2") {
        /* بنعيد بناء السطرين بعناصر آمنة، مفيش innerHTML من الداتا */
        const em = node.querySelector("em");
        const accent = val(def.k.replace("lines1", "lines2").replace("title_line1", "title_accent")) || (em ? em.textContent : "");
        const first = val(def.k.replace("lines2", "lines1").replace("title_accent", "title_line1")) || (node.childNodes[0] ? node.childNodes[0].textContent.trim() : "");
        node.textContent = "";
        node.appendChild(document.createTextNode(def.m === "lines1" ? v : first));
        if (accent) { node.appendChild(document.createElement("br")); const e2 = document.createElement("em"); e2.textContent = accent; node.appendChild(e2); }
      }
      else if (def.m.startsWith("attr:")) node.setAttribute(def.m.slice(5), v);
      else if (def.m === "ticker") {
        const items = v.split("·").map(x => x.trim()).filter(Boolean);
        if (!items.length) continue;
        const track = node;
        track.textContent = "";
        for (let round = 0; round < 2; round++) {
          for (const it of items) {
            const sp = document.createElement("span"); sp.textContent = it;
            const sep = document.createElement("i"); sep.textContent = "✦"; sep.setAttribute("aria-hidden", "true");
            track.appendChild(sp); track.appendChild(sep);
          }
        }
      }
    } catch (e) { /* عنصر واحد فشل ميفسدش الصفحة */ }
  }
  /* أزرار الواتساب في الصفحة العامة: اللينك يتبع الرقم المحفوظ،
     ولو مفيش قيمة بيسيب الرقم المكتوب في الماركب */
  const waDigits = waPhone(val("contact.whatsapp") || "");
  if (waDigits) {
    $$('a[href*="wa.me/"]').forEach(a => {
      const href = a.getAttribute("href") || "";
      const q = href.indexOf("?");
      a.setAttribute("href", "https://wa.me/" + waDigits + (q > -1 ? href.slice(q) : ""));
    });
    /* وروابط الاتصال المباشر كمان، عشان الرقم المعروض واللي بيتطلب واحد */
    $$('a[href^="tel:"]').forEach(a => a.setAttribute("href", "tel:+" + waDigits));
  }
}

async function loadSiteContent() {
  if (!sb) return;
  try {
    const { data, error } = await sb.from("site_content").select("key,value");
    if (error || !data || !data.length) return;   /* النص المكتوب في الصفحة هو الافتراضي */
    siteApply(data);
  } catch (e) { /* الصفحة تفضل على الافتراضي */ }
}

/* ---------- الصفحة الرئيسية والتسجيل والدخول ---------- */
async function loadPublicGroups() {
  if (!sb) return;
  const { data, error } = await sb.from("groups").select("id,name,grade,price,schedule").order("created_at", { ascending: false });
  const host = $("#public-groups"), select = $("#register-group");
  if (error) { if (host) host.innerHTML = '<p class="empty-state">تعذر تحميل المجموعات حالياً.</p>'; return; }
  const groups = data || [];
  if (host) host.innerHTML = groups.length ? groups.map(g => `<article class="group-card"><h3>${esc(g.name)}</h3>${g.grade ? `<p>${esc(g.grade)}</p>` : ""}${g.schedule && !String(g.name || "").includes(g.schedule) ? `<p>${esc(g.schedule)}</p>` : ""}<div class="group-price">${money(g.price)}</div></article>`).join("") : '<p class="empty-state">سيتم الإعلان عن المجموعات قريباً.</p>';
  if (select) select.innerHTML = '<option value="">اختار المجموعة (اختياري)</option>' + groups.map(g => `<option value="${g.id}">${esc(g.name)}${g.grade ? ` - ${esc(g.grade)}` : ""}</option>`).join("");
}

async function initRegister() {
  await loadPublicGroups();
  $("#register-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (needConfig()) return;
    const form = e.currentTarget;
    const f = new FormData(form), btn = $('button[type="submit"]', form);
    if (btn) btn.disabled = true;
    try {
      const groupId = f.get("group_id");
      const { data, error } = await sb.auth.signUp({ email: f.get("email"), password: f.get("password"), options: { data: { name: f.get("name"), phone: f.get("phone"), grade: f.get("grade"), parent_phone: f.get("parent_phone") } } });
      if (error) throw error;
      if (groupId) {
        if (data.session) {
          const { error: enrollError } = await sb.rpc("enroll_self_in_group", { p_group_id: groupId });
          if (enrollError) console.warn(enrollError);
        } else {
          /* لو تأكيد البريد مفعّل مفيش جلسة دلوقتي: نحفظ المجموعة ونسجلها بعد أول دخول */
          localStorage.setItem(PENDING_GROUP_KEY, groupId);
        }
      }
      message("#register-message", data.session ? "تم إنشاء الحساب. جاري تحويلك للدخول…" : "لو البريد ده متسجل عندنا قبل كده، ادخل من صفحة الدخول بدل ما تعمل حساب جديد. غير كده ابعتلي على واتساب وأنا أظبطهولك.", false);
      form.reset();
      if (data.session) setTimeout(() => { location.href = "student.html"; }, 1200);
    } catch (err) {
      message("#register-message", friendlyError(err));
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

function initLogin() {
  /* الباب الوحيد: أي حساب مسجل دخوله بيتحوّل لواجهته حسب دوره، من غير ما يعرف اللينك */
  if (sb) {
    const fromLink = /access_token|refresh_token/.test(location.hash || "");
    const sendHome = async () => {
      const { data } = await sb.auth.getSession();
      if (data?.session) { await routeByRole(); return; }
      if (fromLink) message("#login-message", "اللينك ده انتهت صلاحيته. سجّل دخولك بالبريد وكلمة المرور.");
    };
    if (fromLink) setTimeout(sendHome, 500); else sendHome();
  }
  $("#login-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (needConfig()) return;
    const f = new FormData(e.currentTarget), btn = $('button[type="submit"]', e.currentTarget);
    btn.disabled = true;
    try {
      /* الدخول بالبريد أو بالموبايل: لو مفيش @ يبقى رقم، ونجيب بريد الحساب من الرقم */
      const idRaw = String(f.get("email") || "").trim();
      let email = idRaw;
      if (idRaw && idRaw.indexOf("@") === -1) {
        const { data: found, error: lookupError } = await sb.rpc("email_for_phone", { p_phone: idRaw });
        if (lookupError) throw lookupError;
        if (!found) throw new Error("مفيش حساب بالرقم ده. جرّب البريد اللي سجلت بيه، أو اعمل حساب جديد.");
        email = found;
      }
      const { error } = await sb.auth.signInWithPassword({ email, password: f.get("password") });
      if (error) throw error;
      const pending = localStorage.getItem(PENDING_GROUP_KEY);
      if (pending) {
        const { error: enrollError } = await sb.rpc("enroll_self_in_group", { p_group_id: pending });
        if (!enrollError) localStorage.removeItem(PENDING_GROUP_KEY);
      }
      await routeByRole();
    } catch (err) {
      message("#login-message", friendlyError(err));
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------- مشترك ---------- */
function commonDash(ctx) {
  const name = ctx.profile.name || ctx.user.email;
  ["#welcome-name", "#student-name", "#teacher-name", "#staff-name"].forEach(sel => { const el = $(sel); if (el) el.textContent = name; });
  const today = $("#today-date");
  if (today) today.textContent = new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
}
function table(headers, rows) { return `<table><thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`; }
/* ---------- عناصر الواجهة الجديدة: تابات، قائمة هادية، سكيليتون، حالة فاضية ---------- */
function initAppTabs() {
  const nav = $(".app-tabs"); if (!nav) return;
  const tabs = $$(".app-tab", nav);
  tabs.forEach(btn => btn.addEventListener("click", () => {
    tabs.forEach(b => { const on = b === btn; b.classList.toggle("active", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $$(".app-panel").forEach(p => p.classList.toggle("active", p.id === btn.dataset.panel));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));
}
function initQuiet() {
  $$(".quiet-row[data-expand]").forEach(row => {
    if (row.dataset.bound) return;
    row.dataset.bound = "1";
    row.addEventListener("click", () => {
      const open = row.getAttribute("aria-expanded") === "true";
      row.setAttribute("aria-expanded", open ? "false" : "true");
      const d = row.parentElement.querySelector(".quiet-detail");
      if (d) d.classList.toggle("open", !open);
    });
  });
}
function skeleton(n, tall) { return '<div class="skel">' + Array.from({ length: n }, () => '<div class="skel-row' + (tall ? ' tall' : '') + '"></div>').join('') + '</div>'; }
function emptyCard(title, note) {
  return '<div class="empty-card"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M9 15.5c.9-.8 1.9-1.2 3-1.2s2.1.4 3 1.2"/></svg>' +
    '<b>' + esc(title) + '</b><span>' + esc(note) + '</span></div>';
}
function fillSelect(sel, rows, placeholder = "اختار", label = x => x.name) { if (!sel) return; sel.innerHTML = `<option value="">${esc(placeholder)}</option>` + rows.map(x => `<option value="${x.id}">${esc(label(x))}</option>`).join(""); }
function initTabs() {
  $$(".tab").forEach(b => b.addEventListener("click", () => {
    const key = b.dataset.tab;
    if (!key) return;
    $$(".tab").forEach(x => x.classList.toggle("active", x === b));
    $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${key}` || p.id.endsWith(`-tab-${key}`)));
  }));
}
function initModals() { $$("[data-close]").forEach(b => b.onclick = () => b.closest(".modal").classList.remove("open")); }
$$("[data-logout]").forEach(b => b.addEventListener("click", async () => { if (sb) await sb.auth.signOut(); location.href = "index.html"; }));

/* ---------- لوحة الطالب ---------- */
async function initStudent() {
  const ctx = await requireRole("student");
  if (!ctx) return;
  commonDash(ctx);
  initAppTabs(); initQuiet();
  const uid = ctx.user.id;

  const { data: enrolls } = await sb.from("enrollments").select("group_id,groups(id,name,grade,schedule)").eq("student_id", uid);
  const groupIds = (enrolls || []).map(x => x.group_id);
  const group = enrolls?.[0]?.groups || null;
  const groupName = $("#student-group");
  if (groupName) groupName.textContent = group?.name || "غير محددة";

  let sessions = [], materials = [], grades = [], attendance = [];
  if (groupIds.length) {
    const [s, m, g, a] = await Promise.all([
      sb.from("sessions").select("*").in("group_id", groupIds).gte("date", new Date().toISOString().slice(0, 10)).order("date"),
      sb.from("materials").select("*").in("group_id", groupIds).eq("visible_to_students", true).order("created_at", { ascending: false }),
      sb.from("grades").select("*").eq("student_id", uid).order("created_at", { ascending: false }).limit(10),
      sb.from("attendance").select("status,session_id").eq("student_id", uid)
    ]);
    sessions = (s.data || []).filter(isUpcoming); materials = m.data || []; grades = g.data || []; attendance = a.data || [];
  }

  const present = attendance.filter(x => x.status === "present").length;
  const rate = $("#attendance-rate");
  if (rate) { rate.setAttribute("dir", "ltr"); rate.textContent = attendance.length ? Math.round(present / attendance.length * 100) + "%" : "—"; }
  const latest = $("#latest-grade"); if (latest) latest.textContent = grades[0] ? grades[0].score + "/" + grades[0].total : "—";
  const latestLabel = $("#latest-grade-label"); if (latestLabel) latestLabel.textContent = grades[0]?.title || "لا توجد درجات بعد";
  const next = $("#next-session"); if (next) next.textContent = sessions[0] ? formatDate(sessions[0].date) : "لا توجد";
  const nextTopic = $("#next-topic"); if (nextTopic) nextTopic.textContent = sessions[0]?.topic || "تابع جدول مجموعتك";

  /* كارت الحصة الجاية فوق الأرقام */
  const nextHost = $("#student-next-card");
  if (nextHost) {
    if (sessions[0]) {
      const s0 = sessions[0];
      nextHost.innerHTML = '<article class="today-card next-card"><div class="next-when"><span class="pill pill--task">الحصة الجاية</span><span>' + esc(formatDate(s0.date)) + (s0.start_time ? " · " + esc(fmtTime(s0.start_time)) : "") + '</span></div>' +
        '<h3>' + esc(s0.topic || "حصة جديدة") + '</h3>' +
        '<p>' + esc(group?.name || "") + (group?.schedule ? ' · ' + esc(group.schedule) : "") + '</p></article>';
    } else {
      nextHost.innerHTML = '';
    }
  }

  /* الحصص: كروت هادية بنوع في شيبس */
  const sessionsHost = $("#student-sessions");
  if (sessionsHost) {
    sessionsHost.innerHTML = sessions.length
      ? sessions.map(s => '<article class="row-card"><span class="pill pill--task">حصة</span><div class="rc-body"><span class="rc-title">' + esc(s.topic || "حصة") + '</span><span class="rc-meta">' + esc(formatDate(s.date)) + (s.start_time ? " · " + esc(fmtTime(s.start_time)) : "") + ' · ' + esc(group?.name || "مجموعتك") + '</span></div></article>').join("")
      : emptyCard("مفيش حصص جاية", "أول ما تتحجز حصة لمجموعتك هتلاقيها هنا بموعدها وموضوعها.");
  }

  /* الحساب: المطلوب والاستحقاق وسجل المدفوعات - نفس منطق شاشة ولي الأمر */
  const moneyHost = $("#student-money"), payHost = $("#student-payments");
  if (moneyHost || payHost) {
    const [balRes, payRes, setRes] = await Promise.all([
      sb.from("student_balances").select("*").eq("student_id", uid),
      sb.from("payments").select("amount,paid_at,status").eq("student_id", uid).order("paid_at", { ascending: false }),
      sb.from("settings").select("value").eq("key", "currency").maybeSingle()
    ]);
    const cur = (setRes.data && setRes.data.value) || "";
    /* المبلغ دايمًا موجب بأرقام لاتينية؛ الاتجاه هو اللي بيقول الإشارة */
    /* نفس تنسيق الفلوس في باقي المنصة: رقم لاتيني والعملة بعده */
    const cash = n => Math.abs(Number(n) || 0).toLocaleString("en-US") + " " + esc(cur || "ج.م");
    const balances = balRes.data || [];
    const pays = payRes.data || [];
    const due = balances.reduce((a, r) => a + (Number(r.due_total) || 0), 0);
    const paid = balances.reduce((a, r) => a + (Number(r.paid_total) || 0), 0);
    const bal = balances.reduce((a, r) => a + (Number(r.balance) || 0), 0);
    const monthly = balances.reduce((a, r) => a + (Number(r.price) || 0), 0);
    const nextDue = balances.map(r => r.due_date).filter(Boolean).sort()[0] || null;
    if (moneyHost) {
      moneyHost.innerHTML = balances.length
        ? '<div class="data-row"><div><b>المطلوب</b><small>' + (bal > 0 ? "متأخرات عليك" : bal < 0 ? "دفعت مقدماً" : "حسابك مظبوط") + '</small></div><strong class="' + (bal > 0 ? "bal bal-due" : bal < 0 ? "bal bal-ahead" : "bal bal-ok") + '">' + (bal > 0 ? cash(bal) : bal < 0 ? cash(bal) : "—") + '</strong></div>'
          + (nextDue ? '<div class="data-row"><div><b>الاستحقاق</b><small>معاد السداد الجاي</small></div><strong>' + esc(formatDate(nextDue)) + '</strong></div>' : '')
          + '<div class="data-row"><div><b>الاشتراك الشهري</b><small>حسب مجموعتك</small></div><strong>' + cash(monthly) + '</strong></div>'
          + '<div class="data-row"><div><b>إجمالي المدفوع</b><small>من إجمالي ' + cash(due) + '</small></div><strong>' + cash(paid) + '</strong></div>'
        : emptyCard("حسابك مش مسجل لسه", "أول ما تتسجل في مجموعة ويتسجل حسابها، هتلاقي المطلوب والاستحقاق هنا.");
    }
    if (payHost) {
      payHost.innerHTML = pays.length
        ? table(["المبلغ", "التاريخ", "الحالة"], pays.map(x => [cash(x.amount), x.paid_at ? formatDate(x.paid_at) : "—", x.status === "paid" ? "مدفوعة" : "غير مدفوعة"]))
        : "";
    }
  }

  /* الملفات */
  const materialsHost = $("#student-materials");
  if (materialsHost) {
    materialsHost.innerHTML = materials.length
      ? materials.map(m => '<article class="row-card"><span class="pill pill--att">ملف</span><div class="rc-body"><span class="rc-title">' + esc(m.title) + '</span><span class="rc-meta">ملف دراسي من الدكتور</span></div><a class="rc-action" href="' + esc(m.file_url) + '" target="_blank" rel="noopener">فتح ↗</a></article>').join("")
      : emptyCard("مفيش ملفات متاحة", "الملازم والملفات اللي الدكتور ينزلها لمجموعتك هتظهر هنا.");
  }

  /* الدرجات: القيمة نص عادي، والدوس يفتح التفاصيل */
  const gradesHost = $("#student-grades");
  if (gradesHost) {
    gradesHost.innerHTML = grades.length
      ? grades.map(g => {
          const pct = g.total ? Math.max(0, Math.min(100, Math.round(g.score / g.total * 100))) : 0;
          return '<div class="quiet-item"><button type="button" class="quiet-row" data-expand aria-expanded="false">' +
            '<span class="quiet-main"><b>' + esc(g.title || "تقييم") + '</b><small>' + esc(formatDate(g.created_at)) + '</small></span>' +
            '<span class="quiet-val">' + esc(g.score) + '<em>/' + esc(g.total) + '</em></span>' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>' +
            '<div class="quiet-detail"><dl><dt>النسبة</dt><dd>' + pctHtml(pct) + '</dd><dt>التاريخ</dt><dd>' + esc(formatDate(g.created_at)) + '</dd></dl>' +
            '<div class="qbar" style="--p:' + pct + '"><i></i></div></div></div>';
        }).join("")
      : emptyCard("لسه مفيش درجات", "أول ما تتحفظ أول درجة ليك هتظهر هنا مع نسبتك.");
  }
  initQuiet();
  await paintMetrics($("#student-metrics"), uid, groupIds);

  const board = $("#student-leaderboard");
  if (board) {
    let leaders = [];
    const viewRes = await sb.from("student_leaderboard").select("name,xp,rank").limit(5);
    if (viewRes.error) {
      const rpcRes = await sb.rpc("get_leaderboard", { p_limit: 5 });
      leaders = Array.isArray(rpcRes.data) ? rpcRes.data : [];
    } else {
      leaders = viewRes.data || [];
    }
    board.innerHTML = leaders.length ? leaders.map(x => '<div class="leaderboard-item"><span>' + esc(x.rank) + '. ' + esc(x.name) + '</span><strong>' + esc(x.xp) + ' XP</strong></div>').join("") : '<p class="empty-state">سيظهر ترتيب الطلاب بعد بدء جمع النقاط.</p>';
  }
}

/* ---------- لوحة المدرس ---------- */
let teacherGroups = [], teacherStudents = [];
/* ---------- تحليلات التحصيل: بتبني الـHTML من groups و student_balances ----------
   المطلوب = مجموع due_total (سعر الاشتراك × عدد الشهور لكل طالب)
   المتحصل = مجموع paid_total، والباقي = المطلوب - المتحصل
   النسب محسوبة ومقصوصة على 0..100، ولو المطلوب صفر بتطلع 0% من غير قسمة على صفر */
function payAnalyticsHTML(groups, balances, cur, people, links) {
  const money = n => Math.abs(Number(n) || 0).toLocaleString("en-US") + (cur ? " " + esc(cur) : "");
  const share = (part, whole) => (whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0);

  const bucket = new Map();
  const ensure = (id, name) => {
    if (!bucket.has(id)) bucket.set(id, { name: name || "مجموعة", expected: 0, paid: 0, students: 0 });
    return bucket.get(id);
  };
  (groups || []).forEach(g => ensure(g.id, g.name));
  (balances || []).forEach(b => {
    const g = ensure(b.group_id, b.group_name);
    g.expected += Math.max(0, Number(b.due_total) || 0);
    g.paid += Math.max(0, Number(b.paid_total) || 0);
    g.students += 1;
  });

  const rows = [...bucket.values()].map(g => {
    const expected = Math.max(0, g.expected), paid = Math.max(0, g.paid);
    const remaining = Math.max(0, expected - paid);
    const collectedPct = share(paid, expected);
    return { name: g.name, students: g.students, expected, paid, remaining, collectedPct, remainingPct: expected > 0 ? 100 - collectedPct : 0 };
  }).sort((a, b) => b.expected - a.expected || a.name.localeCompare(b.name, "ar"));

  if (!rows.length) return '<div class="empty-state">مفيش مجموعات لسه. ضيف مجموعة من تاب المجموعات وتبدأ تشوف التحصيل هنا.</div>';

  const total = rows.reduce((t, r) => ({ expected: t.expected + r.expected, paid: t.paid + r.paid }), { expected: 0, paid: 0 });
  const totalRemaining = Math.max(0, total.expected - total.paid);
  const totalPct = share(total.paid, total.expected);

  const kpis = '<div class="metric-grid pay-kpis">'
    + `<article class="metric-card"><span>إجمالي المطلوب</span><strong>${money(total.expected)}</strong><small>على كل المجموعات</small></article>`
    + `<article class="metric-card"><span>المتحصل</span><strong>${money(total.paid)}</strong><small>دفعات مدفوعة</small></article>`
    + `<article class="metric-card"><span>الباقي</span><strong>${money(totalRemaining)}</strong><small>لسه متحصلش</small></article>`
    + `<article class="metric-card"><span>نسبة التحصيل</span><strong>${pctHtml(totalPct)}</strong><small>من إجمالي المطلوب</small></article>`
    + '</div>';

  const list = rows.map(r => {
    const note = r.students === 0 ? "مفيش طلبة مسجلين" : r.expected === 0 ? "مفيش مبالغ مستحقة" : `${r.students} طالب`;
    return `<li class="pay-row">
      <div class="pay-row-top">
        <span class="pay-name">${esc(r.name)}</span>
        <span class="pay-pcts"><span class="${r.collectedPct === 0 ? "is-zero" : ""}">تحصيل ${pctHtml(r.collectedPct)}</span><span class="pay-amt">${money(r.paid)}</span></span>
      </div>
      <div class="pay-bar" role="img" aria-label="متحصل ${r.collectedPct} في المية والباقي ${r.remainingPct} في المية">
        <i style="width:${r.collectedPct}%"></i><b style="width:${r.remainingPct}%"></b>
      </div>
      <div class="pay-foot"><span>باقي <b>${money(r.remaining)}</b></span></div>
      <div class="pay-meta">من ${money(r.expected)} · ${note}</div>
    </li>`;
  }).join("");

  /* ---------- المتأخرات: مين عليه فلوس، وكام، وزر واتساب ---------- */
  const byId = new Map((people || []).map(x => [x.id, x]));
  const parentOf = new Map();
  (links || []).forEach(l => { if (l && l.student_id && !parentOf.has(l.student_id)) parentOf.set(l.student_id, l.parent_id); });
  const debtorPhone = b => {
    const st = byId.get(b.student_id) || {};
    const pid = parentOf.get(b.student_id);
    const pa = pid ? (byId.get(pid) || {}) : {};
    return { phone: waPhone(st.phone) ? st.phone : (waPhone(pa.phone) ? pa.phone : ""), from: waPhone(st.phone) ? "الطالب" : "ولي الأمر" };
  };
  const debts = (balances || [])
    .filter(b => (Number(b.balance) || 0) > 0)
    .map(b => {
      const st = byId.get(b.student_id) || {};
      const ph = debtorPhone(b);
      return {
        name: st.name || "طالب", groupId: b.group_id, groupName: b.group_name || "مجموعة",
        amount: Number(b.balance) || 0, due: b.due_date || "", phone: ph.phone, from: ph.from
      };
    });
  const owedTotal = debts.reduce((t, d) => t + d.amount, 0);

  let debtsHtml;
  if (!debts.length) {
    debtsHtml = '<div class="empty-state">مفيش متأخرات — كل الطلاب مظبوطين.</div>';
  } else {
    const sections = new Map();
    debts.forEach(d => {
      if (!sections.has(d.groupId)) sections.set(d.groupId, { name: d.groupName, rows: [], sum: 0 });
      const sec = sections.get(d.groupId);
      sec.rows.push(d); sec.sum += d.amount;
    });
    debtsHtml = [...sections.values()]
      .sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name, "ar"))
      .map(sec => {
        const rows = sec.rows.sort((a, b) => b.amount - a.amount).map(d => {
          const month = d.due ? formatDate(d.due) : "";
          const msg = `أهلاً، تذكير بخصوص اشتراك ${d.name} في ${sec.name}. المتبقي ${money(d.amount)}${month ? "، والاستحقاق " + month : ""}. شكراً، د محمود بلاسي`;
          const btn = d.phone
            ? `<a class="btn btn-ghost btn-sm debt-wa" href="${esc(waLink(d.phone, msg))}" target="_blank" rel="noopener">واتساب</a>`
            : '<span class="btn btn-ghost btn-sm debt-wa is-off" aria-disabled="true">مفيش رقم</span>';
          return `<li class="debt-row">
            <div class="debt-main"><b>${esc(d.name)}</b><small>${month ? "استحقاق " + esc(month) : "متأخر"}</small></div>
            <span class="debt-amt">${money(d.amount)}</span>
            ${btn}
          </li>`;
        }).join("");
        return `<div class="debt-group">
          <div class="debt-group-head"><span>${esc(sec.name)}</span><b>${money(sec.sum)}</b></div>
          <ul class="debt-rows">${rows}</ul>
        </div>`;
      }).join("");
  }

  return kpis
    + '<div class="pay-board">'
    + '<div class="pay-board-top"><div><span class="eyebrow">التحصيل لكل مجموعة</span><h3>المتحصل مقابل الباقي</h3></div>'
    + '<div class="pay-legend"><i class="paid"></i>متحصل<i class="due"></i>باقي</div></div>'
    + `<ul class="pay-rows">${list}</ul>`
    + '</div>'
    + '<div class="pay-board pay-debts">'
    + '<div class="pay-board-top"><div><span class="eyebrow">متأخرات</span><h3>الطلاب اللي عليهم فلوس</h3></div>'
    + `<span class="debt-total">${money(owedTotal)}</span></div>`
    + debtsHtml
    + '</div>';
}

/* ---------- لوحات المكتب: المدرس والسكرتارية ---------- */
async function initStaff(p, role) {
  const ctx = await requireRole(role);
  if (!ctx) return;
  commonDash(ctx);
  const dashName = $("#dash-name"); if (dashName) dashName.textContent = ctx.profile.name || ctx.user.email;
  initTabs(); initModals();

  const S = { groups: [], people: [], students: [], enrollments: [], sessions: [], grades: [], payments: [], links: [], parents: [], targets: [], stats: [], shifts: [], settings: [], audit: [], site: [], gstats: [], balances: [], editingGroup: null, editingGrade: null, editingStudent: null, qrStudent: null };
  const el = id => $("#" + p + "-" + id);
  const say = (id, text, bad) => { const e = el(id); if (e) { e.textContent = text || ""; e.style.color = bad ? "#a33" : "#1d6b58"; } };
  const opt = (rows, label, placeholder) => '<option value="">' + esc(placeholder || "اختار") + '</option>' + rows.map(r => `<option value="${r.id}">${esc(label(r))}</option>`).join("");
  const today = () => new Date().toISOString().slice(0, 10);
  const inline = (tbl, id, field, value, type, pk) => `<input class="inline-edit" data-tbl="${tbl}" data-id="${esc(String(id ?? ""))}" data-field="${field}" data-pk="${pk || "id"}" type="${type || "text"}" value="${esc(value ?? "")}">`;
  const pick = (attr, rows, current, label) => `<select data-${attr}>` + rows.map(r => `<option value="${r.id}" ${r.id === current ? "selected" : ""}>${esc(label(r))}</option>`).join("") + '</select>';

  async function loadAll() {
    const [g, pe, e, s, gr, pay, lnk, gs, bal] = await Promise.all([
      sb.from("groups").select("id,name,grade,price,schedule,capacity,created_at").order("created_at", { ascending: false }),
      sb.from("profiles").select("id,name,email,phone,role,qr_code,grade,parent_phone").order("name"),
      sb.from("enrollments").select("id,student_id,group_id,created_at").order("created_at", { ascending: false }).limit(1000),
      sb.from("sessions").select("*").order("date", { ascending: false }).limit(500),
      sb.from("grades").select("id,student_id,group_id,title,score,total,created_at").order("created_at", { ascending: false }).limit(1000),
      sb.from("payments").select("id,student_id,group_id,amount,paid_at,status").order("created_at", { ascending: false }).limit(500),
      sb.from("parent_students").select("id,parent_id,student_id,relation,created_at"),
      sb.from("group_stats").select("group_id,capacity,students,last_session"),
      sb.from("student_balances").select("*")
    ]);
    if (g.error) { showLoadError(g.error); return false; }
    S.groups = g.data || [];
    S.people = pe.data || [];
    /* لو العمودين الجداد لسه مش موجودين في الداتابيز: بنرجع للقراءة القديمة بدل ما اللوحة تقع */
    if (pe.error) {
      const retry = await sb.from("profiles").select("id,name,email,phone,role,qr_code").order("name");
      S.people = retry.data || [];
    }
    S.students = S.people.filter(x => x.role === "student");
    S.parents = S.people.filter(x => x.role === "parent");
    S.enrollments = e.data || []; S.sessions = s.data || []; S.grades = gr.data || []; S.payments = pay.data || []; S.links = lnk.data || [];
    S.gstats = gs.data || []; S.balances = bal.data || [];
    return true;
  }

  const groupName = id => (S.groups.find(g => g.id === id) || {}).name || "—";
  const studentOf = id => S.students.find(x => x.id === id) || S.people.find(x => x.id === id) || {};

  /* ---------- الطلاب ---------- */
  function renderStudents(query) {
    const q = (query || "").toLowerCase();
    const rows = S.enrollments.filter(e => {
      if (!q) return true;
      const st = studentOf(e.student_id);
      return [st.name, st.phone, groupName(e.group_id)].join(" ").toLowerCase().includes(q);
    });
    const host = el("students"); if (!host) return;
    if (!rows.length) { host.innerHTML = '<div class="empty-state">مفيش طلاب مسجلين لسه. ضيف طالب من فوق بالبريد اللي سجل بيه.</div>'; return; }
    const cur = (S.settings.find(x => x.key === "currency") || {}).value || "";
    // المبلغ بيتعرض دايمًا موجب؛ الاتجاه (متأخرات / مدفوع مقدماً) هو اللي بيقول الإشارة
    // المبالغ بأرقام لاتينية: الصفر العربي (٠) جنب العملة بيتقري كأنه علامة سالب
    const money = n => Math.abs(Number(n) || 0).toLocaleString("en-US") + (cur ? " " + esc(cur) : "");
    host.innerHTML = table(["الطالب", "الموبايل", "المجموعة", "الحساب", "الكود", ""], rows.map(e => {
      const st = studentOf(e.student_id);
      const b = S.balances.find(x => x.student_id === e.student_id && x.group_id === e.group_id) || null;
      let balCell = "—";
      if (b) {
        const v = Number(b.balance) || 0;
        const cls = v > 0 ? "bal-due" : v < 0 ? "bal-ahead" : "bal-ok";
        const txt = v > 0 ? "متأخرات " + money(v) : v < 0 ? "مدفوع مقدماً " + money(v) : "مظبوط";
        balCell = `<span class="bal ${cls}">${txt}</span>` + (b.due_date ? `<small class="bal-due-date">الاستحقاق ${formatDate(b.due_date)}</small>` : "");
      }
      return [inline("profiles", st.id, "name", st.name) + (st.grade ? `<small class="cell-sub">${esc(st.grade)}</small>` : ""),
        inline("profiles", st.id, "phone", st.phone) + (st.parent_phone ? `<small class="cell-sub">ولي الأمر: ${esc(st.parent_phone)}</small>` : ""),
        pick("enr", S.groups, e.group_id, g => g.name), balCell, `<code>${esc(st.qr_code || "—")}</code>`,
        `<button class="btn btn-ghost btn-sm" data-qr="${e.student_id}">بطاقة QR</button><button class="btn btn-ghost btn-sm" data-link-parent="${e.student_id}">ولي أمر</button><button class="btn btn-ghost btn-sm" data-drop="${e.id}">إزالة</button>`];
    }));
    $$("#" + p + "-students select[data-enr]").forEach((sel, i) => sel.dataset.enr = rows[i].id);
  }
  el("student-search")?.addEventListener("input", ev => renderStudents(ev.target.value.trim()));

  el("student-add")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const nameEl = el("student-name"), phoneEl = el("student-phone"), emailEl = el("student-email");
    const name = nameEl ? nameEl.value.trim() : "";
    const phone = phoneEl ? phoneEl.value.trim() : "";
    const email = emailEl ? emailEl.value.trim().toLowerCase() : "";
    const gid = el("student-group").value;
    if (!gid) { toast("اختار المجموعة الأول"); return; }
    /* لو اتكتب بريد: بنلاقي الحساب القديم ونضمه للمجموعة */
    if (email) {
      const st = S.people.find(x => (x.email || "").toLowerCase() === email);
      if (!st) { toast("مفيش حساب بالبريد ده. سيب البريد فاضي وهنعمل حساب جديد بالاسم والموبايل."); return; }
      if (st.role !== "student") { toast("الحساب ده مش طالب. غيّر دوره من تاب الحسابات الأول."); return; }
      if (S.enrollments.some(e => e.student_id === st.id && e.group_id === gid)) { toast("الطالب مسجل في المجموعة دي بالفعل."); return; }
      const { error } = await sb.from("enrollments").insert({ student_id: st.id, group_id: gid, registered_by: ctx.user.id });
      if (error) { toast(friendlyError(error)); return; }
      toast("تمت إضافة الطالب للمجموعة");
      return refresh();
    }
    /* من غير بريد: حساب جديد بالاسم والموبايل، والدخول يتظبط بعدين بكلمة مرور */
    if (!name) { toast("اكتب اسم الطالب"); return; }
    if (!phone) { toast("اكتب موبايل الطالب عشان يوصله تذكير الواتساب"); return; }
    const { data, error } = await sb.rpc("create_student", { p_name: name, p_phone: phone, p_group_id: gid });
    if (error) { toast(friendlyError(error)); return; }
    if (nameEl) nameEl.value = ""; if (phoneEl) phoneEl.value = "";
    const created = Array.isArray(data) ? data[0] : data;
    toast("تمت إضافة " + (created?.name || name) + " للمجموعة");
    await refresh();
  });

  el("student-edit")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    if (!S.editingStudent) return;
    const { error } = await sb.from("profiles").update({ name: el("edit-name").value.trim(), phone: el("edit-phone").value.trim() || null }).eq("id", S.editingStudent);
    if (error) { toast(friendlyError(error)); return; }
    el("student-modal").classList.remove("open");
    toast("تم حفظ بيانات الطالب");
    await refresh();
  });

  /* ---------- المجموعات ---------- */
  function renderGroups() {
    const host = el("groups"); if (!host) return;
    if (!S.groups.length) { host.innerHTML = '<div class="empty-state">مفيش مجموعات لسه.</div>'; return; }
    host.innerHTML = table(["المجموعة", "المرحلة", "السعر", "المواعيد", "الطلاب", ""], S.groups.map(g => {
      const st = S.gstats.find(x => x.group_id === g.id) || null;
      const used = st ? Number(st.students) || 0 : S.enrollments.filter(e => e.group_id === g.id).length;
      const cap = st && st.capacity != null ? Number(st.capacity) : (g.capacity != null ? Number(g.capacity) : null);
      const seats = cap ? `${used} من ${cap}` + (used >= cap ? ' <span class="seats-full">المجموعة اتملت</span>' : '') : String(used);
      return [inline("groups", g.id, "name", g.name), inline("groups", g.id, "grade", g.grade),
        inline("groups", g.id, "price", g.price, "number"), inline("groups", g.id, "schedule", g.schedule),
        seats,
        `<button class="btn btn-ghost btn-sm" data-edit-group="${g.id}">تعديل</button><button class="btn btn-ghost btn-sm" data-del-group="${g.id}">حذف</button>`];
    }));
  }

  function resetGroupForm() {
    S.editingGroup = null;
    ["group-name", "group-stage", "group-price", "group-schedule", "group-capacity"].forEach(id => { const e = el(id); if (e) e.value = ""; });
    const ampm = el("group-ampm"); if (ampm) ampm.value = "م";
    const b = el("group-save"); if (b) b.textContent = "إضافة مجموعة";
    const c = el("group-cancel"); if (c) c.hidden = true;
  }

  el("group-cancel")?.addEventListener("click", resetGroupForm);
  el("group-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const capEl = el("group-capacity");
    const capacity = capEl && capEl.value.trim() !== "" ? Number(capEl.value) : null;
    if (capacity !== null && (!Number.isFinite(capacity) || capacity < 1)) { toast("السعة لازم تكون رقم أكبر من صفر، أو سيبها فاضية"); return; }
    const ampmEl = el("group-ampm");
    const schedule = normalizeSchedule(el("group-schedule").value, ampmEl ? ampmEl.value : "م");
    const payload = { name: el("group-name").value.trim(), grade: el("group-stage").value.trim() || null, price: Number(el("group-price").value || 0), schedule, capacity };
    if (!payload.name) { toast("اكتب اسم المجموعة"); return; }
    const res = S.editingGroup
      ? await sb.from("groups").update(payload).eq("id", S.editingGroup)
      : await sb.from("groups").insert({ ...payload, teacher_id: ctx.user.id });
    if (res.error) { toast(friendlyError(res.error)); return; }
    toast(S.editingGroup ? "تم تعديل المجموعة" : "تم إنشاء المجموعة");
    resetGroupForm();
    await refresh();
  });

  /* ---------- الحضور + الباركود ---------- */
  function fillGroupSelects() {
    ["student-group", "sess-group", "att-group", "grade-group", "pay-group", "exam-group"].forEach(id => {
      const s = el(id); if (!s) return;
      const keep = s.value;
      s.innerHTML = opt(S.groups, g => g.name, "اختار المجموعة");
      if (keep) s.value = keep;
    });
    { const s = el("parent-student"); if (s) s.innerHTML = opt(S.students, x => (x.name || x.email) + (x.phone ? " · " + x.phone : ""), "اختار الطالب"); }
    const t = el("target-staff"); if (t) t.innerHTML = opt(S.people.filter(x => x.role === "secretary"), x => x.name || x.email, "اختار السكرتير");
  }

  function fillStudentsFor(groupId, targetId) {
    const rows = S.enrollments.filter(e => e.group_id === groupId).map(e => studentOf(e.student_id));
    const s = el(targetId); if (!s) return;
    s.innerHTML = opt(rows, x => x.name || x.email, "اختار الطالب");
  }
  el("grade-group")?.addEventListener("change", ev => fillStudentsFor(ev.target.value, "grade-student"));
  el("pay-group")?.addEventListener("change", ev => fillStudentsFor(ev.target.value, "pay-student"));

  function renderRoster(rows, old, sessionId) {
    const host = el("roster"); if (!host) return;
    if (!rows.length) { host.innerHTML = '<div class="empty-state">مفيش طلاب في المجموعة دي.</div>'; return; }
    const oldMap = new Map((old || []).map(x => [x.student_id, x.status]));
    host.innerHTML = `<form id="${p}-roster-form"><div class="data-list">${rows.map(st => `<div class="data-row"><b>${esc(st.name || "طالب")}</b><select data-student="${st.id}"><option value="present" ${oldMap.get(st.id) === "present" ? "selected" : ""}>حاضر</option><option value="absent" ${oldMap.get(st.id) === "absent" ? "selected" : ""}>غائب</option><option value="late" ${oldMap.get(st.id) === "late" ? "selected" : ""}>متأخر</option></select></div>`).join("")}</div><button class="btn btn-gold" style="margin-top:14px">حفظ الحضور</button></form>`;
    $("#" + p + "-roster-form").addEventListener("submit", async ev => {
      ev.preventDefault();
      const recs = $$("#" + p + "-roster-form select").map(s => ({ session_id: sessionId, student_id: s.dataset.student, status: s.value, marked_by: ctx.user.id }));
      const { error } = await sb.from("attendance").upsert(recs, { onConflict: "session_id,student_id" });
      toast(error ? friendlyError(error) : "تم حفظ الحضور");
    });
  }

  el("sess-group")?.addEventListener("change", () => { const d = el("sess-date"); if (d && !d.value) d.value = today(); });
  el("att-group")?.addEventListener("change", ev => {
    const rows = S.sessions.filter(s => s.group_id === ev.target.value);
    const s = el("att-session");
    s.innerHTML = '<option value="">اختار الحصة</option>' + rows.map(x => `<option value="${x.id}">${formatDate(x.date)}${x.start_time ? " " + fmtTime(x.start_time) : ""} - ${esc(x.topic || "حصة")}</option>`).join("");
  });
  el("session-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const payload = { group_id: el("sess-group").value, date: el("sess-date").value, topic: el("sess-topic").value.trim() };
    const timeEl = el("sess-time"); const time = timeEl ? timeEl.value : "";
    if (time) payload.start_time = time;
    let { error } = await sb.from("sessions").insert(payload);
    let withoutTime = false;
    /* لو عمود الوقت لسه مش موجود في الداتابيز: نسجل الحصة من غيره ونقول له */
    if (error && time && /start_time|schema cache|column .* does not exist/i.test(String(error.message || "") + " " + String(error.details || ""))) {
      delete payload.start_time;
      const r2 = await sb.from("sessions").insert(payload);
      error = r2.error; withoutTime = !error;
    }
    if (error) { toast(friendlyError(error)); return; }
    toast(withoutTime ? "الحصة اتضافت بدون وقت — شغّل ملف supabase_sessions_time.sql مرة واحدة" : "تمت إضافة الحصة");
    await refresh();
  });
  el("att-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const sid = el("att-session").value, gid = el("att-group").value;
    if (!sid) { toast("اختار الحصة الأول"); return; }
    const rows = S.enrollments.filter(e => e.group_id === gid).map(e => studentOf(e.student_id));
    const { data: old, error } = await sb.from("attendance").select("student_id,status").eq("session_id", sid);
    if (error) { toast(friendlyError(error)); return; }
    renderRoster(rows, old, sid);
  });

  /* ---------- ماسح الباركود ---------- */
  let scanner = null, scanPaused = false, lastCode = null;
  async function startScan() {
    if (!window.Html5Qrcode) { say("scan-msg", "مكتبة السكانر مش محمّلة. حدّث الصفحة وجرّب تاني.", true); return; }
    if (!scanner) scanner = new Html5Qrcode(p + "-scan-reader");
    say("scan-msg", "بنفتح الكاميرا…");
    try {
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 240 }, onScan, () => {});
      el("scan-start").hidden = true; el("scan-stop").hidden = false;
      say("scan-msg", "وجّه الكاميرا على كارت الطالب.", false);
    } catch (e) {
      const msg = /NotAllowed|Permission/i.test(String(e && e.name) + String(e && e.message))
        ? "المتصفح رفض الكاميرا. من إعدادات المتصفح اسمح للموقع بالكاميرا، أو سجّل الحضور يدوي من الجدول."
        : "مقدرتش أفتح الكاميرا على الجهاز ده. سجّل الحضور يدوي من الجدول فوق.";
      say("scan-msg", msg, true);
    }
  }
  async function stopScan() {
    if (scanner) { try { await scanner.stop(); } catch (e) { /* already stopped */ } }
    el("scan-start").hidden = false; el("scan-stop").hidden = true;
  }
  el("scan-start")?.addEventListener("click", startScan);
  el("scan-stop")?.addEventListener("click", stopScan);

  /* ---------- مسح كارت الطالب: بيسجل حضور الطالب في الحصة المختارة ---------- */
  let lastScan = null;

  async function rosterFor(sid, gid) {
    const rows = S.enrollments.filter(e => e.group_id === gid).map(e => studentOf(e.student_id));
    const { data: old } = await sb.from("attendance").select("student_id,status").eq("session_id", sid);
    return { rows, old: old || [] };
  }
  async function redrawRoster(sid, gid) {
    const { rows, old } = await rosterFor(sid, gid);
    renderRoster(rows, old, sid);
  }
  function showScanConfirm() {
    const host = el("scan-msg"); if (!host || !lastScan) return;
    host.innerHTML = `تم تسجيل حضور <b>${esc(lastScan.name)}</b> في الحصة`;
    host.style.color = "#1d6b58";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "btn btn-ghost btn-sm"; btn.textContent = "تراجع";
    btn.onclick = undoScan;
    host.appendChild(document.createTextNode(" "));
    host.appendChild(btn);
  }
  async function undoScan() {
    if (!lastScan) return;
    const { sid, gid, studentId, prev, name } = lastScan;
    const res = prev
      ? await sb.from("attendance").update({ status: prev }).eq("session_id", sid).eq("student_id", studentId)
      : await sb.from("attendance").delete().eq("session_id", sid).eq("student_id", studentId);
    if (res.error) { say("scan-msg", friendlyError(res.error), true); return; }
    say("scan-msg", `تم التراجع عن حضور ${name}.`, false);
    lastScan = null;
    await redrawRoster(sid, gid);
  }

  async function onScan(text) {
    if (scanPaused || !text || text === lastCode) return;
    scanPaused = true; lastCode = text;
    try {
      if (scanner && scanner.pause) { try { scanner.pause(true); } catch (e) {} }
      const sid = el("att-session") ? el("att-session").value : "";
      const gid = el("att-group") ? el("att-group").value : "";
      if (!sid) { say("scan-msg", "اختار المجموعة والحصة من فوق الأول، وبعدها امسح الكارت.", true); return; }
      const code = String(text).trim().toUpperCase();
      const st = S.people.find(x => String(x.qr_code || "").toUpperCase() === code);
      if (!st) { say("scan-msg", "الكود ده مش كارت طالب في المنصة. جرّب كارت تاني.", true); return; }
      if (st.role !== "student") { say("scan-msg", `الكود ده لحساب ${st.name} ومش طالب.`, true); return; }
      if (!S.enrollments.some(e => e.student_id === st.id && e.group_id === gid)) {
        say("scan-msg", `${st.name} مش في المجموعة دي.`, true); return;
      }
      const { data: cur, error: e1 } = await sb.from("attendance").select("status").eq("session_id", sid).eq("student_id", st.id).maybeSingle();
      if (e1) { say("scan-msg", friendlyError(e1), true); return; }
      if (cur && cur.status === "present") { say("scan-msg", `${st.name} مسجل حاضر بالفعل.`, false); return; }
      const { error } = await sb.from("attendance").upsert(
        { session_id: sid, student_id: st.id, status: "present", marked_by: ctx.user.id },
        { onConflict: "session_id,student_id" }
      );
      if (error) { say("scan-msg", friendlyError(error), true); return; }
      lastScan = { sid, gid, studentId: st.id, name: st.name || "الطالب", prev: cur ? cur.status : null };
      showScanConfirm();
      await redrawRoster(sid, gid);
    } finally {
      setTimeout(() => { scanPaused = false; lastCode = null; if (scanner && scanner.resume) { try { scanner.resume(); } catch (e) {} } }, 1800);
    }
  }

  /* ---------- الدرجات ---------- */
  function renderGrades() {
    const host = el("grades"); if (!host) return;
    if (!S.grades.length) { host.innerHTML = '<div class="empty-state">مفيش درجات مسجلة لسه.</div>'; return; }
    host.innerHTML = table(["الطالب", "المجموعة", "التقييم", "الدرجة", "التاريخ", ""], S.grades.map(g => [
      esc(studentOf(g.student_id).name || "—"), esc(groupName(g.group_id)), inline("grades", g.id, "title", g.title),
      inline("grades", g.id, "score", g.score, "number") + " / " + inline("grades", g.id, "total", g.total, "number"),
      formatDate(g.created_at), `<button class="btn btn-ghost btn-sm" data-del-grade="${g.id}">حذف</button>`
    ]));
  }
  el("grade-cancel")?.addEventListener("click", () => {
    S.editingGrade = null; el("grade-save").textContent = "حفظ الدرجة"; el("grade-cancel").hidden = true;
    ["grade-title", "grade-score"].forEach(id => { const e = el(id); if (e) e.value = ""; });
  });
  el("grade-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const payload = { group_id: el("grade-group").value, student_id: el("grade-student").value, title: el("grade-title").value.trim(), score: Number(el("grade-score").value), total: Number(el("grade-total").value) };
    if (payload.score > payload.total) { toast("الدرجة أكبر من النهاية العظمى"); return; }
    const res = S.editingGrade
      ? await sb.from("grades").update({ title: payload.title, score: payload.score, total: payload.total }).eq("id", S.editingGrade)
      : await sb.from("grades").insert({ ...payload, created_by: ctx.user.id });
    if (res.error) { toast(friendlyError(res.error)); return; }
    toast(S.editingGrade ? "تم تعديل الدرجة" : "تم حفظ الدرجة");
    S.editingGrade = null; el("grade-save").textContent = "حفظ الدرجة"; el("grade-cancel").hidden = true;
    await refresh();
  });

  /* ---------- الحصص القادمة ---------- */
  function renderNextSessions() {
    const host = el("next-sessions"); if (!host) return;
    host.innerHTML = nextSessionsHTML(S.sessions, groupName, today());
  }

  /* ---------- تحليلات المدفوعات: مطلوب / متحصل / باقي لكل مجموعة ---------- */
  function renderPayAnalytics() {
    const host = el("pay-analytics"); if (!host) return;
    const cur = (S.settings.find(x => x.key === "currency") || {}).value || "ج.م";
    host.innerHTML = payAnalyticsHTML(S.groups, S.balances, cur, S.people, S.links);
  }

  /* ---------- المدفوعات ---------- */
  function renderPayments() {
    const host = el("payments"); if (!host) return;
    if (!S.payments.length) { host.innerHTML = '<div class="empty-state">مفيش مدفوعات مسجلة لسه.</div>'; return; }
    host.innerHTML = table(["الطالب", "المجموعة", "المبلغ", "الحالة", "التاريخ", ""], S.payments.map(x => [
      esc(studentOf(x.student_id).name || "—"), esc(groupName(x.group_id)), inline("payments", x.id, "amount", x.amount, "number"),
      `<select data-pay="${x.id}"><option value="paid" ${x.status === "paid" ? "selected" : ""}>مدفوعة</option><option value="unpaid" ${x.status === "unpaid" ? "selected" : ""}>غير مدفوعة</option></select>`,
      x.paid_at ? formatDate(x.paid_at) : "—",
      `<button class="btn btn-ghost btn-sm" data-del-pay="${x.id}">حذف</button>`
    ]));
  }
  el("payment-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const status = el("pay-status").value;
    const payload = { group_id: el("pay-group").value, student_id: el("pay-student").value, amount: Number(el("pay-amount").value), status, paid_at: status === "paid" ? today() : null, recorded_by: ctx.user.id };
    const { error } = await sb.from("payments").insert(payload);
    if (error) { toast(friendlyError(error)); return; }
    toast("تم تسجيل الدفعة"); await refresh();
  });

  /* ---------- الحسابات (المدرس) ---------- */
  /* بطاقة بيانات الدخول: الاسم والبريد وكلمة المرور، كل واحد ليه زرار نسخ،
     وزرار واتساب واحد يبعتهم للطالب جاهزين */
  function openCreds(person, pass) {
    const modal = el("creds-modal"); if (!modal) return;
    const name = person.name || "الطالب";
    const email = person.email || "";
    const set = (id, text) => { const n = el(id); if (n) n.textContent = text; };
    set("creds-name", name);
    set("creds-email", email);
    set("creds-pass", pass);
    const note = el("creds-note");
    const wa = el("creds-wa");
    const msg = "أهلاً " + name + "، دي بيانات الدخول بتاعتك على منصة د محمود بلاسي:\n"
      + "البريد: " + email + "\n"
      + "كلمة المرور: " + pass + "\n"
      + "ادخل من هنا: https://blasi-lab.github.io/Mahmoud__blasy_platform/login.html";
    const phone = waPhone(person.phone || "");
    if (wa) {
      if (phone) {
        wa.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(msg);
        wa.classList.remove("is-off"); wa.removeAttribute("aria-disabled");
      } else {
        wa.removeAttribute("href");
        wa.classList.add("is-off"); wa.setAttribute("aria-disabled", "true");
      }
    }
    if (note) note.textContent = phone ? "" : "مفيش رقم موبايل للطالب. ضيفه من تاب الطلاب وابعتله البيانات.";
    const bind = (id, value) => {
      const b = el(id); if (!b) return;
      b.onclick = async () => { const ok = await copyText(value); toast(ok ? "تم النسخ" : "مش قادر ينسخ، حدد النص وانسخه بإيدك"); };
    };
    bind("creds-copy-email", email);
    bind("creds-copy-pass", pass);
    modal.classList.add("open");
  }

  function renderAccounts() {
    const host = el("accounts"); if (!host) return;
    host.innerHTML = table(["الاسم", "البريد", "الدور", ""], S.people.map(x => [
      esc(x.name || "—"), esc(x.email || "—"),
      x.role === "teacher" ? '<span class="pill ok">مدرس</span>'
        : `<select data-role-for="${x.id}"><option value="student" ${x.role === "student" ? "selected" : ""}>طالب</option><option value="secretary" ${x.role === "secretary" ? "selected" : ""}>سكرتارية</option><option value="parent" ${x.role === "parent" ? "selected" : ""}>ولي أمر</option></select>`,
      x.role === "teacher" ? "—" : (x.role === "student" ? `<button class="btn btn-gold btn-sm" data-creds="${x.id}">بيانات الدخول</button>` : "") + `<button class="btn btn-ghost btn-sm" data-pass-user="${x.id}">كلمة المرور</button><button class="btn btn-ghost btn-sm" data-del-user="${x.id}">حذف الحساب</button>`
    ]));
  }

  /* ---------- السكرتارية: تارجت وبونص وحضور ---------- */
  function renderStaffStats() {
    const host = el("staff-stats"); if (!host) return;
    if (!S.stats.length) { host.innerHTML = '<div class="empty-state">مفيش حسابات سكرتارية لسه.</div>'; return; }
    host.innerHTML = table(["السكرتير", "طلاب", "تحصيل", "حصص", "التارجت", "نسبة الإنجاز", "البونص"], S.stats.map(s => {
      const t = S.targets.find(x => x.profile_id === s.profile_id && x.month === currentMonth()) || {};
      const students = s.override_students ?? s.students_added;
      const payTotal = Number(s.override_payments ?? s.payments_total ?? 0);
      const sess = s.override_sessions ?? s.sessions_marked;
      const r1 = t.target_students ? Math.min(1, students / t.target_students) : 1;
      const r2 = Number(t.target_payments) ? Math.min(1, payTotal / Number(t.target_payments)) : 1;
      const r3 = t.target_sessions ? Math.min(1, sess / t.target_sessions) : 1;
      const pct = Math.round((r1 + r2 + r3) / 3 * 100);
      const bonus = s.override_bonus ?? Math.round(Number(t.bonus_amount || 0) * (pct / 100));
      return [esc(s.name || "—"), `${students}/${t.target_students || 0}`, `${money(payTotal)} من ${money(t.target_payments || 0)}`, `${sess}/${t.target_sessions || 0}`,
        `${money(t.bonus_amount || 0)}`, pctHtml(pct), `<b>${money(bonus)}</b>`];
    }));
  }

  function renderShifts() {
    const host = el("shifts"); if (!host) return;
    if (!S.shifts.length) { host.innerHTML = '<div class="empty-state">مفيش تسجيل حضور للسكرتارية لسه.</div>'; return; }
    host.innerHTML = table(["السكرتير", "اليوم", "الحضور", "الانصراف", "المدة"], S.shifts.slice(0, 60).map(x => {
      const who = S.people.find(y => y.id === x.profile_id) || {};
      const hhmm = v => v ? new Date(v).toTimeString().slice(0, 5) : "";
      const tcell = (field, v) => `<input type="time" data-shift="${x.id}" data-field="${field}" data-day="${String(x.work_date).slice(0, 10)}" value="${hhmm(v)}">`;
      return [esc(who.name || "—"), formatDate(x.work_date), tcell("check_in", x.check_in), tcell("check_out", x.check_out),
        x.check_in && x.check_out ? `${Math.round((new Date(x.check_out) - new Date(x.check_in)) / 60000)} دقيقة` : "—"];
    }));
  }
  const currentMonth = () => new Date().toISOString().slice(0, 7);

  el("staff-create")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const name = el("new-name").value.trim(), email = el("new-email").value.trim(), pass = el("new-pass").value;
    if (pass.length < 6) { toast("كلمة المرور لازم 6 حروف على الأقل"); return; }
    const { error } = await sb.rpc("create_staff", { p_name: name, p_email: email, p_password: pass, p_role: "secretary" });
    if (error) { toast(friendlyError(error)); return; }
    el("new-name").value = ""; el("new-email").value = ""; el("new-pass").value = "";
    toast("تم إنشاء حساب السكرتير. اديله البريد وكلمة المرور وهو يدخل من صفحة الدخول.");
    await refresh();
  });

  el("target-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const payload = {
      profile_id: el("target-staff").value, month: el("target-month").value,
      target_students: Number(el("target-students").value || 0), target_payments: Number(el("target-payments").value || 0),
      target_sessions: Number(el("target-sessions").value || 0), bonus_amount: Number(el("target-bonus").value || 0)
    };
    const { error } = await sb.from("staff_targets").upsert(payload, { onConflict: "profile_id,month" });
    if (error) { toast(friendlyError(error)); return; }
    toast("تم حفظ التارجت"); await refresh();
  });

  /* ---------- صفحة الموقع ---------- */
  function renderSiteQuick() {
    const host = el("site-quick"); if (!host) return;
    const byKey = new Map(S.site.map(r => [r.key, r.value || ""]));
    host.innerHTML = '<form id="' + p + '-site-quick-form" class="site-quick-form">'
      + SITE_QUICK.map(f => {
        const cur = byKey.get(f.k) || "";
        const shown = f.k === "contact.whatsapp" ? waLocal(cur) : cur;
        return `<label>${esc(f.l)}<textarea data-qk="${f.k}" rows="${f.rows}" placeholder="${esc(f.h)}">${esc(shown)}</textarea><small>${esc(f.h)}</small></label>`;
      }).join("")
      + '<button class="btn btn-gold btn-full" type="submit">حفظ نصوص الصفحة</button></form>';
    const form = el("site-quick-form");
    form?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const rows = SITE_QUICK.map(f => {
        const ta = form.querySelector(`[data-qk="${f.k}"]`);
        let v = ta ? ta.value.trim() : "";
        if (f.k === "contact.whatsapp" && v) v = waPhone(v) || v;
        return { key: f.k, value: v, kind: "text", label: f.l, updated_by: ctx.user.id };
      });
      const { error } = await sb.from("site_content").upsert(rows, { onConflict: "key" });
      if (error) { toast(friendlyError(error)); return; }
      toast("تم حفظ نصوص الصفحة");
      await refresh();
    });
  }

  function renderSite() {
    const host = el("site"); if (!host) return;
    const byKey = new Map(S.site.map(r => [r.key, r.value]));
    host.innerHTML = table(["العنصر", "القيمة (فاضي = النص الأصلي في الصفحة)", ""], SITE_KEYS.map(def => {
      const v = byKey.get(def.k) || "";
      const isMedia = def.m.indexOf("attr:") === 0;
      return [esc(def.l),
        isMedia ? `<span class="muted">${esc(v || "—")}</span>` : inline("site_content", def.k, "value", def.k === "contact.whatsapp" ? waLocal(v) : v, "text", "key"),
        isMedia ? `<input type="file" accept="${def.m.indexOf("poster") > -1 || def.m.indexOf("src") > -1 ? "image/*" : "video/*"}" data-upload="${def.k}" data-kind="media">` : ""];
    }));
    $$("#" + p + "-site input[data-upload]").forEach(inp => inp.addEventListener("change", async ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const key = inp.dataset.upload;
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = key + "-" + Date.now() + "." + ext;
      toast("بنرفع الصورة…");
      const { error } = await sb.storage.from("site").upload(path, file, { upsert: true });
      if (error) { toast(friendlyError(error)); return; }
      const { data } = sb.storage.from("site").getPublicUrl(path);
      const { error: e2 } = await sb.from("site_content").upsert({ key, value: data.publicUrl }, { onConflict: "key" });
      toast(e2 ? friendlyError(e2) : "تم رفع الصورة وتحديث الصفحة");
      await refresh();
    }));
  }

  /* ---------- الإعدادات والسجل (المدرس) ---------- */
  function renderSettings() {
    const host = el("settings"); if (!host) return;
    const labels = { stages: "المراحل (مفصولة بـ |)", currency: "العملة", brand: "اسم المنصة", tagline: "الجملة التعريفية" };
    host.innerHTML = table(["الإعداد", "القيمة"], S.settings.map(x => [
      esc(labels[x.key] || x.key), inline("settings", x.key, "value", x.value, "text", "key")
    ]));
  }
  function renderLog() {
    const host = el("log"); if (!host) return;
    if (!S.audit.length) { host.innerHTML = '<div class="empty-state">مفيش تغييرات مسجلة لسه.</div>'; return; }
    const names = { groups: "مجموعة", profiles: "حساب", enrollments: "تسجيل", sessions: "حصة", attendance: "حضور", grades: "درجة", payments: "دفعة", staff_shifts: "حضور سكرتير", staff_targets: "تارجت", settings: "إعداد" };
    const acts = { INSERT: "إضافة", UPDATE: "تعديل", DELETE: "حذف" };
    host.innerHTML = table(["الوقت", "مين", "إيه", "العملية"], S.audit.slice(0, 60).map(a => [
      new Date(a.changed_at).toLocaleString("ar-EG"), esc(a.changed_by_email || "—"),
      esc(names[a.table_name] || a.table_name), esc(acts[a.action] || a.action)
    ]));
  }

  /* ---------- أولياء الأمور (السكرتارية) ---------- */
  function renderParents() {
    const host = el("parents"); if (!host) return;
    if (!S.links.length) { host.innerHTML = '<div class="empty-state">مفيش أولياء أمور مربوطين لسه.</div>'; return; }
    host.innerHTML = table(["ولي الأمر", "الطالب", "القرابة", "تاريخ الربط", ""], S.links.map(l => {
      const par = S.people.find(x => x.id === l.parent_id) || {};
      return [esc(par.name || par.email || "—"), esc(studentOf(l.student_id).name || "—"), esc(l.relation || "—"), formatDate(l.created_at),
        `<button class="btn btn-ghost btn-sm" data-unlink="${l.id}">فك الربط</button>`];
    }));
  }
  el("parent-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const { error } = await sb.rpc("link_parent", { p_email: el("parent-email").value.trim(), p_student_id: el("parent-student").value, p_relation: el("parent-relation").value.trim() || null });
    if (error) { toast(friendlyError(error)); return; }
    toast("تم ربط ولي الأمر بالطالب"); await refresh();
  });

  /* ---------- حضوري (السكرتارية) ---------- */
  function renderMyShift() {
    const mine = S.shifts.filter(x => x.profile_id === ctx.user.id);
    const host = el("my-shifts");
    if (host) host.innerHTML = mine.length ? table(["اليوم", "الحضور", "الانصراف", "المدة"], mine.slice(0, 14).map(x => [
      formatDate(x.work_date),
      x.check_in ? new Date(x.check_in).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "—",
      x.check_out ? new Date(x.check_out).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "—",
      x.check_in && x.check_out ? `${Math.round((new Date(x.check_out) - new Date(x.check_in)) / 60000)} دقيقة` : "—"
    ])) : '<div class="empty-state">مفيش تسجيل لسه. دوس «تسجيل الحضور» أول ما توصل.</div>';

    const t = S.targets.find(x => x.profile_id === ctx.user.id && x.month === currentMonth()) || {};
    const st = S.stats.find(x => x.profile_id === ctx.user.id) || { students_added: 0, payments_total: 0, sessions_marked: 0 };
    const bonusHost = el("my-bonus");
    if (bonusHost) bonusHost.innerHTML = table(["البند", "الفعلي", "التارجت"], [
      ["طلاب سجلتهم", st.students_added, t.target_students || 0],
      ["تحصيل", money(st.payments_total), money(t.target_payments || 0)],
      ["حصص سجلت حضورها", st.sessions_marked, t.target_sessions || 0],
      ["البونص المحدد", money(t.bonus_amount || 0), "—"]
    ]);
  }
  el("clock-btn")?.addEventListener("click", async () => {
    const mine = S.shifts.find(x => x.profile_id === ctx.user.id && String(x.work_date).slice(0, 10) === today());
    if (mine && mine.check_in && !mine.check_out) {
      const { error } = await sb.from("staff_shifts").update({ check_out: new Date().toISOString() }).eq("id", mine.id);
      if (error) { say("clock-msg", friendlyError(error), true); return; }
      say("clock-msg", "تم تسجيل الانصراف. شكراً لتعبك النهاردة.", false);
    } else if (mine && mine.check_out) {
      say("clock-msg", "حضورك وانصرافك مسجلين النهاردة بالفعل.", false);
    } else {
      const { error } = await sb.from("staff_shifts").insert({ profile_id: ctx.user.id, work_date: today(), check_in: new Date().toISOString() });
      if (error) { say("clock-msg", friendlyError(error), true); return; }
      say("clock-msg", "تم تسجيل الحضور. يوم سعيد.", false);
    }
    await refresh();
  });

  /* ---------- بطاقة QR ---------- */
  function openQR(studentId) {
    const st = S.people.find(x => x.id === studentId) || {};
    S.qrStudent = st;
    el("qr-title").textContent = st.name || "بطاقة الطالب";
    el("qr-code").textContent = st.qr_code || "";
    const holder = el("qr-holder");
    holder.innerHTML = "";
    if (window.qrcode && st.qr_code) {
      const qr = qrcode(0, "M"); qr.addData(st.qr_code); qr.make();
      holder.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4 });
    } else holder.textContent = st.qr_code || "—";
    el("qr-modal").classList.add("open");
  }
  el("qr-print")?.addEventListener("click", () => {
    const st = S.qrStudent || {};
    const svg = el("qr-holder").innerHTML;
    const w = window.open("", "_blank");
    if (!w) { toast("المتصفح منع فتح نافذة الطباعة."); return; }
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(st.name || "بطاقة")}</title><style>body{font-family:Cairo,sans-serif;text-align:center;padding:40px}svg{width:240px;height:240px}h1{font-size:22px}small{color:#666}</style></head><body><h1>${esc(st.name || "")}</h1><div>${svg}</div><p><small>${esc(st.qr_code || "")}</small></p><p><small>منصة د محمود بلاسي</small></p></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
  });

  /* ---------- أحداث الجداول ---------- */
  function bindTableEvents() {
    document.addEventListener("click", async ev => {
      const t = ev.target.closest("button"); if (!t) return;
      if (t.dataset.qr) return openQR(t.dataset.qr);
      if (t.dataset.editStudent) {
        const st = S.people.find(x => x.id === t.dataset.editStudent) || {};
        S.editingStudent = st.id;
        el("edit-name").value = st.name || ""; el("edit-phone").value = st.phone || "";
        el("student-modal").classList.add("open");
        return;
      }
      if (t.dataset.linkParent) {
        const tabBtn = $('#' + p + '-tabs .tab[data-tab="parents"]');
        if (tabBtn) tabBtn.click();
        const sel = el("parent-student"); if (sel) sel.value = t.dataset.linkParent;
        const mail = el("parent-email"); if (mail) mail.focus();
        return;
      }
      if (t.dataset.drop) {
        const { error } = await sb.from("enrollments").delete().eq("id", t.dataset.drop);
        toast(error ? friendlyError(error) : "تمت إزالة الطالب من المجموعة");
        return refresh();
      }
      if (t.dataset.editGroup) {
        const g = S.groups.find(x => x.id === t.dataset.editGroup) || {};
        S.editingGroup = g.id;
        el("group-name").value = g.name || ""; el("group-stage").value = g.grade || "";
        el("group-price").value = g.price ?? ""; el("group-schedule").value = stripScheduleMarker(g.schedule);
        const apEl = el("group-ampm"); if (apEl) apEl.value = scheduleMarker(g.schedule) || "م";
        const capEl = el("group-capacity"); if (capEl) capEl.value = g.capacity ?? "";
        el("group-save").textContent = "حفظ التعديل"; el("group-cancel").hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (t.dataset.delGroup) {
        if (!confirm("حذف المجموعة وكل حصصها ودرجاتها؟")) return;
        const { error } = await sb.from("groups").delete().eq("id", t.dataset.delGroup);
        toast(error ? friendlyError(error) : "تم حذف المجموعة");
        return refresh();
      }
      if (t.dataset.editGrade) {
        const g = S.grades.find(x => x.id === t.dataset.editGrade) || {};
        S.editingGrade = g.id;
        el("grade-group").value = g.group_id; fillStudentsFor(g.group_id, "grade-student");
        el("grade-student").value = g.student_id; el("grade-title").value = g.title; el("grade-score").value = g.score; el("grade-total").value = g.total;
        el("grade-save").textContent = "حفظ التعديل"; el("grade-cancel").hidden = false;
        return;
      }
      if (t.dataset.delGrade) {
        const { error } = await sb.from("grades").delete().eq("id", t.dataset.delGrade);
        toast(error ? friendlyError(error) : "تم حذف الدرجة");
        return refresh();
      }
      if (t.dataset.togglePay) {
        const pay = S.payments.find(x => x.id === t.dataset.togglePay) || {};
        const next = pay.status === "paid" ? "unpaid" : "paid";
        const { error } = await sb.from("payments").update({ status: next, paid_at: next === "paid" ? today() : null }).eq("id", pay.id);
        toast(error ? friendlyError(error) : "تم تحديث حالة الدفعة");
        return refresh();
      }
      if (t.dataset.delPay) {
        const { error } = await sb.from("payments").delete().eq("id", t.dataset.delPay);
        toast(error ? friendlyError(error) : "تم حذف الدفعة");
        return refresh();
      }
      if (t.dataset.unlink) {
        const { error } = await sb.from("parent_students").delete().eq("id", t.dataset.unlink);
        toast(error ? friendlyError(error) : "تم فك الربط");
        return refresh();
      }
      if (t.dataset.creds) {
        const person = S.people.find(x => x.id === t.dataset.creds) || {};
        if (!person.email) { toast("الحساب ده مفيش له بريد دخول."); return; }
        const pass = readablePass();
        const { error } = await sb.rpc("reset_user_password", { p_email: person.email, p_password: pass });
        if (error) { toast(friendlyError(error)); return; }
        openCreds(person, pass);
        return;
      }
      if (t.dataset.passUser) {
        const person = S.people.find(x => x.id === t.dataset.passUser) || {};
        const np = prompt("كلمة مرور جديدة لـ " + (person.name || person.email) + " (6 حروف على الأقل)");
        if (!np) return;
        const { error } = await sb.rpc("reset_user_password", { p_email: person.email, p_password: np });
        toast(error ? friendlyError(error) : "تم تغيير كلمة المرور");
        return;
      }
      if (t.dataset.delUser) {
        if (!confirm("حذف الحساب نهائي؟")) return;
        const { error } = await sb.rpc("remove_user", { p_email: (S.people.find(x => x.id === t.dataset.delUser) || {}).email });
        toast(error ? friendlyError(error) : "تم حذف الحساب");
        return refresh();
      }
    });
    document.addEventListener("change", async ev => {
      const inp = ev.target.closest("input.inline-edit");
      if (inp) {
        const raw = inp.value;
        const value = inp.type === "number" ? (raw === "" ? null : Number(raw)) : (raw.trim() === "" ? null : raw.trim());
        const value2 = inp.dataset.tbl === "site_content" && inp.dataset.id === "contact.whatsapp" && value
          ? (waPhone(value) || value) : value;
        const payload = inp.dataset.tbl === "site_content"
          ? { key: inp.dataset.id, value: value2 }
          : { [inp.dataset.field]: value };
        const q = inp.dataset.tbl === "site_content"
          ? sb.from("site_content").upsert(payload, { onConflict: "key" })
          : sb.from(inp.dataset.tbl).update(payload).eq(inp.dataset.pk || "id", inp.dataset.id);
        const { error } = await q;
        toast(error ? friendlyError(error) : "تم الحفظ");
        if (error) return;
        return refresh();
      }
      const enr = ev.target.closest("select[data-enr]");
      if (enr) {
        const { error } = await sb.from("enrollments").update({ group_id: enr.value }).eq("id", enr.dataset.enr);
        toast(error ? friendlyError(error) : "تم نقل الطالب للمجموعة الجديدة");
        return refresh();
      }
      const pay = ev.target.closest("select[data-pay]");
      if (pay) {
        const status = pay.value;
        const { error } = await sb.from("payments").update({ status, paid_at: status === "paid" ? today() : null }).eq("id", pay.dataset.pay);
        toast(error ? friendlyError(error) : "تم تحديث حالة الدفعة");
        return refresh();
      }
      const sh = ev.target.closest("input[data-shift]");
      if (sh) {
        const id = sh.dataset.shift, field = sh.dataset.field, day = sh.dataset.day;
        const value = sh.value ? new Date(day + "T" + sh.value).toISOString() : null;
        const { error } = await sb.from("staff_shifts").update({ [field]: value }).eq("id", id);
        toast(error ? friendlyError(error) : "تم تصحيح وقت السكرتير");
        return refresh();
      }
      const sel = ev.target.closest("select[data-role-for]"); if (!sel) return;
      const person = S.people.find(x => x.id === sel.dataset.roleFor) || {};
      const { error } = await sb.rpc("set_user_role", { p_email: person.email, p_role: sel.value });
      toast(error ? friendlyError(error) : "تم تغيير الدور");
      await refresh();
    });
  }

  /* ---------- امتحانات المجموعات ---------- */
  S.exams = []; S.scores = []; S.scoreExam = null;

  async function loadExams() {
    const [ex, sc] = await Promise.all([
      sb.from("exams").select("id,group_id,title,total,exam_date,published,created_at").order("exam_date", { ascending: false }),
      sb.from("exam_scores").select("exam_id,student_id,score")
    ]);
    if (ex.error) toast(friendlyError(ex.error));
    S.exams = ex.data || []; S.scores = sc.data || [];
  }

  const pillOf = (on, yes, no) => on ? '<span class="pill ok">' + esc(yes) + '</span>' : '<span class="pill">' + esc(no) + '</span>';

  function renderExams() {
    const host = el("exams"); if (!host) return;
    if (!S.groups.length) {
      host.innerHTML = '<div class="empty-state">مفيش مجموعات لسه. اعمل مجموعة من تاب المجموعات، وبعدها اعمل لها امتحان.</div>';
      renderScoreEntry(); return;
    }
    if (!S.exams.length) {
      host.innerHTML = '<div class="empty-state">مفيش امتحانات لسه. اختار المجموعة واكتب العنوان والدرجة الكلية والتاريخ فوق.</div>';
      renderScoreEntry(); return;
    }
    host.innerHTML = table(["الامتحان", "المجموعة", "التاريخ", "من", "الحالة", ""], S.exams.map(x => [
      esc(x.title),
      esc(groupName(x.group_id)),
      esc(formatDate(x.exam_date)),
      esc(x.total),
      pillOf(x.published, "منشور", "مسودة"),
      '<button class="btn btn-ghost btn-sm" data-exam-scores="' + x.id + '">الدرجات</button>' +
      '<button class="btn btn-ghost btn-sm" data-exam-toggle="' + x.id + '">' + (x.published ? "إلغاء النشر" : "نشر") + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-exam-del="' + x.id + '">حذف</button>'
    ]));
    renderScoreEntry();
  }

  function renderScoreEntry() {
    const host = el("score-entry"); if (!host) return;
    const ex = S.exams.find(x => x.id === S.scoreExam);
    if (!ex) { host.innerHTML = ""; return; }
    const head = '<div class="panel-heading"><div><span class="eyebrow">درجات الامتحان</span><h2>' + esc(ex.title) + '</h2></div>' +
      '<button class="btn btn-ghost btn-sm" type="button" id="t-score-close">إغلاق</button></div>' +
      '<p class="muted">' + esc(groupName(ex.group_id)) + ' · ' + esc(formatDate(ex.exam_date)) + ' · الدرجة من ' + esc(ex.total) + '. سيب خانة الطالب فاضية لو ما امتحنش.</p>';
    const rows = S.enrollments.filter(e => e.group_id === ex.group_id);
    if (!rows.length) {
      host.innerHTML = head + '<div class="empty-state">المجموعة دي مفيش فيها طلاب لسه. ضيف الطلاب من تاب الطلاب الأول.</div>';
      el("score-close")?.addEventListener("click", () => { S.scoreExam = null; renderScoreEntry(); });
      return;
    }
    host.innerHTML = head + '<form id="t-score-form">' + table(["الطالب", "الدرجة من " + esc(ex.total)], rows.map(e => {
      const st = studentOf(e.student_id);
      const sc = S.scores.find(s => s.exam_id === ex.id && s.student_id === e.student_id);
      return [esc(st.name || "—"),
        '<input class="score-input" type="number" min="0" max="' + esc(ex.total) + '" step="0.5" inputmode="decimal" data-score-for="' + e.student_id + '" value="' + (sc ? esc(sc.score) : "") + '">'];
    })) + '<button class="btn btn-gold btn-full" type="submit">حفظ الدرجات</button></form>';
    el("score-close")?.addEventListener("click", () => { S.scoreExam = null; renderScoreEntry(); });
    el("score-form")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const inputs = $$("#t-score-form input[data-score-for]");
      const ups = [], dels = []; let bad = null;
      for (const inp of inputs) {
        const sid = inp.dataset.scoreFor, raw = inp.value.trim();
        const had = S.scores.some(s => s.exam_id === ex.id && s.student_id === sid);
        if (raw === "") { if (had) dels.push(sid); continue; }
        const v = Number(raw);
        if (isNaN(v) || v < 0 || v > Number(ex.total)) { bad = inp; break; }
        ups.push({ exam_id: ex.id, student_id: sid, score: v, updated_by: ctx.user.id });
      }
      if (bad) { bad.focus(); toast("الدرجة لازم تكون بين 0 و" + Number(ex.total)); return; }
      if (ups.length) {
        const { error } = await sb.from("exam_scores").upsert(ups, { onConflict: "exam_id,student_id" });
        if (error) { toast(friendlyError(error)); return; }
      }
      if (dels.length) {
        const { error } = await sb.from("exam_scores").delete().eq("exam_id", ex.id).in("student_id", dels);
        if (error) { toast(friendlyError(error)); return; }
      }
      toast("تم حفظ الدرجات");
      await loadExams(); renderExams();
    });
  }

  el("exam-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const gid = el("exam-group").value;
    const title = el("exam-title").value.trim();
    const total = Number(el("exam-total").value);
    const date = el("exam-date").value;
    if (!gid) { toast("اختار المجموعة الأول"); return; }
    if (!title) { toast("اكتب عنوان الامتحان"); return; }
    if (!total || total <= 0) { toast("اكتب الدرجة الكلية"); return; }
    if (!date) { toast("اختار تاريخ الامتحان"); return; }
    const { error } = await sb.from("exams").insert({
      group_id: gid, title, total, exam_date: date,
      published: !!el("exam-published").checked, created_by: ctx.user.id
    });
    if (error) { toast(friendlyError(error)); return; }
    el("exam-title").value = ""; el("exam-total").value = ""; el("exam-published").checked = false;
    toast("تم إضافة الامتحان");
    await loadExams(); renderExams();
  });

  el("exams")?.addEventListener("click", async ev => {
    const btn = ev.target.closest("button"); if (!btn) return;
    if (btn.dataset.examScores) {
      S.scoreExam = btn.dataset.examScores;
      renderScoreEntry();
      el("score-entry")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (btn.dataset.examToggle) {
      const ex = S.exams.find(x => x.id === btn.dataset.examToggle); if (!ex) return;
      const { error } = await sb.from("exams").update({ published: !ex.published }).eq("id", ex.id);
      if (error) { toast(friendlyError(error)); return; }
      toast(ex.published ? "الامتحان بقى مسودة" : "الامتحان اتنشر للطلاب");
      await loadExams(); renderExams();
      return;
    }
    if (btn.dataset.examDel) {
      if (!confirm("حذف الامتحان ودرجاته؟")) return;
      const { error } = await sb.from("exams").delete().eq("id", btn.dataset.examDel);
      if (error) { toast(friendlyError(error)); return; }
      if (S.scoreExam === btn.dataset.examDel) S.scoreExam = null;
      toast("تم حذف الامتحان");
      await loadExams(); renderExams();
    }
  });

  /* ---------- إعلانات الطلاب ---------- */
  S.announcements = [];
  const KIND_AR = { news: "خبر", exam: "امتحان", session: "حصة", material: "ملف", competition: "مسابقة" };

  async function loadAnnouncements() {
    const { data, error } = await sb.from("announcements").select("id,title,body,kind,published,pinned,created_at").order("pinned", { ascending: false }).order("created_at", { ascending: false });
    if (error) toast(friendlyError(error));
    S.announcements = data || [];
  }

  function renderAnnouncements() {
    const host = el("announcements"); if (!host) return;
    if (!S.announcements.length) {
      host.innerHTML = '<div class="empty-state">مفيش إعلانات لسه. اكتب أول إعلان فوق واختار نوعه، وسيبه مسودة لحد ما تنشره.</div>';
      return;
    }
    host.innerHTML = table(["الإعلان", "النوع", "التاريخ", "الحالة", ""], S.announcements.map(a => {
      const body = (a.body || "").trim();
      const short = body.length > 140 ? body.slice(0, 140) + "…" : body;
      return [
        '<b>' + esc(a.title) + '</b>' + (short ? '<div class="muted">' + esc(short) + '</div>' : ''),
        '<span class="pill">' + esc(KIND_AR[a.kind] || a.kind) + '</span>',
        esc(formatDate(a.created_at)),
        pillOf(a.published, "منشور", "مسودة") + (a.pinned ? ' <span class="pill ok">مثبت</span>' : ''),
        '<button class="btn btn-ghost btn-sm" data-ann-toggle="' + a.id + '">' + (a.published ? "إلغاء النشر" : "نشر") + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-ann-pin="' + a.id + '">' + (a.pinned ? "إلغاء التثبيت" : "تثبيت") + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-ann-del="' + a.id + '">حذف</button>'
      ];
    }));
  }

  el("ann-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const title = el("ann-title").value.trim();
    const body = el("ann-body").value.trim();
    if (!title) { toast("اكتب عنوان الإعلان"); el("ann-title").focus(); return; }
    const { error } = await sb.from("announcements").insert({
      title, body: body || null, kind: el("ann-kind").value,
      pinned: !!el("ann-pinned").checked, published: !!el("ann-published").checked, created_by: ctx.user.id
    });
    if (error) { toast(friendlyError(error)); return; }
    el("ann-title").value = ""; el("ann-body").value = "";
    el("ann-pinned").checked = false; el("ann-published").checked = false;
    toast("تم إضافة الإعلان");
    await loadAnnouncements(); renderAnnouncements();
  });

  el("announcements")?.addEventListener("click", async ev => {
    const btn = ev.target.closest("button"); if (!btn) return;
    const id = btn.dataset.annToggle || btn.dataset.annPin || btn.dataset.annDel;
    const item = S.announcements.find(x => x.id === id); if (!item) return;
    if (btn.dataset.annToggle) {
      const { error } = await sb.from("announcements").update({ published: !item.published }).eq("id", id);
      if (error) { toast(friendlyError(error)); return; }
      toast(item.published ? "الإعلان رجع مسودة" : "الإعلان اتنشر للطلاب");
    }
    if (btn.dataset.annPin) {
      const { error } = await sb.from("announcements").update({ pinned: !item.pinned }).eq("id", id);
      if (error) { toast(friendlyError(error)); return; }
      toast(item.pinned ? "اتشال التثبيت" : "الإعلان اتثبت فوق");
    }
    if (btn.dataset.annDel) {
      if (!confirm("حذف الإعلان؟")) return;
      const { error } = await sb.from("announcements").delete().eq("id", id);
      if (error) { toast(friendlyError(error)); return; }
      toast("تم حذف الإعلان");
    }
    await loadAnnouncements(); renderAnnouncements();
  });

  /* ---------- صندوق أسئلة الطلاب ---------- */
  S.questions = [];
  const QST_AR = { new: "جديد", answering: "قيد الرد", answered: "تمت الإجابة" };

  async function loadQuestions() {
    const { data, error } = await sb.from("questions").select("id,student_id,group_id,body,image_url,answer,status,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) toast(friendlyError(error));
    S.questions = data || [];
  }

  function bindAnswerForms() {
    $$("#t-questions form[data-answer-for]").forEach(f => {
      f.addEventListener("submit", async ev => {
        ev.preventDefault();
        const ta = f.querySelector("textarea");
        const answer = (ta.value || "").trim();
        if (!answer) { toast("اكتب الرد الأول"); ta.focus(); return; }
        const { error } = await sb.from("questions").update({
          answer, status: "answered", answered_by: ctx.user.id, answered_at: new Date().toISOString()
        }).eq("id", f.dataset.answerFor);
        if (error) { toast(friendlyError(error)); return; }
        toast("تم حفظ الرد");
        await loadQuestions(); renderQuestions();
      });
    });
    $$("#t-questions [data-q-reopen]").forEach(b => b.addEventListener("click", async ev => {
      ev.preventDefault();
      const { error } = await sb.from("questions").update({ status: "answering" }).eq("id", b.dataset.qReopen);
      if (error) { toast(friendlyError(error)); return; }
      toast("السؤال رجع لقايمة اللي مستنية رد");
      await loadQuestions(); renderQuestions();
    }));
    $$("#t-questions [data-q-img]").forEach(b => b.addEventListener("click", async ev => {
      ev.preventDefault();
      const p = b.dataset.qImg;
      let url = p;
      if (!/^https?:/i.test(p)) {
        const { data, error } = await sb.storage.from("materials").createSignedUrl(p, 3600);
        if (error || !data) { toast("مش قادر يفتح صورة السؤال"); return; }
        url = data.signedUrl;
      }
      window.open(url, "_blank", "noopener");
    }));
  }

  function renderQuestions() {
    const host = el("questions"); if (!host) return;
    if (!S.questions.length) {
      host.innerHTML = '<div class="empty-state">مفيش أسئلة من الطلاب لسه. أي سؤال يبعته طالب من لوحته هيوصل هنا.</div>';
      return;
    }
    const waiting = S.questions.filter(q => q.status !== "answered").length;
    host.innerHTML = '<p class="muted">' + (waiting ? waiting + " سؤال مستني رد" : "كل الأسئلة اتجاوبت عليها") + '</p>' +
      S.questions.map(q => {
        const st = studentOf(q.student_id);
        const body = (q.body || "").trim();
        const snippet = body.length > 70 ? body.slice(0, 70) + "…" : body;
        return '<div class="quiet-item"><button type="button" class="quiet-row" data-expand aria-expanded="false">' +
          '<span class="quiet-main"><b>' + esc(st.name || "طالب") + '</b><small>' + esc(snippet) + ' · ' + esc(formatDate(q.created_at)) + '</small></span>' +
          '<span class="quiet-val"><span class="' + (q.status === "answered" ? "pill ok" : "pill") + '">' + esc(QST_AR[q.status] || q.status) + '</span></span>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>' +
          '<div class="quiet-detail">' +
          (q.group_id ? '<p class="muted">' + esc(groupName(q.group_id)) + '</p>' : '') +
          '<p>' + esc(q.body) + '</p>' +
          (q.image_url ? '<p><button class="btn btn-ghost btn-sm" type="button" data-q-img="' + esc(q.image_url) + '">صورة السؤال ↗</button></p>' : '') +
          '<form data-answer-for="' + q.id + '"><textarea rows="3" placeholder="اكتب الرد هنا">' + esc(q.answer || "") + '</textarea>' +
          '<div class="inline-form" style="margin:10px 0 0"><button class="btn btn-gold btn-sm" type="submit">' + (q.answer ? "تعديل الرد" : "حفظ الرد") + '</button>' +
          (q.status === "answered" ? '<button class="btn btn-ghost btn-sm" type="button" data-q-reopen="' + q.id + '">إرجاع لغير مجاب</button>' : '') +
          '</div></form></div></div>';
      }).join("");
    initQuiet();
    bindAnswerForms();
  }

  /* ---------- تحديث الشاشة ---------- */
  function showLoadError(err) {
    const msg = friendlyError(err);
    ["students", "groups", "grades", "payments", "roster", "accounts", "staff-stats", "shifts", "parents", "settings", "log"].forEach(id => {
      const h = el(id);
      if (h) h.innerHTML = `<div class="empty-state" style="color:#a33">تعذر تحميل البيانات: ${esc(msg)}</div>`;
    });
    toast(msg);
  }

  async function refresh() {
    const ok = await loadAll(); if (!ok) return;
    fillGroupSelects(); renderStudents(el("student-search") ? el("student-search").value : "");
    renderGroups(); renderGrades(); renderPayments(); renderPayAnalytics(); renderNextSessions();
    if (p === "t") {
      renderAccounts(); renderStaffStats(); renderShifts(); renderSettings(); renderLog(); renderSite(); renderSiteQuick(); renderParents(); renderExams(); renderAnnouncements(); renderQuestions();
      const m = el("target-month"); if (m && !m.value) m.value = currentMonth();
    } else { renderParents(); renderMyShift(); }
    const tm = el("today-date"); if (tm) tm.textContent = new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
  }

  async function loadStaffExtra() {
    if (p === "t") {
      const [sh, st, tg] = await Promise.all([
        sb.from("staff_shifts").select("*").order("work_date", { ascending: false }).limit(200),
        sb.rpc("staff_month_stats", { p_month: currentMonth() }),
        sb.from("staff_targets").select("*")
      ]);
      S.shifts = sh.data || []; S.stats = Array.isArray(st.data) ? st.data : []; S.targets = tg.data || [];
      const [setRes, auRes] = await Promise.all([
        sb.from("settings").select("key,value").order("key"),
        sb.from("audit_log").select("table_name,action,changed_by_email,changed_at,row_id").order("changed_at", { ascending: false }).limit(80)
      ]);
      S.settings = setRes.data || []; S.audit = auRes.data || [];
      const siteRes = await sb.from("site_content").select("key,value,kind,label").order("key");
      S.site = siteRes.data || [];
    } else {
      const [sh, st, tg] = await Promise.all([
        sb.from("staff_shifts").select("*").eq("profile_id", ctx.user.id).order("work_date", { ascending: false }).limit(60),
        sb.rpc("staff_month_stats", { p_month: currentMonth() }),
        sb.from("staff_targets").select("*").eq("profile_id", ctx.user.id)
      ]);
      S.shifts = sh.data || []; S.stats = Array.isArray(st.data) ? st.data : []; S.targets = tg.data || [];
    }
  }

  bindTableEvents();
  await refresh();
  await loadStaffExtra();
  renderPayAnalytics();
  if (p === "t") { renderStaffStats(); renderShifts(); renderSettings(); renderLog(); renderSite(); renderSiteQuick(); } else { renderMyShift(); }
  if (p === "t") { const ed = el("exam-date"); if (ed && !ed.value) ed.value = today(); await loadExams(); renderExams(); await loadAnnouncements(); renderAnnouncements(); await loadQuestions(); renderQuestions(); }
  const d = el("sess-date"); if (d && !d.value) d.value = today();
}

/* ---------- الشل: كل الواجهات في صفحة واحدة بتابات ---------- */
async function initShell() {
  if (needConfig()) return;
  const ctx = await getProfile();
  if (!ctx) { location.href = "login.html"; return; }
  commonDash(ctx);
  const tabs = ROLE_TABS[ctx.profile.role] || [];
  const loading = $("#shell-loading");
  if (!tabs.length) {
    if (loading) loading.textContent = `دور حسابك «${ctx.profile.role || "غير محدد"}» مش متسجل في المنصة. كلّم د محمود.`;
    return;
  }
  if (loading) loading.remove();
  const bar = $("#shell-tabs"), host = $("#shell-panels");
  watchThemeForFrames();
  bar.innerHTML = tabs.map((t, i) => `<button class="tab${i === 0 ? " active" : ""}" data-shell-tab="${t.role}">${esc(t.label)}</button>`).join("");
  const note = $("#shell-note");
  if (tabs.length > 1 && note) { note.hidden = false; note.textContent = "عندك أكتر من دور: بتنقل بين الواجهات من التابات فوق."; }

  const frames = {};
  function sizeFrame(frame) {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      const h = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
      if (h > 200) frame.style.height = (h + 8) + "px";
    } catch (e) { /* بنسيب الارتفاع الافتراضي */ }
  }
  function show(role) {
    const t = tabs.find(x => x.role === role) || tabs[0];
    if (!frames[t.role]) {
      const frame = document.createElement("iframe");
      frame.className = "shell-frame";
      frame.title = t.label;
      frame.src = withTheme(t.page);
      const wrap = document.createElement("div");
      wrap.className = "shell-panel";
      wrap.dataset.shellPanel = t.role;
      wrap.appendChild(frame);
      host.appendChild(wrap);
      frames[t.role] = { wrap, frame };
      frame.addEventListener("load", () => sizeFrame(frame));
    }
    Object.keys(frames).forEach(r => frames[r].wrap.classList.toggle("active", r === t.role));
    $$("#shell-tabs .tab").forEach(b => b.classList.toggle("active", b.dataset.shellTab === t.role));
    history.replaceState(null, "", SHELL + "?tab=" + encodeURIComponent(t.role));
    if (frames[t.role]) setTimeout(() => sizeFrame(frames[t.role].frame), 600);
  }
  bar.addEventListener("click", e => {
    const btn = e.target.closest("[data-shell-tab]");
    if (!btn) return;
    show(btn.dataset.shellTab);
  });
  if (ctx.profile.role === "teacher") {
    const all = [
      { role: "teacher", label: "مدرس", page: "teacher.html" },
      { role: "student", label: "طالب", page: "student.html" },
      { role: "secretary", label: "سكرتارية", page: "secretary.html" },
      { role: "parent", label: "ولي أمر", page: "parent.html" }
    ];
    const pv = document.createElement("div");
    pv.className = "tabs preview-tabs";
    pv.innerHTML = '<span class="preview-label">معاينة الواجهات:</span>' + all.map(t => `<button class="tab" data-preview="${t.role}">${esc(t.label)}</button>`).join("");
    bar.parentNode.insertBefore(pv, bar.nextSibling);
    pv.addEventListener("click", e => {
      const b = e.target.closest("[data-preview]");
      if (b) openPreview(b.dataset.preview, all);
    });
    function openPreview(role, all) {
      const t = all.find(x => x.role === role);
      const key = "pv:" + role;
      if (!frames[key]) {
        const frame = document.createElement("iframe");
        frame.className = "shell-frame";
        frame.title = "معاينة " + t.label;
        frame.src = withTheme(role === "teacher" ? "teacher.html" : `${t.page}?preview=${role}`);
        const wrap = document.createElement("div");
        wrap.className = "shell-panel";
        wrap.appendChild(frame);
        host.appendChild(wrap);
        frames[key] = { wrap, frame };
        frame.addEventListener("load", () => sizeFrame(frame));
      }
      Object.keys(frames).forEach(r => frames[r].wrap.classList.toggle("active", r === key));
      $$("#shell-tabs .tab").forEach(b => b.classList.remove("active"));
      $$(".preview-tabs .tab").forEach(b => b.classList.toggle("active", b.dataset.preview === role));
      const note = $("#shell-note");
      if (note) { note.hidden = false; note.textContent = role === "teacher" ? "" : `بتعاين واجهة ${t.label} — دي معاينة بصلاحيات حسابك، مش حساب ${t.label}.`; if (role === "teacher") note.hidden = true; }
      history.replaceState(null, "", `${SHELL}?preview=${encodeURIComponent(role)}`);
      setTimeout(() => sizeFrame(frames[key].frame), 700);
    }
  }

  const wanted = new URLSearchParams(location.search).get("tab");
  show(tabs.some(t => t.role === wanted) ? wanted : tabs[0].role);
}

/* ---------- لوحة ولي الأمر (عرض فقط) ---------- */
let parentChildren = [];
async function initParent() {
  const ctx = await requireRole("parent");
  if (!ctx) return;
  commonDash(ctx);

  const { data: links, error: linkError } = await sb.from("parent_students").select("student_id,relation").eq("parent_id", ctx.user.id);
  if (linkError) { toast(friendlyError(linkError)); return; }
  const ids = (links || []).map(x => x.student_id);
  if (!ids.length) { renderParentEmpty(); return; }

  const { data: kids, error: kidError } = await sb.from("profiles").select("id,name").in("id", ids);
  if (kidError) { toast(friendlyError(kidError)); return; }
  parentChildren = (links || []).map(l => {
    const kid = (kids || []).find(k => k.id === l.student_id) || {};
    return { id: l.student_id, name: kid.name || "طالب", relation: l.relation };
  });

  const picker = $("#parent-child");
  if (parentChildren.length > 1 && picker) {
    picker.innerHTML = parentChildren.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    picker.onchange = () => renderParentChild(picker.value);
    const box = $("#parent-child-picker"); if (box) box.hidden = false;
  }
  await renderParentChild(parentChildren[0].id);
}

function renderParentEmpty() {
  $("#child-name").textContent = "—";
  $("#child-group").textContent = "—";
  $("#child-attendance-rate").textContent = "—";
  $("#child-latest-grade").textContent = "—";
  ["#child-sessions", "#child-payments-summary"].forEach(id => { const el = $(id); if (el) el.innerHTML = '<div class="empty-state">لسه مفيش طالب مرتبط بحسابك. كلّم السكرتارية تربطك بابنك.</div>'; });
  ["#child-attendance", "#child-grades", "#child-payments"].forEach(id => { const el = $(id); if (el) el.innerHTML = '<div class="empty-state">مفيش بيانات للعرض لسه.</div>'; });
}

async function renderParentChild(childId) {
  const child = parentChildren.find(c => c.id === childId) || {};
  $("#child-name").textContent = child.name || "طالب";
  $("#child-relation").textContent = child.relation || "ابنك / ابنتك";

  const { data: enrolls } = await sb.from("enrollments").select("group_id,groups(id,name,schedule,price)").eq("student_id", childId);
  const groups = (enrolls || []).map(x => x.groups).filter(Boolean);
  const groupIds = groups.map(g => g.id);
  $("#child-group").textContent = groups[0]?.name || "غير محددة";
  $("#child-schedule").textContent = groups[0]?.schedule || "لسه مسجلش في مجموعة";

  let sessions = [], attendance = [], grades = [], payments = [];
  if (groupIds.length) {
    const [sRes, aRes, gRes, pRes] = await Promise.all([
      sb.from("sessions").select("id,date,topic").in("group_id", groupIds).gte("date", new Date().toISOString().slice(0, 10)).order("date"),
      sb.from("attendance").select("status,session_id,sessions(date,topic)").eq("student_id", childId),
      sb.from("grades").select("title,score,total,created_at").eq("student_id", childId).order("created_at", { ascending: false }),
      sb.from("payments").select("amount,paid_at").eq("student_id", childId).order("paid_at", { ascending: false })
    ]);
    sessions = (sRes.data || []).filter(isUpcoming); attendance = aRes.data || []; grades = gRes.data || []; payments = pRes.data || [];
  }

  await paintMetrics($("#child-metrics"), childId, groupIds);
  const present = attendance.filter(x => x.status === "present").length;
  const rate = $("#child-attendance-rate");
  if (rate) { rate.setAttribute("dir", "ltr"); rate.textContent = attendance.length ? `${Math.round(present / attendance.length * 100)}%` : "—"; }
  const latest = $("#child-latest-grade"); if (latest) latest.textContent = grades[0] ? `${grades[0].score}/${grades[0].total}` : "—";
  const latestLabel = $("#child-latest-grade-label"); if (latestLabel) latestLabel.textContent = grades[0]?.title || "مفيش درجات بعد";

  const sHost = $("#child-sessions");
  if (sHost) sHost.innerHTML = sessions.length ? sessions.map(s => `<div class="data-row"><div><b>${esc(s.topic || "حصة")}</b><small>${formatDate(s.date)}${s.start_time ? " · " + esc(fmtTime(s.start_time)) : ""}</small></div></div>`).join("") : '<div class="empty-state">مفيش حصص قادمة مسجلة.</div>';

  const aHost = $("#child-attendance");
  if (aHost) aHost.innerHTML = attendance.length ? table(["الحصة", "التاريخ", "الحالة"], attendance.map(a => [esc(a.sessions?.topic || "حصة"), formatDate(a.sessions?.date), attLabel(a.status)])) : '<div class="empty-state">مفيش حضور مسجل لسه.</div>';

  const gHost = $("#child-grades");
  if (gHost) gHost.innerHTML = grades.length ? table(["التقييم", "الدرجة", "التاريخ"], grades.map(g => [esc(g.title), `${g.score}/${g.total}`, formatDate(g.created_at)])) : '<div class="empty-state">مفيش درجات مسجلة لسه.</div>';

  const monthKey = new Date().toISOString().slice(0, 7);
  const monthlyFee = groups.reduce((a, g) => a + Number(g.price || 0), 0);
  const paidThisMonth = payments.filter(p => String(p.paid_at || "").slice(0, 7) === monthKey).reduce((a, p) => a + Number(p.amount || 0), 0);
  const due = Math.max(0, monthlyFee - paidThisMonth);
  const sumHost = $("#child-payments-summary");
  if (sumHost) sumHost.innerHTML = `
    <div class="data-row"><div><b>الاشتراك الشهري</b><small>حسب المجموعة</small></div><strong>${money(monthlyFee)}</strong></div>
    <div class="data-row"><div><b>المدفوع هذا الشهر</b><small>${new Date().toLocaleDateString("ar-EG", { month: "long", year: "numeric" })}</small></div><strong>${money(paidThisMonth)}</strong></div>
    <div class="data-row"><div><b>${due > 0 ? "المتبقي" : "الحساب منتظم"}</b><small>${due > 0 ? "مطلوب سداده" : "شكراً لكم"}</small></div><strong>${due > 0 ? money(due) : "—"}</strong></div>`;

  const pHost = $("#child-payments");
  if (pHost) pHost.innerHTML = payments.length ? table(["المبلغ", "التاريخ"], payments.map(p => [money(p.amount), formatDate(p.paid_at)])) : '<div class="empty-state">مفيش مدفوعات مسجلة لسه.</div>';
}

async function studentMetrics(studentId, groupIds) {
  const [att, gr, allGr] = await Promise.all([
    sb.from("attendance").select("status").eq("student_id", studentId),
    sb.from("grades").select("score,total").eq("student_id", studentId),
    groupIds && groupIds.length ? sb.from("grades").select("title").in("group_id", groupIds) : Promise.resolve({ data: [] })
  ]);
  const rows = att.data || [], mine = gr.data || [];
  const held = rows.length, present = rows.filter(r => r.status === "present" || r.status === "late").length;
  const absent = held - present;
  const scoreSum = mine.reduce((s, g) => s + Number(g.score || 0), 0);
  const totalSum = mine.reduce((s, g) => s + Number(g.total || 0), 0);
  const quizzesTotal = new Set((allGr.data || []).map(g => g.title)).size;
  return {
    held, present, absent,
    attendPct: held ? Math.round(present / held * 100) : 0,
    absentPct: held ? Math.round(absent / held * 100) : 0,
    grades: mine.length, scoreSum, totalSum,
    excelPct: totalSum ? Math.round(scoreSum / totalSum * 100) : 0,
    quizzesTotal,
    quizPct: quizzesTotal ? Math.round(mine.length / quizzesTotal * 100) : 0
  };
}
async function paintMetrics(host, studentId, groupIds) {
  try { renderMetrics(host, await studentMetrics(studentId, groupIds)); }
  catch (e) { if (host) host.innerHTML = `<div class="empty-state" style="color:#a33">تعذر حساب الأرقام: ${esc(friendlyError(e))}</div>`; }
}
function metricRow(label, value, note, pct) {
  const w = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return `<div class="metric-row"><div class="metric-head"><span>${esc(label)}</span><strong>${value}</strong></div><div class="bar"><i style="width:${w}%"></i></div><small>${esc(note || "")}</small></div>`;
}
function renderMetrics(host, d) {
  if (!host) return;
  if (!d.held && !d.grades) { host.innerHTML = '<div class="empty-state">مفيش بيانات كفاية لسه: أول ما تتحفظ درجات وحضور الأرقام هتظهر هنا.</div>'; return; }
  host.innerHTML =
    metricRow("نسبة الحضور", d.held ? pctHtml(d.attendPct) : "—", d.held ? `${d.present} من ${d.held} حصة` : "مفيش حصص مسجلة", d.attendPct) +
    metricRow("نسبة الغياب", d.held ? pctHtml(d.absentPct) : "—", d.held ? `${d.absent} حصة غياب` : "مفيش حصص مسجلة", d.absentPct) +
    metricRow("نسبة التفوق", d.grades ? pctHtml(d.excelPct) : "لسه مفيش درجات", d.grades ? `${d.scoreSum} من ${d.totalSum} في ${d.grades} تقييم` : "أول ما تتحفظ درجة هتظهر", d.excelPct) +
    metricRow("نسبة الكويزات", d.quizzesTotal ? pctHtml(d.quizPct) : "—", d.quizzesTotal ? `${d.grades} من ${d.quizzesTotal} كويز في مجموعته` : "مفيش كويزات مسجلة", d.quizPct);
}
function attLabel(status) {
  return ({ present: "حاضر", absent: "غائب", late: "متأخر" })[status] || "—";
}

/* ---------- جسر الوضع الليلي: الشل -> اللوحات ----------
   اللوحات بتتفتح في iframe، و data-theme مش بتتوارث للفريم. فبنمرّر السمة في
   لينك الفريم (?theme=dark)، وبنبعت postMessage لو السمة اتغيّرت والفريم مفتوح. */
const THEME_KEY = "blasy-theme";
function readThemeParam() {
  const t = new URLSearchParams(location.search).get("theme");
  return t === "dark" || t === "light" ? t : "";
}
function applyThemeAttr(theme) {
  const root = document.documentElement;
  if (theme === "dark" || theme === "light") root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
}
function pageTheme() {
  const t = document.documentElement.getAttribute("data-theme") || (document.body && document.body.getAttribute("data-theme"));
  return t === "dark" || t === "light" ? t : "";
}
function parentTheme() {
  try {
    const p = window.parent;
    if (!p || p === window) return "";
    const t = p.document.documentElement.getAttribute("data-theme") || (p.document.body && p.document.body.getAttribute("data-theme"));
    return t === "dark" || t === "light" ? t : "";
  } catch (e) { return ""; }
}
function withTheme(url) {
  const t = pageTheme();
  if (!t) return url;
  return url + (url.includes("?") ? "&" : "?") + "theme=" + encodeURIComponent(t);
}
function initThemeBridge() {
  if (window.parent !== window) {
    const t = parentTheme() || readThemeParam();
    if (t) applyThemeAttr(t);
    window.addEventListener("message", e => {
      if (e.origin !== location.origin || !e.data || e.data.type !== THEME_KEY) return;
      applyThemeAttr(e.data.theme);
    });
    return;
  }
  const t = readThemeParam();
  if (t) applyThemeAttr(t);
}
function broadcastTheme() {
  const t = pageTheme();
  $$(".shell-frame").forEach(f => {
    try { f.contentWindow.postMessage({ type: THEME_KEY, theme: t }, location.origin); } catch (e) { /* فريم لسه بيتحمّل */ }
  });
}
function watchThemeForFrames() {
  if (window.parent !== window) return;
  const fire = () => broadcastTheme();
  new MutationObserver(fire).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (document.body) new MutationObserver(fire).observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });
}
initThemeBridge();
/* وقف خلفية المعادلات لما التاب يخفى: نفس هوك الصفحة الرئيسية html.anim-paused */
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("anim-paused", document.hidden);
});

/* ---------- لوحة السكرتارية ---------- */
let staffGroups = [], staffStudents = [], staffEnrollments = [], staffSessions = [];
document.addEventListener("DOMContentLoaded", () => {
  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
  $(".menu-toggle")?.addEventListener("click", () => $("nav")?.classList.toggle("open"));
  if (window.self !== window.top) document.body.classList.add("embedded");
  const page = document.body.dataset.page;
  if (page === "home") { loadPublicGroups(); loadSiteContent(); }
  if (page === "register") initRegister();
  if (page === "login") initLogin();
  if (page === "student" && !window.STUDENT_DASH_V2) initStudent();
  if (page === "teacher") initStaff("t", "teacher");
  if (page === "secretary") initStaff("s", "secretary");
  if (page === "parent") initParent();
  if (page === "app") initShell();
});
