/* ============================================================
   إعدادات Supabase - Project Settings > API
   خد Project URL زي ما هو بالظبط من غير /rest/v1 في الآخر،
   لأن المكتبة بتضيف المسار بنفسها (لو حطيته بتلف وتفشل كل الطلبات).
   المفتاح اللي هنا هو anon / publishable فقط.
   ممنوع تحط service_role key في المتصفح.
   ============================================================ */
const SUPABASE_URL = "https://jszwtpgpzuiuxzjqgecg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_-CedOHBzRb-pzgXdiU0kVQ_2vGKSyUW";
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
const money = n => `${Number(n || 0).toLocaleString("en-US")} ج.م`;
/* الملفات متخزنة في باكت مقفول: بنجيب لينك مؤقت (ساعة) بدل لينك عام */
async function hydrateFileLinks(root) {
  const nodes = [...(root || document).querySelectorAll("[data-path]")];
  for (const el of nodes) {
    const url = await fileHref(el.dataset.path);
    if (el.tagName === "IMG") el.src = url; else el.setAttribute("href", url);
  }
}

async function fileHref(pathOrUrl) {
  const v = String(pathOrUrl || "");
  if (!v) return "#";
  if (/^https?:/i.test(v)) return v;
  try {
    const { data, error } = await sb.storage.from("materials").createSignedUrl(v, 3600);
    if (error || !data) return "#";
    return data.signedUrl;
  } catch (e) { return "#"; }
}
const SHELL = "app.html";
/* كل دور بيفتح لوحته على طول: شريط أدوار واحد + شريط أقسام واحد بس */
const DASHBOARD = { teacher: "teacher.html", secretary: "secretary.html", student: "student.html", parent: "parent.html" };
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
const AR_DATE = { year: "numeric", month: "long", day: "numeric" };
const AR_NUM = "ar-EG-u-nu-latn";
function formatDate(v) { if (!v) return "—"; return new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString(AR_NUM, AR_DATE); }
/* قوائم بالعربي بدل الخانات الأصلية اللي بتطلع mm/dd/yyyy */
function dayOptions(back, fwd, selected) {
  const out = [];
  const base = new Date(); base.setHours(12, 0, 0, 0);
  for (let i = -back; i <= fwd; i++) {
    const d = new Date(base); d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    out.push(`<option value="${iso}" ${iso === selected ? "selected" : ""}>${formatDay(iso)}</option>`);
  }
  return out.join("");
}
function monthOptions(selected) {
  const out = [];
  const base = new Date(); base.setDate(1); base.setHours(12, 0, 0, 0);
  for (let i = -3; i <= 9; i++) {
    const d = new Date(base); d.setMonth(base.getMonth() + i);
    const v = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const label = d.toLocaleDateString(AR_NUM, { month: "long", year: "numeric" });
    out.push(`<option value="${v}" ${v === selected ? "selected" : ""}>${label}</option>`);
  }
  return out.join("");
}
function timeOptions(selected) {
  const out = ['<option value="">بدون وقت</option>'];
  for (let h = 8; h <= 22; h++) {
    for (const m of ["00", "30"]) {
      const v = String(h).padStart(2, "0") + ":" + m;
      out.push(`<option value="${v}" ${v === selected ? "selected" : ""}>${fmtTime(v)}</option>`);
    }
  }
  return out.join("");
}

function formatDay(v) { if (!v) return "—"; return new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString(AR_NUM, { weekday: "long", day: "numeric", month: "long" }); }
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
  { k: "contact.location",    l: "مكان الحصص",                  s: "[data-site='location']",       m: "text" },
  { k: "trust.reviews",       l: "آراء الطلبة (رأي — الاسم، وافصل بـ ·)", s: "#trust-reviews",      m: "reviews" },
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
      else if (def.m === "reviews") {
        /* كل رأي: النص — الاسم. لو مفيش آراء محفوظة، القسم كله بيتخفي */
        const items = v.split("·").map(x => x.trim()).filter(Boolean);
        node.innerHTML = items.map(it => {
          const parts = it.split("—");
          const quote = (parts[0] || "").trim();
          const who = (parts[1] || "").trim();
          return '<figure class="review-card"><blockquote>' + esc(quote) + '</blockquote>' + (who ? '<figcaption>' + esc(who) + '</figcaption>' : '') + '</figure>';
        }).join("");
        const box = node.closest("[data-reviews-wrap]");
        if (box) box.hidden = !items.length;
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
async function loadStages() {
  const sel = $("#register-grade");
  if (!sel || !sb) return;
  const { data } = await sb.from("public_settings").select("value").eq("key", "stages").maybeSingle();
  const stages = String((data && data.value) || "").split("|").map(x => x.trim()).filter(Boolean);
  if (!stages.length) return;
  sel.innerHTML = '<option value="">اختار الصف</option>' + stages.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
}

async function loadPublicGroups() {
  if (!sb) return;
  /* group_public: مجموعة + عدد الطلبة، متاحة للزوار من غير تسجيل دخول */
  const { data, error } = await sb.from("group_public").select("id,name,grade,schedule,price,capacity,students,created_at").order("created_at", { ascending: false });
  const host = $("#public-groups"), select = $("#register-group");
  if (error) { if (host) host.innerHTML = '<p class="empty-state">تعذر تحميل المجموعات حالياً.</p>'; return; }
  const groups = data || [];
  if (host) {
    host.innerHTML = groups.length ? groups.map(g => {
      const used = Number(g.students) || 0;
      const cap = g.capacity != null ? Number(g.capacity) : null;
      const full = cap && used >= cap;
      const seats = cap ? `${used} من ${cap}` : `${used} طالب`;
      return `<article class="group-card${full ? " is-full" : ""}">
        <div class="group-card-top"><h3>${esc(g.name)}</h3><span class="pill ${full ? "" : "ok"}">${full ? "المجموعة اتملت" : "التسجيل متاح"}</span></div>
        <p>${esc(g.grade || "")}</p>
        <ul class="group-facts">
          <li><span>المواعيد</span><b>${esc(g.schedule || "تتحدد قريباً")}</b></li>
          <li><span>الاشتراك الشهري</span><b class="ltr-num">${money(g.price)}</b></li>
          <li><span>عدد الطلبة</span><b class="ltr-num">${esc(seats)}</b></li>
        </ul>
      </article>`;
    }).join("") : '<p class="empty-state">سيتم الإعلان عن المجموعات قريباً.</p>';
  }
  if (select) select.innerHTML = '<option value="">اختار المجموعة (اختياري)</option>' + groups.map(g => `<option value="${g.id}">${esc(g.name)} - ${esc(g.schedule || "")}</option>`).join("");
}

/* آخر الأخبار على الصفحة الرئيسية: بتظهر بس لو فيه إعلانات منشورة */
async function loadPublicNews() {
  const host = $("#public-news"), wrap = $("#news-section");
  if (!host || !sb) return;
  const { data } = await sb.from("announcements").select("title,body,kind,created_at").eq("published", true).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(4);
  const rows = data || [];
  if (!rows.length) { if (wrap) wrap.hidden = true; return; }
  const KN = { news: "خبر", exam: "امتحان", session: "حصة", material: "ملزمة", competition: "مسابقة" };
  host.innerHTML = rows.map(n => '<article class="news-card"><span class="pill">' + esc(KN[n.kind] || "خبر") + '</span><div><b>' + esc(n.title) + '</b>' + (n.body ? '<p>' + esc(n.body) + '</p>' : '') + '<small>' + esc(formatDate(n.created_at)) + '</small></div></article>').join("");
  if (wrap) wrap.hidden = false;
}

async function initRegister() {
  await Promise.all([loadPublicGroups(), loadStages()]);
  $("#register-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (needConfig()) return;
    const form = e.currentTarget;
    const f = new FormData(form), btn = $('button[type="submit"]', form);
    if (btn) btn.disabled = true;
    try {
      const groupId = f.get("group_id");
      const { data, error } = await sb.auth.signUp({
        email: f.get("email"), password: f.get("password"),
        options: { data: { name: f.get("name"), phone: f.get("phone"), grade: f.get("grade"), parent_phone: f.get("parent_phone") } }
      });
      if (error) throw error;
      /* لو رقم ولي الأمر اتكتب وفيه حساب بيه، بيرتبط بالطالب على طول */
      if (data.session && f.get("parent_phone")) { try { await sb.rpc("link_my_parent"); } catch (e) { /* مش مشكلة */ } }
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
      let identifier = String(f.get("email") || "").trim();
      if (!identifier) throw new Error("اكتب بريدك أو رقم موبايلك");
      if (identifier.indexOf("@") === -1) {
        /* رقم موبايل: بنجيب بريد الدخول بتاعه من السيرفر */
        const digits = identifier.replace(/[^0-9]/g, "");
        if (digits.length < 10) throw new Error("رقم الموبايل لازم يكون 11 رقم");
        const { data: mail, error: mailError } = await sb.rpc("login_email_for_phone", { p_identifier: digits });
        if (mailError) throw mailError;
        if (!mail) throw new Error("مفيش حساب طالب بالرقم ده. جرّب بريدك، أو كلّم السكرتارية.");
        identifier = mail;
      }
      const { error } = await sb.auth.signInWithPassword({ email: identifier, password: f.get("password") });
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

/* ---------- استعادة كلمة المرور ---------- */
function initReset() {
  const fromLink = /type=recovery|access_token|code=/.test(location.hash + location.search);
  const showNew = async () => {
    const { data } = await sb.auth.getSession();
    if (!data?.session) return false;
    const req = $("#reset-request-form"), nw = $("#reset-new-form");
    if (req) req.hidden = true;
    if (nw) nw.hidden = false;
    const t = $("#reset-title"), l = $("#reset-lead");
    if (t) t.textContent = "اختار كلمة مرور جديدة";
    if (l) l.textContent = "اكتب كلمة المرور الجديدة مرتين، وهترجع لحسابك على طول.";
    return true;
  };
  if (fromLink) setTimeout(showNew, 600);

  $("#reset-request-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (needConfig()) return;
    const f = new FormData(e.currentTarget);
    let identifier = String(f.get("identifier") || "").trim();
    if (!identifier) return;
    try {
      if (identifier.indexOf("@") === -1) {
        const digits = identifier.replace(/[^0-9]/g, "");
        const { data: mail } = await sb.rpc("login_email_for_phone", { p_identifier: digits });
        if (!mail) throw new Error("مفيش حساب طالب بالرقم ده. جرّب بريدك، أو كلّم د محمود.");
        identifier = mail;
      }
      const redirectTo = location.origin + location.pathname;
      const { error } = await sb.auth.resetPasswordForEmail(identifier, { redirectTo });
      if (error) throw error;
      message("#reset-message", "لو الحساب موجود، وصلك لينك على بريدك. افتحه من نفس الجهاز وغيّر كلمة المرور.", false);
    } catch (err) {
      message("#reset-message", friendlyError(err));
    }
  });

  $("#reset-new-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    if (needConfig()) return;
    const f = new FormData(e.currentTarget);
    const p1 = String(f.get("password") || ""), p2 = String(f.get("password2") || "");
    if (p1.length < 8) { message("#reset-new-message", "كلمة المرور لازم 8 حروف على الأقل."); return; }
    if (p1 !== p2) { message("#reset-new-message", "الكلمتين مش زي بعض."); return; }
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) { message("#reset-new-message", friendlyError(error)); return; }
    message("#reset-new-message", "تم تغيير كلمة المرور. بنحوّلك لحسابك…", false);
    await sb.auth.signOut();
    setTimeout(() => { location.href = "login.html"; }, 1200);
  });
}

/* ---------- مشترك ---------- */
function commonDash(ctx) {
  const name = ctx.profile.name || ctx.user.email;
  ["#welcome-name", "#student-name", "#teacher-name", "#staff-name"].forEach(sel => { const el = $(sel); if (el) el.textContent = name; });
  const today = $("#today-date");
  if (today) today.textContent = new Date().toLocaleDateString(AR_NUM, { weekday: "long", day: "numeric", month: "long" });
}
function table(headers, rows) {
  const plain = h => String(h ?? "").replace(/<[^>]*>/g, "").trim();
  return `<table><thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-label="${esc(plain(headers[i]))}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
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
  const me = ctx.profile || {};
  const todayStr = new Date().toISOString().slice(0, 10);

  /* الاسم والصورة */
  const welcome = $("#welcome-name");
  if (welcome) welcome.textContent = String(me.name || "").trim().split(" ")[0] || "يا بطل";
  const av = $("#student-avatar");
  if (av) {
    if (me.avatar_url) av.innerHTML = '<img src="' + esc(me.avatar_url) + '" alt="' + esc(me.name || "صورتك") + '">';
    else av.textContent = String(me.name || "؟").trim().charAt(0) || "؟";
  }

  const { data: enrolls } = await sb.from("enrollments").select("group_id,groups(id,name,grade,schedule)").eq("student_id", uid);
  const groupIds = (enrolls || []).map(x => x.group_id);
  const group = enrolls?.[0]?.groups || null;
  const groupName = $("#student-group");
  if (groupName) groupName.textContent = group?.name || "غير محددة";
  const homeGroup = $("#home-group"); if (homeGroup) homeGroup.textContent = group?.name || "—";

  let allSessions = [], materials = [], grades = [], attendance = [];
  if (groupIds.length) {
    const [s, m, g, a] = await Promise.all([
      sb.from("sessions").select("id,group_id,date,topic,start_time").in("group_id", groupIds).order("date"),
      sb.from("materials").select("id,title,file_url,kind,created_at").in("group_id", groupIds).eq("visible_to_students", true).order("created_at", { ascending: false }),
      sb.from("grades").select("*").eq("student_id", uid).order("created_at", { ascending: false }).limit(20),
      sb.from("attendance").select("status,session_id,sessions(date,topic)").eq("student_id", uid)
    ]);
    allSessions = s.data || []; materials = m.data || []; grades = g.data || []; attendance = a.data || [];
  }
  const sessions = allSessions.filter(isUpcoming);
  const doneSessions = allSessions.filter(x => String(x.date || "").slice(0, 10) < todayStr);

  /* الأرقام */
  const present = attendance.filter(x => x.status === "present" || x.status === "late").length;
  const rate = $("#attendance-rate");
  if (rate) { rate.setAttribute("dir", "ltr"); rate.textContent = attendance.length ? Math.round(present / attendance.length * 100) + "%" : "—"; }
  const latest = $("#latest-grade"); if (latest) latest.textContent = grades[0] ? grades[0].score + "/" + grades[0].total : "—";
  const latestLabel = $("#latest-grade-label"); if (latestLabel) latestLabel.textContent = grades[0]?.title || "لا توجد درجات بعد";
  const next = $("#next-session"); if (next) next.textContent = sessions[0] ? formatDate(sessions[0].date) : "لا توجد";
  const nextTopic = $("#next-topic"); if (nextTopic) nextTopic.textContent = sessions[0]?.topic || "تابع جدول مجموعتك";

  /* كارت الحصة الجاية */
  const nextHost = $("#student-next-card");
  if (nextHost) {
    if (sessions[0]) {
      const s0 = sessions[0];
      nextHost.innerHTML = '<article class="today-card next-card"><div class="next-when"><span class="pill pill--task">الحصة الجاية</span><span>' + esc(formatDate(s0.date)) + (s0.start_time ? " · " + esc(fmtTime(s0.start_time)) : "") + '</span></div>' +
        '<h3>' + esc(s0.topic || "حصة جديدة") + '</h3><p>' + esc(group?.name || "") + (group?.schedule ? ' · ' + esc(group.schedule) : "") + '</p></article>';
    } else { nextHost.innerHTML = ''; }
  }

  /* شريط التقدم: الحصص اللي عدت من إجمالي حصص المجموعة */
  const pNum = $("#progress-num"), pBar = $("#progress-bar"), pNote = $("#progress-note"), lastBox = $("#student-last-lesson");
  const total = allSessions.length, done = doneSessions.length;
  const pct = total ? Math.min(100, Math.round(done / total * 100)) : 0;
  if (pNum) pNum.textContent = total ? pct + "%" : "—";
  if (pBar) pBar.firstElementChild.style.width = pct + "%";
  if (pNote) pNote.textContent = total ? `خلصت ${done} حصة من ${total} في خطة مجموعتك` : "خطة حصص مجموعتك لسه مااتحطتش. أول ما الدكتور يضيف الحصص، شريط التقدم هيشتغل.";
  if (lastBox) {
    const last = doneSessions[doneSessions.length - 1];
    lastBox.innerHTML = last
      ? '<div class="data-row"><div><b>آخر درس خدته</b><small>' + esc(last.topic || "حصة") + ' · ' + esc(formatDate(last.date)) + '</small></div><span class="pill ok">تم</span></div>'
      : '<div class="data-row"><div><b>آخر درس خدته</b><small>لسه مفيش حصص عدت</small></div><span class="pill">—</span></div>';
  }

  /* الحصص */
  const sessionsHost = $("#student-sessions");
  if (sessionsHost) {
    sessionsHost.innerHTML = sessions.length
      ? sessions.map(s => '<article class="row-card"><span class="pill pill--task">حصة</span><div class="rc-body"><span class="rc-title">' + esc(s.topic || "حصة") + '</span><span class="rc-meta">' + esc(formatDate(s.date)) + (s.start_time ? " · " + esc(fmtTime(s.start_time)) : "") + ' · ' + esc(group?.name || "مجموعتك") + '</span></div></article>').join("")
      : emptyCard("مفيش حصص جاية", "أول ما تتحجز حصة لمجموعتك هتلاقيها هنا بموعدها وموضوعها.");
  }

  /* الملفات والفيديوهات */
  const KIND = { booklet: "ملزمة", video: "حصة مسجلة", file: "ملف", link: "رابط" };
  const materialsHost = $("#student-materials");
  if (materialsHost) {
    if (materials.length) {
      const hrefs = await Promise.all(materials.map(m => fileHref(m.file_url)));
      materialsHost.innerHTML = materials.map((m, i) => '<article class="row-card"><span class="pill pill--att">' + esc(KIND[m.kind] || "ملف") + '</span><div class="rc-body"><span class="rc-title">' + esc(m.title) + '</span><span class="rc-meta">' + esc(formatDate(m.created_at)) + '</span></div><a class="rc-action" href="' + esc(hrefs[i]) + '" target="_blank" rel="noopener">' + (m.kind === "video" ? "اتفرج ↗" : "فتح ↗") + '</a></article>').join("");
    } else {
      materialsHost.innerHTML = emptyCard("مفيش ملفات متاحة", "الملازم والفيديوهات اللي الدكتور ينزلها لمجموعتك هتظهر هنا.");
    }
  }

  /* الحساب */
  const moneyHost = $("#student-money"), payHost = $("#student-payments");
  if (moneyHost || payHost) {
    const [balRes, payRes, setRes] = await Promise.all([
      sb.from("student_balances").select("*").eq("student_id", uid),
      sb.from("payments").select("amount,paid_at,status").eq("student_id", uid).order("paid_at", { ascending: false }),
      sb.from("settings").select("value").eq("key", "currency").maybeSingle()
    ]);
    const cur = (setRes.data && setRes.data.value) || "";
    const cash = n => Math.abs(Number(n) || 0).toLocaleString("en-US") + " " + esc(cur || "ج.م");
    const balances = balRes.data || [], pays = payRes.data || [];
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
      if (pays.length) {
        payHost.innerHTML = '<div class="panel-sub"><h3>سجل المدفوعات</h3></div>' + table(["المبلغ", "التاريخ", "الحالة"], pays.map(x => [cash(x.amount), x.paid_at ? formatDate(x.paid_at) : "—", x.status === "paid" ? "مدفوعة" : "غير مدفوعة"]));
        payHost.hidden = false;
      } else {
        payHost.innerHTML = "";
        payHost.hidden = true;
      }
    }
  }

  /* الدرجات */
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

  /* سجل الحضور */
  const attHost = $("#student-attendance");
  if (attHost) {
    const rows = attendance.slice().sort((a, b) => String(b.sessions?.date || "").localeCompare(String(a.sessions?.date || ""))).slice(0, 30);
    attHost.innerHTML = rows.length
      ? table(["الحصة", "التاريخ", "الحالة"], rows.map(r => [esc(r.sessions?.topic || "حصة"), esc(formatDate(r.sessions?.date)), attLabel(r.status)]))
      : '<div class="empty-state">مفيش حضور مسجل لسه.</div>';
  }

  await paintMetrics($("#student-metrics"), uid, groupIds);

  /* الامتحانات */
  const examsHost = $("#student-exams");
  if (examsHost) {
    let exams = [], scores = [];
    if (groupIds.length) {
      const [ex, sc] = await Promise.all([
        sb.from("exams").select("id,group_id,title,total,exam_date").eq("published", true).in("group_id", groupIds).order("exam_date", { ascending: false }),
        sb.from("exam_scores").select("exam_id,score").eq("student_id", uid)
      ]);
      exams = ex.data || []; scores = sc.data || [];
    }
    const scoreOf = id => (scores.find(x => x.exam_id === id) || {}).score;
    examsHost.innerHTML = exams.length
      ? exams.map(e => {
          const got = scoreOf(e.id);
          const has = got !== undefined && got !== null;
          const pct = has ? Math.max(0, Math.min(100, Math.round(Number(got) / Number(e.total) * 100))) : 0;
          return '<article class="row-card"><span class="pill pill--task">امتحان</span><div class="rc-body"><span class="rc-title">' + esc(e.title) + '</span><span class="rc-meta">' + esc(formatDate(e.exam_date)) + ' · من ' + esc(e.total) + '</span></div>' +
            (has ? '<span class="exam-score">' + esc(got) + '<em>/' + esc(e.total) + '</em><i class="qbar" style="--p:' + pct + '"><i></i></i></span>' : '<span class="pill">لم تُصحح</span>') +
            '</article>';
        }).join("")
      : emptyCard("مفيش امتحانات منشورة", "أول ما الدكتور ينشر امتحان لمجموعتك هتلاقي درجتك هنا.");
  }

  /* النقاط والشارات ولوحة الشرف */
  const pointsHost = $("#student-points"), rankHost = $("#student-rank"), badgeHost = $("#student-badges");
  let totalXp = 0, myRank = null;
  if (pointsHost || rankHost || badgeHost) {
    const [ptsRes, boardRes] = await Promise.all([
      sb.from("student_points").select("xp,reason,created_at").eq("student_id", uid).order("created_at", { ascending: false }).limit(20),
      sb.from("student_leaderboard").select("student_id,name,xp,rank").limit(10)
    ]);
    const pts = ptsRes.data || [];
    totalXp = pts.reduce((a, r) => a + (Number(r.xp) || 0), 0);
    const board = boardRes.data || [];
    const mine = board.find(x => x.student_id === uid);
    myRank = mine ? mine.rank : null;
    if (pointsHost) {
      pointsHost.innerHTML = '<div class="points-total"><b>' + esc(totalXp) + '</b><span>نقطة XP</span></div>' +
        (pts.length
          ? '<div class="data-list">' + pts.map(r => '<div class="data-row"><div><b>' + esc(r.reason || "نقاط") + '</b><small>' + esc(formatDate(r.created_at)) + '</small></div><strong>+' + esc(r.xp) + '</strong></div>').join("") + '</div>'
          : '<p class="muted">لسه مفيش نقاط. الدكتور بيحط نقاط بعد الامتحانات والمشاركة، وأول ما تحصل عليها هتلاقيها هنا.</p>');
    }
    if (rankHost) {
      rankHost.innerHTML = (mine ? '<p class="muted">ترتيبك الحالي: <b>' + esc(mine.rank) + '</b></p>' : '') +
        (board.length
          ? '<div class="leaderboard-list">' + board.map(x => '<div class="leaderboard-item' + (x.student_id === uid ? ' is-me' : '') + '"><span>' + esc(x.rank) + '. ' + esc(x.name || "طالب") + '</span><strong>' + esc(x.xp) + ' XP</strong></div>').join("") + '</div>'
          : '<p class="empty-state">لوحة الشرف بتظهر أول ما تبدأ النقاط.</p>');
    }
    if (badgeHost) {
      const attPct = attendance.length ? Math.round(present / attendance.length * 100) : 0;
      const examPct = grades.filter(g => Number(g.total) > 0 && (Number(g.score) / Number(g.total)) >= 0.9).length;
      const badges = [
        { name: "حضور كامل", got: attendance.length >= 5 && attPct === 100, hint: "احضر 5 حصص من غير غياب" },
        { name: "الأول على المنصة", got: myRank === 1, hint: "خليك رقم 1 في لوحة الشرف" },
        { name: "ملك الامتحانات", got: examPct >= 2, hint: "جيب 90% في امتحانين" },
        { name: "100 نقطة", got: totalXp >= 100, hint: "اجمع 100 نقطة XP" }
      ];
      badgeHost.innerHTML = badges.map(b => '<span class="badge' + (b.got ? ' badge--on' : '') + '" title="' + esc(b.hint) + '">' + (b.got ? "★ " : "☆ ") + esc(b.name) + '</span>').join("");
    }
  }

  /* الأخبار والإعلانات */
  const newsHost = $("#student-news");
  if (newsHost) {
    const { data: news } = await sb.from("announcements").select("title,body,kind,created_at,pinned").eq("published", true).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(6);
    const rows = (news || []).filter(n => n.kind !== "competition" || true);
    const KN = { news: "خبر", exam: "امتحان", session: "حصة", material: "ملزمة", competition: "مسابقة" };
    newsHost.innerHTML = rows.length
      ? rows.map(n => '<article class="news-card"><span class="pill">' + esc(KN[n.kind] || "خبر") + '</span><div><b>' + esc(n.title) + '</b>' + (n.body ? '<p>' + esc(n.body) + '</p>' : '') + '<small>' + esc(formatDate(n.created_at)) + '</small></div></article>').join("")
      : '<p class="muted">مفيش إعلانات جديدة دلوقتي.</p>';
  }

  /* اسأل بلاسي */
  const askHost = $("#student-questions");
  async function renderMyQuestions() {
    if (!askHost) return;
    const { data } = await sb.from("questions").select("id,body,answer,image_url,status,created_at").eq("student_id", uid).order("created_at", { ascending: false }).limit(30);
    const rows = data || [];
    const ST = { new: ["جديد", "pill"], answering: ["قيد الرد", "pill pill--task"], answered: ["تمت الإجابة", "pill ok"] };
    askHost.innerHTML = rows.length
      ? rows.map(q => {
          const st = ST[q.status] || ST.new;
          return '<article class="qa-card"><div class="qa-head"><span class="' + st[1] + '">' + st[0] + '</span><small>' + esc(formatDate(q.created_at)) + '</small></div>' +
            '<p class="qa-q">' + esc(q.body) + '</p>' +
            (q.image_url ? '<a class="qa-img" data-path="' + esc(q.image_url) + '" href="#" target="_blank" rel="noopener"><img alt="صورة المسألة" loading="lazy"></a>' : '') +
            (q.answer ? '<div class="qa-a"><b>رد الدكتور بلاسي</b><p>' + esc(q.answer) + '</p></div>' : '<div class="qa-wait">الدكتور هيشوف سؤالك ويرد عليك هنا.</div>') +
            '</article>';
        }).join("")
      : '<p class="muted">لسه مبعتش سؤال. اكتب سؤالك فوق والدكتور بيرد عليك هنا.</p>';
    await hydrateFileLinks(askHost);
  }
  await renderMyQuestions();

  const askImage = $("#student-ask-image");
  askImage?.addEventListener("change", () => {
    const lab = $("#student-ask-file-label");
    if (lab) lab.textContent = askImage.files && askImage.files[0] ? "الصورة اتحددت ✓" : "ارفع صورة المسألة (اختياري)";
  });

  $("#student-ask-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const box = $("#student-ask-body");
    const body = box ? box.value.trim() : "";
    if (body.length < 3) { toast("اكتب سؤالك الأول"); return; }
    let imageUrl = null;
    const file = askImage && askImage.files ? askImage.files[0] : null;
    if (file) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = "questions/" + uid + "-" + Date.now() + "." + ext;
      const { error: upErr } = await sb.storage.from("materials").upload(path, file, { upsert: true });
      if (upErr) { toast("الصورة مااترفعتش: " + friendlyError(upErr)); return; }
      imageUrl = path;   /* المسار بس: اللينك بيتولد مؤقت للطالب صاحب السؤال */
    }
    const { error } = await sb.from("questions").insert({ student_id: uid, group_id: groupIds[0] || null, body, image_url: imageUrl, status: "new" });
    if (error) { toast(friendlyError(error)); return; }
    if (box) box.value = "";
    if (askImage) askImage.value = "";
    const lab = $("#student-ask-file-label"); if (lab) lab.textContent = "ارفع صورة المسألة (اختياري)";
    toast("تم إرسال سؤالك للدكتور");
    await renderMyQuestions();
  });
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
    const [g, pe, e, s, gr, pay, lnk, gs, bal, ex, exs, qs, mt, stg] = await Promise.all([
      sb.from("groups").select("id,name,grade,price,schedule,capacity,created_at").order("created_at", { ascending: false }),
      sb.from("profiles").select("id,name,email,phone,role,qr_code").order("name"),
      sb.from("enrollments").select("id,student_id,group_id,created_at").order("created_at", { ascending: false }).limit(1000),
      sb.from("sessions").select("*").order("date", { ascending: false }).limit(500),
      sb.from("grades").select("id,student_id,group_id,title,score,total,created_at").order("created_at", { ascending: false }).limit(1000),
      sb.from("payments").select("id,student_id,group_id,amount,paid_at,status").order("created_at", { ascending: false }).limit(500),
      sb.from("parent_students").select("id,parent_id,student_id,relation,created_at"),
      sb.from("group_stats").select("group_id,capacity,students,last_session"),
      sb.from("student_balances").select("*"),
      sb.from("exams").select("id,group_id,title,total,exam_date,published,notes,created_at").order("created_at", { ascending: false }).limit(200),
      sb.from("exam_scores").select("exam_id,student_id,score").limit(4000),
      sb.from("questions").select("id,student_id,group_id,body,answer,image_url,status,answered_at,created_at").order("created_at", { ascending: false }).limit(200),
      sb.from("materials").select("id,group_id,title,file_url,visible_to_students,kind,note,created_at").order("created_at", { ascending: false }).limit(300),
      sb.from("settings").select("value").eq("key", "stages").maybeSingle()
    ]);
    const nw = await sb.from("announcements").select("id,title,body,kind,published,pinned,created_at").order("created_at", { ascending: false }).limit(100);
    S.news = nw.error ? [] : (nw.data || []);
    if (g.error) { showLoadError(g.error); return false; }
    S.groups = g.data || [];
    S.people = pe.data || [];
    S.students = S.people.filter(x => x.role === "student");
    S.parents = S.people.filter(x => x.role === "parent");
    S.enrollments = e.data || []; S.sessions = s.data || []; S.grades = gr.data || []; S.payments = pay.data || []; S.links = lnk.data || [];
    S.gstats = gs.data || []; S.balances = bal.data || [];
    S.exams = ex.error ? [] : (ex.data || []);
    S.examScores = exs.error ? [] : (exs.data || []);
    S.questions = qs.error ? [] : (qs.data || []);
    S.materials = mt.error ? [] : (mt.data || []);
    S.stages = String((stg.data && stg.data.value) || "").split("|").map(x => x.trim()).filter(Boolean);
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
      return [inline("profiles", st.id, "name", st.name), inline("profiles", st.id, "phone", st.phone),
        pick("enr", S.groups, e.group_id, g => g.name), balCell, `<code>${esc(st.qr_code || "—")}</code>`,
        `<button class="btn btn-ghost btn-sm" data-qr="${e.student_id}">بطاقة QR</button><button class="btn btn-ghost btn-sm" data-avatar="${e.student_id}">صورة</button><button class="btn btn-ghost btn-sm" data-link-parent="${e.student_id}">ولي أمر</button><button class="btn btn-ghost btn-sm" data-drop="${e.id}">إزالة</button>`];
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
    const parentPhoneEl = el("student-parent-phone");
    const parentPhone = parentPhoneEl ? parentPhoneEl.value.trim() : "";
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
      if (parentPhone) {
        const { error: pErr } = await sb.rpc("link_parent_by_phone", { p_phone: parentPhone, p_student_id: st.id, p_relation: null, p_name: null });
        if (pErr) { toast("تمت إضافة الطالب، بس ربط ولي الأمر فشل: " + friendlyError(pErr)); return refresh(); }
      }
      toast("تمت إضافة الطالب للمجموعة");
      return refresh();
    }
    /* من غير بريد: حساب جديد بالاسم والموبايل، والدخول يتظبط بعدين بكلمة مرور */
    if (!name) { toast("اكتب اسم الطالب"); return; }
    if (!phone) { toast("اكتب موبايل الطالب عشان يوصله تذكير الواتساب"); return; }
    const { data, error } = await sb.rpc("create_student", { p_name: name, p_phone: phone, p_group_id: gid });
    if (error) { toast(friendlyError(error)); return; }
    const created = Array.isArray(data) ? data[0] : data;
    let extra = "";
    if (parentPhone && created && created.id) {
      const { error: pErr } = await sb.rpc("link_parent_by_phone", { p_phone: parentPhone, p_student_id: created.id, p_relation: null, p_name: null });
      extra = pErr ? " — بس ربط ولي الأمر فشل: " + friendlyError(pErr) : " وولي أمره اتربط";
    }
    if (nameEl) nameEl.value = ""; if (phoneEl) phoneEl.value = ""; if (parentPhoneEl) parentPhoneEl.value = "";
    toast("تمت إضافة " + (created?.name || name) + " للمجموعة" + extra);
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
      return [inline("groups", g.id, "name", g.name),
        `<select data-stage-for="${g.id}">` + S.stages.map(st => `<option value="${esc(st)}" ${st === g.grade ? "selected" : ""}>${esc(st)}</option>`).join("") + (S.stages.includes(g.grade || "") ? "" : `<option value="${esc(g.grade || "")}" selected>${esc(g.grade || "اختار المرحلة")}</option>`) + '</select>',
        inline("groups", g.id, "price", g.price, "number"), inline("groups", g.id, "schedule", g.schedule),
        seats,
        `<button class="btn btn-ghost btn-sm" data-edit-group="${g.id}">تعديل</button><button class="btn btn-ghost btn-sm" data-del-group="${g.id}">حذف</button>`];
    }));
  }

  function fillArabicPickers() {
    const d = el("sess-date"); if (d && d.tagName === "SELECT") { const keep = d.value; d.innerHTML = dayOptions(30, 90, keep); }
    const e = el("exam-date"); if (e && e.tagName === "SELECT") { const keep = e.value; e.innerHTML = dayOptions(0, 120, keep); }
    const m = el("target-month"); if (m && m.tagName === "SELECT") { const keep = m.value; m.innerHTML = monthOptions(keep); }
    const t = el("sess-time"); if (t && t.tagName === "SELECT") { const keep = t.value; t.innerHTML = timeOptions(keep); }
  }

  function fillStageSelect() {
    const sel = el("group-stage");
    if (!sel) return;
    const keep = sel.value;
    sel.innerHTML = '<option value="">اختار المرحلة</option>' + S.stages.map(st => `<option value="${esc(st)}">${esc(st)}</option>`).join("");
    if (keep) sel.value = keep;
  }

  function resetGroupForm() {
    S.editingGroup = null;
    ["group-name", "group-stage", "group-price", "group-schedule", "group-capacity"].forEach(id => { const e = el(id); if (e) e.value = ""; });
    const b = el("group-save"); if (b) b.textContent = "إضافة مجموعة";
    const c = el("group-cancel"); if (c) c.hidden = true;
  }

  el("group-cancel")?.addEventListener("click", resetGroupForm);
  el("group-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const capEl = el("group-capacity");
    const capacity = capEl && capEl.value.trim() !== "" ? Number(capEl.value) : null;
    if (capacity !== null && (!Number.isFinite(capacity) || capacity < 1)) { toast("السعة لازم تكون رقم أكبر من صفر، أو سيبها فاضية"); return; }
    const payload = { name: el("group-name").value.trim(), grade: el("group-stage").value.trim() || null, price: Number(el("group-price").value || 0), schedule: el("group-schedule").value.trim() || null, capacity };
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
    ["student-group", "sess-group", "att-group", "grade-group", "pay-group"].forEach(id => {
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

  /* ---------- الامتحانات: إنشاء، تصحيح، نشر ---------- */
  function renderExams() {
    const host = el("exams"); if (!host) return;
    if (!S.exams.length) { host.innerHTML = '<div class="empty-state">مفيش امتحانات لسه. اعمل امتحان من الفورم فوق، وبعدها صحح لطلاب المجموعة.</div>'; return; }
    host.innerHTML = table(["الامتحان", "المجموعة", "من", "التاريخ", "الحالة", "الدرجات", ""], S.exams.map(e => {
      const graded = S.examScores.filter(x => x.exam_id === e.id).length;
      const total = S.enrollments.filter(x => x.group_id === e.group_id).length;
      return [esc(e.title), esc(groupName(e.group_id)), esc(e.total), e.exam_date ? formatDate(e.exam_date) : "—",
        e.published ? '<span class="pill ok">منشور للطلبة</span>' : '<span class="pill">مسودة</span>',
        `${graded} من ${total}`,
        `<button class="btn btn-ghost btn-sm" data-grade-exam="${e.id}">تصحيح</button>` +
        `<button class="btn btn-ghost btn-sm" data-award-exam="${e.id}">نقاط</button>` +
        `<button class="btn btn-ghost btn-sm" data-publish-exam="${e.id}">${e.published ? "إخفاء" : "نشر"}</button>` +
        `<button class="btn btn-ghost btn-sm" data-del-exam="${e.id}">حذف</button>`];
    }));
  }

  el("exam-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const payload = {
      group_id: el("exam-group").value,
      title: el("exam-title").value.trim(),
      total: Number(el("exam-total").value || 20),
      exam_date: el("exam-date").value || today(),
      published: !!(el("exam-publish") && el("exam-publish").checked),
      created_by: ctx.user.id
    };
    if (!payload.group_id) { toast("اختار المجموعة"); return; }
    if (!payload.title) { toast("اكتب اسم الامتحان"); return; }
    const { error } = await sb.from("exams").insert(payload);
    if (error) { toast(friendlyError(error)); return; }
    el("exam-title").value = "";
    toast("تم إنشاء الامتحان. دوس «تصحيح» عشان تدخل درجات الطلبة.");
    await refresh();
  });

  /* تصحيح امتحان: كل طلاب المجموعة قدامك وتكتب درجة كل واحد */
  function renderExamGrading(examId) {
    const host = el("exam-grading"); if (!host) return;
    const exam = S.exams.find(x => x.id === examId);
    if (!exam) { host.innerHTML = ""; return; }
    const rows = S.enrollments.filter(e => e.group_id === exam.group_id).map(e => studentOf(e.student_id));
    if (!rows.length) { host.innerHTML = '<div class="empty-state">المجموعة دي مفيش فيها طلاب لسه.</div>'; return; }
    const scoreOf = id => {
      const r = S.examScores.find(x => x.exam_id === examId && x.student_id === id);
      return r ? r.score : "";
    };
    host.innerHTML = '<div class="panel-sub"><h3>تصحيح: ' + esc(exam.title) + ' (من ' + esc(exam.total) + ')</h3><button class="btn btn-ghost btn-sm" data-close-exam="1">إغلاق</button></div>' +
      '<form id="' + p + '-exam-grading-form"><div class="grade-grid">' + rows.map(st =>
        '<label class="grade-cell"><span>' + esc(st.name || "طالب") + '</span><input type="number" min="0" max="' + esc(exam.total) + '" step="0.5" data-student="' + st.id + '" value="' + esc(scoreOf(st.id)) + '" placeholder="—"></label>'
      ).join("") + '</div><button class="btn btn-gold" style="margin-top:14px">حفظ درجات الامتحان</button></form>';
    host.dataset.exam = examId;
    const form = $("#" + p + "-exam-grading-form");
    form?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const recs = $$("#" + p + "-exam-grading-form input[data-student]")
        .filter(inp => inp.value !== "")
        .map(inp => ({ exam_id: examId, student_id: inp.dataset.student, score: Number(inp.value), graded_by: ctx.user.id }));
      if (!recs.length) { toast("مفيش درجات مكتوبة"); return; }
      const bad = recs.find(r => r.score > Number(exam.total));
      if (bad) { toast("فيه درجة أكبر من النهاية العظمى"); return; }
      const { error } = await sb.from("exam_scores").upsert(recs, { onConflict: "exam_id,student_id" });
      if (error) { toast(friendlyError(error)); return; }
      toast("تم حفظ الدرجات");
      await refresh();
    });
  }

  /* ---------- الملازم والفيديوهات ---------- */
  const KIND_LABEL = { file: "ملف", booklet: "ملزمة", video: "فيديو", link: "رابط" };
  async function renderMaterials() {
    const host = el("materials"); if (!host) return;
    if (!S.materials.length) { host.innerHTML = '<div class="empty-state">مفيش ملازم أو فيديوهات مرفوعة. ارفع أول ملزمة من الفورم فوق.</div>'; return; }
    host.innerHTML = table(["العنوان", "المجموعة", "النوع", "الحالة", ""], S.materials.map(m => [
      `<a data-path="${esc(m.file_url)}" href="#" target="_blank" rel="noopener">${esc(m.title)}</a>`,
      esc(groupName(m.group_id)), esc(KIND_LABEL[m.kind] || "ملف"),
      m.visible_to_students ? '<span class="pill ok">ظاهر للطلبة</span>' : '<span class="pill">مخفي</span>',
      `<button class="btn btn-ghost btn-sm" data-toggle-material="${m.id}">${m.visible_to_students ? "إخفاء" : "إظهار"}</button><button class="btn btn-ghost btn-sm" data-del-material="${m.id}">حذف</button>`
    ]));
    await hydrateFileLinks(host);
  }

  el("material-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const gid = el("material-group").value;
    const title = el("material-title").value.trim();
    const kind = el("material-kind").value;
    const link = el("material-link") ? el("material-link").value.trim() : "";
    const fileInput = el("material-file");
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;
    if (!gid) { toast("اختار المجموعة"); return; }
    if (!title) { toast("اكتب عنوان الملزمة أو الفيديو"); return; }
    if (!file && !link) { toast("ارفع ملف أو حط لينك"); return; }
    let url = link;
    if (file) {
      const ext = (file.name.split(".").pop() || "pdf").toLowerCase();
      const path = gid + "/" + Date.now() + "." + ext;
      toast("بنرفع الملف…");
      const { error: upErr } = await sb.storage.from("materials").upload(path, file, { upsert: true });
      if (upErr) { toast("الرفع فشل: " + friendlyError(upErr)); return; }
      url = path;   /* المسار بس: اللينك بيتولد مؤقت وقت العرض */
    }
    const { error } = await sb.from("materials").insert({
      group_id: gid, title, file_url: url, kind: kind || "file",
      visible_to_students: !!(el("material-visible") && el("material-visible").checked),
      uploaded_by: ctx.user.id
    });
    if (error) { toast(friendlyError(error)); return; }
    el("material-title").value = ""; if (el("material-link")) el("material-link").value = "";
    if (fileInput) fileInput.value = "";
    toast("تم رفع المحتوى ونشره للمجموعة");
    await refresh();
  });

  /* ---------- الأخبار ---------- */
  const NEWS_KIND = { news: "خبر", exam: "امتحان", session: "حصة", material: "ملزمة", competition: "مسابقة" };
  function renderNews() {
    const host = el("news-list"); if (!host) return;
    if (!S.news.length) { host.innerHTML = '<div class="empty-state">مفيش إعلانات لسه. أول إعلان تنشره هيظهر للطلبة على طول.</div>'; return; }
    host.innerHTML = S.news.map(n => '<article class="news-card"><span class="pill">' + esc(NEWS_KIND[n.kind] || "خبر") + '</span><div><b>' + esc(n.title) + (n.pinned ? " 📌" : "") + '</b>' + (n.body ? '<p>' + esc(n.body) + '</p>' : '') +
      '<small>' + esc(formatDate(n.created_at)) + ' · ' + (n.published ? "منشور" : "مخفي") + '</small></div>' +
      '<button class="btn btn-ghost btn-sm" data-toggle-news="' + n.id + '">' + (n.published ? "إخفاء" : "نشر") + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-del-news="' + n.id + '">حذف</button></article>').join("");
  }

  el("news-form")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const { error } = await sb.from("announcements").insert({
      title: el("news-title").value.trim(),
      body: el("news-body") ? el("news-body").value.trim() || null : null,
      kind: el("news-kind") ? el("news-kind").value : "news",
      pinned: !!(el("news-pinned") && el("news-pinned").checked),
      published: true,
      created_by: ctx.user.id
    });
    if (error) { toast(friendlyError(error)); return; }
    el("news-title").value = ""; if (el("news-body")) el("news-body").value = "";
    if (el("news-pinned")) el("news-pinned").checked = false;
    toast("تم نشر الإعلان");
    await refresh();
  });

  /* ---------- أسئلة الطلاب ---------- */
  async function renderQuestions() {
    const host = el("questions"); if (!host) return;
    if (!S.questions.length) { host.innerHTML = '<div class="empty-state">مفيش أسئلة من الطلبة لسه. أي سؤال يتبعت من «اسأل بلاسي» بيظهر هنا.</div>'; return; }
    const QST = { new: ["جديد", "pill"], answering: ["قيد الرد", "pill pill--task"], answered: ["تمت الإجابة", "pill ok"] };
    host.innerHTML = S.questions.map(q => {
      const st = studentOf(q.student_id);
      const status = QST[q.status] || QST.new;
      return '<article class="qa-card"><div class="qa-head"><b>' + esc(st.name || "طالب") + '</b><span class="' + status[1] + '">' + status[0] + '</span><small>' + esc(groupName(q.group_id)) + ' · ' + esc(formatDate(q.created_at)) + '</small></div>' +
        '<p class="qa-q">' + esc(q.body) + '</p>' +
        (q.image_url ? '<a class="qa-img" data-path="' + esc(q.image_url) + '" href="#" target="_blank" rel="noopener"><img alt="صورة المسألة" loading="lazy"></a>' : '') +
        (q.answer
          ? '<div class="qa-a"><b>ردّك</b><p>' + esc(q.answer) + '</p></div><button class="btn btn-ghost btn-sm" data-answer-q="' + q.id + '">تعديل الرد</button>'
          : '<div class="qa-actions">' + (q.status === "answering" ? '' : '<button class="btn btn-ghost btn-sm" data-answering-q="' + q.id + '">بدأت الرد</button>') + '</div>' +
            '<form class="qa-form" data-answer-form="' + q.id + '"><textarea rows="2" placeholder="اكتب الرد…"></textarea><button class="btn btn-gold btn-sm">إرسال الرد</button></form>') +
        '</article>';
    }).join("");
    await hydrateFileLinks(host);
    $$("#" + p + "-questions form[data-answer-form]").forEach(f => f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const id = f.dataset.answerForm;
      const ta = f.querySelector("textarea");
      const answer = ta ? ta.value.trim() : "";
      if (!answer) { toast("اكتب الرد الأول"); return; }
      const { error } = await sb.from("questions").update({ answer, status: "answered", answered_by: ctx.user.id, answered_at: new Date().toISOString() }).eq("id", id);
      if (error) { toast(friendlyError(error)); return; }
      toast("تم إرسال الرد للطالب");
      await refresh();
    }));
  }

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
      const tcell = (field, v) => `<select data-shift="${x.id}" data-field="${field}" data-day="${String(x.work_date).slice(0, 10)}">${timeOptions(hhmm(v))}</select>`;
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
    /* الصور والفيديو بس هي اللي بتترفع كملف؛ وصف الصورة (alt) نص عادي */
    const MEDIA_KEYS = { "hero.video_src": "video/*", "hero.video_poster": "image/*", "hero.portrait_src": "image/*" };
    host.innerHTML = table(["العنصر", "القيمة", ""], SITE_KEYS.map(def => {
      const v = byKey.get(def.k) || "";
      const accept = MEDIA_KEYS[def.k];
      const shown = def.k === "contact.whatsapp" ? waLocal(v) : v;
      return [esc(def.l),
        accept ? `<span class="muted">${esc(v || "—")}</span>` : inline("site_content", def.k, "value", shown, "text", "key"),
        accept ? `<label class="file-btn"><input type="file" accept="${accept}" data-upload="${def.k}" data-kind="media" hidden><span>${v ? "استبدال الملف" : "ارفع الملف"}</span></label>` : ""];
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
    const labels = { stages: "المراحل (مفصولة بـ |)", currency: "العملة", brand: "اسم المنصة", tagline: "الجملة التعريفية", contact_phone: "رقم التواصل" };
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
      new Date(a.changed_at).toLocaleString(AR_NUM, { dateStyle: "medium", timeStyle: "short" }), esc(a.changed_by_email || "—"),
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
    const phoneEl = el("parent-phone"), codeEl = el("parent-code"), selEl = el("parent-student");
    const phone = phoneEl ? phoneEl.value.trim() : "";
    const code = codeEl ? codeEl.value.trim().toUpperCase() : "";
    let studentId = selEl ? selEl.value : "";
    if (code) {
      const byCode = S.people.find(x => String(x.qr_code || "").toUpperCase() === code);
      if (!byCode) { toast("مفيش طالب بالكود ده. راجع الكود من تاب الطلاب."); return; }
      studentId = byCode.id;
    }
    if (!studentId) { toast("اختار الطالب أو اكتب كوده"); return; }
    if (!phone) { toast("اكتب رقم موبايل ولي الأمر"); return; }
    const { data, error } = await sb.rpc("link_parent_by_phone", {
      p_phone: phone, p_student_id: studentId,
      p_relation: el("parent-relation") ? el("parent-relation").value.trim() || null : null,
      p_name: null
    });
    if (error) { toast(friendlyError(error)); return; }
    const info = Array.isArray(data) ? data[0] : data;
    if (info && info.created) {
      /* حساب جديد: بنعمل كلمة مرور ونوريها للسكرتارية تبعتها لولي الأمر */
      const pass = readablePass();
      const { error: pErr } = await sb.rpc("set_parent_temp_password", { p_parent_id: info.parent_id, p_password: pass });
      if (pErr) { toast("اتربط، بس كلمة المرور مااتظبطتش: " + friendlyError(pErr)); await refresh(); return; }
      toast("تم إنشاء حساب ولي الأمر وربطه");
      await refresh();
      openCreds({ name: info.name || "ولي أمر", email: info.email, phone: info.phone }, pass);
      return;
    }
    if (phoneEl) phoneEl.value = "";
    if (codeEl) codeEl.value = "";
    toast("تم ربط ولي الأمر بالطالب");
    await refresh();
  });

  /* ---------- حضوري (السكرتارية) ---------- */
  function renderMyShift() {
    const mine = S.shifts.filter(x => x.profile_id === ctx.user.id);
    const host = el("my-shifts");
    if (host) host.innerHTML = mine.length ? table(["اليوم", "الحضور", "الانصراف", "المدة"], mine.slice(0, 14).map(x => [
      formatDate(x.work_date),
      x.check_in ? new Date(x.check_in).toLocaleTimeString(AR_NUM, { hour: "2-digit", minute: "2-digit" }) : "—",
      x.check_out ? new Date(x.check_out).toLocaleTimeString(AR_NUM, { hour: "2-digit", minute: "2-digit" }) : "—",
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

  el("avatar-input")?.addEventListener("change", async ev => {
    const file = ev.target.files && ev.target.files[0];
    const studentId = S.avatarFor;
    if (!file || !studentId) return;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = "avatars/" + studentId + "-" + Date.now() + "." + ext;
    toast("بنرفع الصورة…");
    const { error: upErr } = await sb.storage.from("site").upload(path, file, { upsert: true });
    if (upErr) { toast("الرفع فشل: " + friendlyError(upErr)); return; }
    const url = sb.storage.from("site").getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from("profiles").update({ avatar_url: url }).eq("id", studentId);
    if (error) { toast(friendlyError(error)); return; }
    ev.target.value = "";
    toast("صورة الطالب اتحدثت");
    await refresh();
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
        el("group-price").value = g.price ?? ""; el("group-schedule").value = g.schedule || "";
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
      if (t.dataset.gradeExam) return renderExamGrading(t.dataset.gradeExam);
      if (t.dataset.closeExam) { const g = el("exam-grading"); if (g) g.innerHTML = ""; return; }
      if (t.dataset.publishExam) {
        const ex = S.exams.find(x => x.id === t.dataset.publishExam) || {};
        const { error } = await sb.from("exams").update({ published: !ex.published }).eq("id", ex.id);
        toast(error ? friendlyError(error) : (ex.published ? "تم إخفاء الامتحان" : "تم نشر الامتحان للطلبة"));
        return refresh();
      }
      if (t.dataset.delExam) {
        if (!confirm("حذف الامتحان ودرجاته؟")) return;
        const { error } = await sb.from("exams").delete().eq("id", t.dataset.delExam);
        toast(error ? friendlyError(error) : "تم حذف الامتحان");
        return refresh();
      }
      if (t.dataset.toggleMaterial) {
        const m = S.materials.find(x => x.id === t.dataset.toggleMaterial) || {};
        const { error } = await sb.from("materials").update({ visible_to_students: !m.visible_to_students }).eq("id", m.id);
        toast(error ? friendlyError(error) : (m.visible_to_students ? "تم إخفاء الملف" : "الملف بقى ظاهر للطلبة"));
        return refresh();
      }
      if (t.dataset.delMaterial) {
        if (!confirm("حذف الملف من المنصة؟")) return;
        const { error } = await sb.from("materials").delete().eq("id", t.dataset.delMaterial);
        toast(error ? friendlyError(error) : "تم حذف الملف");
        return refresh();
      }
      if (t.dataset.answeringQ) {
        const { error } = await sb.from("questions").update({ status: "answering" }).eq("id", t.dataset.answeringQ);
        toast(error ? friendlyError(error) : "الطالب هيشوف إنك بدأت الرد");
        return refresh();
      }
      if (t.dataset.toggleNews) {
        const n = S.news.find(x => x.id === t.dataset.toggleNews) || {};
        const { error } = await sb.from("announcements").update({ published: !n.published }).eq("id", n.id);
        toast(error ? friendlyError(error) : (n.published ? "تم إخفاء الإعلان" : "تم نشر الإعلان"));
        return refresh();
      }
      if (t.dataset.delNews) {
        if (!confirm("حذف الإعلان؟")) return;
        const { error } = await sb.from("announcements").delete().eq("id", t.dataset.delNews);
        toast(error ? friendlyError(error) : "تم حذف الإعلان");
        return refresh();
      }
      if (t.dataset.awardExam) {
        const ex = S.exams.find(x => x.id === t.dataset.awardExam) || {};
        const rows = S.examScores.filter(x => x.exam_id === ex.id);
        if (!rows.length) { toast("مفيش درجات محفوظة للامتحان ده"); return; }
        const reason = "امتحان: " + (ex.title || "") + " · " + String(ex.id).slice(0, 6);
        let added = 0;
        for (const r of rows) {
          const xp = Math.max(1, Math.round((Number(r.score) / Number(ex.total)) * 10));
          const { error } = await sb.rpc("award_student_xp", { p_student_id: r.student_id, p_group_id: ex.group_id, p_xp: xp, p_reason: reason });
          if (!error) added++;
        }
        toast(added ? "تم احتساب نقاط " + added + " طالب" : "النقاط محتسبة بالفعل أو حصل خطأ");
        return refresh();
      }
      if (t.dataset.avatar) {
        S.avatarFor = t.dataset.avatar;
        const inp = el("avatar-input"); if (inp) inp.click();
        return;
      }
      if (t.dataset.answerQ) {
        const q = S.questions.find(x => x.id === t.dataset.answerQ) || {};
        const box = prompt("الرد على السؤال:\n" + (q.body || ""), q.answer || "");
        if (box === null) return;
        const { error } = await sb.from("questions").update({ answer: box.trim(), answered_by: ctx.user.id, answered_at: new Date().toISOString() }).eq("id", q.id);
        toast(error ? friendlyError(error) : "تم تحديث الرد");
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
      const stg = ev.target.closest("select[data-stage-for]");
      if (stg) {
        const { error } = await sb.from("groups").update({ grade: stg.value || null }).eq("id", stg.dataset.stageFor);
        toast(error ? friendlyError(error) : "تم حفظ المرحلة");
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
      const sh = ev.target.closest("select[data-shift],input[data-shift]");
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
    fillGroupSelects(); fillStageSelect(); fillArabicPickers(); renderStudents(el("student-search") ? el("student-search").value : "");
    renderGroups(); renderGrades(); renderPayments(); renderPayAnalytics(); renderNextSessions();
    renderExams(); await renderMaterials(); await renderQuestions(); renderNews();
    if (p === "t") {
      renderAccounts(); renderStaffStats(); renderShifts(); renderSettings(); renderLog(); renderSite(); renderSiteQuick(); renderParents();
      const m = el("target-month"); if (m && !m.value) m.value = currentMonth();
    } else { renderParents(); renderMyShift(); }
    const tm = el("today-date"); if (tm) tm.textContent = new Date().toLocaleDateString(AR_NUM, { weekday: "long", day: "numeric", month: "long" });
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
  const d = el("sess-date"); if (d && !d.value) d.value = today();
}

/* ---------- الشل: كل الواجهات في صفحة واحدة بتابات ---------- */
async function initShell() {
  if (needConfig()) return;
  const ctx = await getProfile();
  if (!ctx) { location.href = "login.html"; return; }
  const home = DASHBOARD[ctx.profile.role];
  if (!home) {
    const loading = $("#shell-loading");
    if (loading) loading.textContent = `دور حسابك «${ctx.profile.role || "غير محدد"}» مش متسجل في المنصة. كلّم د محمود.`;
    return;
  }
  location.replace(withTheme(home));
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
    <div class="data-row"><div><b>المدفوع هذا الشهر</b><small>${new Date().toLocaleDateString(AR_NUM, { month: "long", year: "numeric" })}</small></div><strong>${money(paidThisMonth)}</strong></div>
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
  if (page === "home") { loadPublicGroups(); loadSiteContent(); loadPublicNews(); }
  if (page === "register") initRegister();
  if (page === "login") initLogin();
  if (page === "reset") initReset();
  if (page === "student") initStudent();
  if (page === "teacher") initStaff("t", "teacher");
  if (page === "secretary") initStaff("s", "secretary");
  if (page === "parent") initParent();
  if (page === "app") initShell();
});
