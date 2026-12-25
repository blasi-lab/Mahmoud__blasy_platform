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
    const home = DASHBOARD[ctx.profile.role];
    if (home && home !== currentPage()) { location.href = home; return null; }
    toast(`الصفحة دي مش متاحة لدور «${ROLE_LABEL[ctx.profile.role] || ctx.profile.role}».`);
    return null;
  } catch (err) {
    toast(friendlyError(err));
    return null;
  }
}

/* ---------- الصفحة الرئيسية والتسجيل والدخول ---------- */
async function loadPublicGroups() {
  if (!sb) return;
  const { data, error } = await sb.from("groups").select("id,name,grade,price,schedule").order("created_at", { ascending: false });
  const host = $("#public-groups"), select = $("#register-group");
  if (error) { if (host) host.innerHTML = '<p class="empty-state">تعذر تحميل المجموعات حالياً.</p>'; return; }
  const groups = data || [];
  if (host) host.innerHTML = groups.length ? groups.map(g => `<article class="group-card"><h3>${esc(g.name)}</h3><p>${esc(g.grade || "")}</p><p>${esc(g.schedule || "مواعيد تحدد لاحقاً")}</p><div class="group-price">${money(g.price)}</div></article>`).join("") : '<p class="empty-state">سيتم الإعلان عن المجموعات قريباً.</p>';
  if (select) select.innerHTML = '<option value="">اختار المجموعة (اختياري)</option>' + groups.map(g => `<option value="${g.id}">${esc(g.name)} - ${esc(g.grade || "")}</option>`).join("");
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
      const { data, error } = await sb.auth.signUp({ email: f.get("email"), password: f.get("password"), options: { data: { name: f.get("name"), phone: f.get("phone") } } });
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
      message("#register-message", data.session ? "تم إنشاء الحساب. جاري تحويلك للدخول…" : "تم إنشاء الحساب. افتح رسالة التأكيد على بريدك وبعدها سجّل الدخول، والمجموعة اللي اخترتها هتتسجل معاك تلقائياً.", false);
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
      const { error } = await sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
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
function fillSelect(sel, rows, placeholder = "اختار", label = x => x.name) { if (!sel) return; sel.innerHTML = `<option value="">${esc(placeholder)}</option>` + rows.map(x => `<option value="${x.id}">${esc(label(x))}</option>`).join(""); }
function initTabs() {
  $$(".tab").forEach(b => b.addEventListener("click", () => { $$(".tab").forEach(x => x.classList.toggle("active", x === b)); $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${b.dataset.tab}`)); }));
}
function initModals() { $$("[data-close]").forEach(b => b.onclick = () => b.closest(".modal").classList.remove("open")); }
$$("[data-logout]").forEach(b => b.addEventListener("click", async () => { if (sb) await sb.auth.signOut(); location.href = "index.html"; }));

/* ---------- لوحة الطالب ---------- */
async function initStudent() {
  const ctx = await requireRole("student");
  if (!ctx) return;
  commonDash(ctx);
  const uid = ctx.user.id;
  const { data: enrolls } = await sb.from("enrollments").select("group_id,groups(id,name,grade,schedule)").eq("student_id", uid);
  const groupIds = (enrolls || []).map(x => x.group_id);
  const groupName = $("#student-group");
  if (groupName) groupName.textContent = enrolls?.[0]?.groups?.name || "غير محددة";
  let sessions = [], materials = [], grades = [], attendance = [];
  if (groupIds.length) {
    const [s, m, g, a] = await Promise.all([
      sb.from("sessions").select("*").in("group_id", groupIds).gte("date", new Date().toISOString().slice(0, 10)).order("date"),
      sb.from("materials").select("*").in("group_id", groupIds).eq("visible_to_students", true).order("created_at", { ascending: false }),
      sb.from("grades").select("*").eq("student_id", uid).order("created_at", { ascending: false }).limit(5),
      sb.from("attendance").select("status,session_id").eq("student_id", uid)
    ]);
    sessions = s.data || []; materials = m.data || []; grades = g.data || []; attendance = a.data || [];
  }
  const present = attendance.filter(x => x.status === "present").length;
  const rate = $("#attendance-rate"); if (rate) rate.textContent = attendance.length ? `${Math.round(present / attendance.length * 100)}%` : "—";
  const latest = $("#latest-grade"); if (latest) latest.textContent = grades[0] ? `${grades[0].score}/${grades[0].total}` : "—";
  const latestLabel = $("#latest-grade-label"); if (latestLabel) latestLabel.textContent = grades[0]?.title || "لا توجد درجات بعد";
  const next = $("#next-session"); if (next) next.textContent = sessions[0] ? formatDate(sessions[0].date) : "لا توجد";
  const nextTopic = $("#next-topic"); if (nextTopic) nextTopic.textContent = sessions[0]?.topic || "تابع جدول مجموعتك";

  const sessionsHost = $("#student-sessions");
  if (sessionsHost) sessionsHost.innerHTML = sessions.length ? sessions.map(s => `<div class="data-row"><div><b>${esc(s.topic || "حصة")}</b><small>${formatDate(s.date)}</small></div></div>`).join("") : '<div class="empty-state">لا توجد حصص قادمة مسجلة.</div>';
  const materialsHost = $("#student-materials");
  if (materialsHost) materialsHost.innerHTML = materials.length ? materials.map(m => `<div class="data-row"><div><b>${esc(m.title)}</b><small>ملف دراسي</small></div><a href="${esc(m.file_url)}" target="_blank" rel="noopener">فتح الملف ↗</a></div>`).join("") : '<div class="empty-state">لا توجد ملفات متاحة حالياً.</div>';
  const gradesHost = $("#student-grades");
  if (gradesHost) gradesHost.innerHTML = grades.length ? table(["التقييم", "الدرجة", "التاريخ"], grades.map(g => [esc(g.title), `${g.score}/${g.total}`, formatDate(g.created_at)])) : '<div class="empty-state">لم يتم تسجيل درجات بعد.</div>';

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
    board.innerHTML = leaders.length ? leaders.map(x => `<div class="leaderboard-item"><span>${esc(x.rank)}. ${esc(x.name)}</span><strong>${esc(x.xp)} XP</strong></div>`).join("") : '<p class="empty-state">سيظهر ترتيب الطلاب بعد بدء جمع النقاط.</p>';
  }
}

/* ---------- لوحة المدرس ---------- */
let teacherGroups = [], teacherStudents = [];
async function initTeacher() {
  const ctx = await requireRole("teacher");
  if (!ctx) return;
  commonDash(ctx);
  initTabs();
  initModals();
  if ($("#open-add-group")) $("#open-add-group").onclick = () => $("#group-modal").classList.add("open");
  if ($("#open-add-student")) $("#open-add-student").onclick = () => $("#student-modal").classList.add("open");

  const { data: groups, error } = await sb.from("groups").select("*").order("created_at", { ascending: false });
  if (error) { toast(friendlyError(error)); return; }
  teacherGroups = groups || [];
  $("#count-groups").textContent = teacherGroups.length;
  fillSelect($("#attendance-group"), teacherGroups); fillSelect($("#session-group"), teacherGroups); fillSelect($("#xp-group"), teacherGroups);
  fillSelect($("#grade-group"), teacherGroups); fillSelect($("#material-group"), teacherGroups); fillSelect($("#payment-group"), teacherGroups); fillSelect($("#add-student-group"), teacherGroups);
  $("#teacher-groups").innerHTML = teacherGroups.length ? teacherGroups.map(g => `<div class="data-row"><div><b>${esc(g.name)}</b><small>${esc(g.grade || "")} · ${esc(g.schedule || "")}</small></div><strong>${money(g.price)}</strong></div>`).join("") : '<div class="empty-state">لم تنشئ مجموعات بعد.</div>';

  const { data: enrolls } = await sb.from("enrollments").select("student_id,group_id,profiles(id,name,phone,email),groups(name)");
  teacherStudents = enrolls || [];
  $("#count-students").textContent = new Set(teacherStudents.map(x => x.student_id)).size;
  $("#teacher-students").innerHTML = teacherStudents.length ? table(["الطالب", "الموبايل", "المجموعة"], teacherStudents.map(x => [esc(x.profiles?.name || "—"), esc(x.profiles?.phone || "—"), esc(x.groups?.name || "—")])) : '<div class="empty-state">لا يوجد طلاب مسجلون في مجموعاتك.</div>';

  const groupIds = teacherGroups.map(g => g.id);
  let sessions = [], payments = [], grades = [], materials = [];
  if (groupIds.length) {
    const [s, p, g, m] = await Promise.all([
      sb.from("sessions").select("*").in("group_id", groupIds),
      sb.from("payments").select("amount,paid_at,profiles(name),groups(name)").in("group_id", groupIds).order("paid_at", { ascending: false }),
      sb.from("grades").select("*,profiles(name)").in("group_id", groupIds).order("created_at", { ascending: false }),
      sb.from("materials").select("*,groups(name)").in("group_id", groupIds)
    ]);
    sessions = s.data || []; payments = p.data || []; grades = g.data || []; materials = m.data || [];
  }
  $("#count-sessions").textContent = sessions.length;
  $("#count-payments").textContent = money(payments.reduce((a, p) => a + Number(p.amount), 0));
  $("#teacher-grades").innerHTML = grades.length ? table(["الطالب", "التقييم", "الدرجة"], grades.map(g => [esc(g.profiles?.name || "—"), esc(g.title), `${g.score}/${g.total}`])) : '<div class="empty-state">لا توجد درجات مسجلة.</div>';
  $("#teacher-materials").innerHTML = materials.length ? materials.map(m => `<div class="data-row"><div><b>${esc(m.title)}</b><small>${esc(m.groups?.name || "")}</small></div><a href="${esc(m.file_url)}" target="_blank" rel="noopener">فتح ↗</a></div>`).join("") : '<div class="empty-state">لا توجد ملفات مضافة.</div>';
  $("#teacher-payments").innerHTML = payments.length ? table(["الطالب", "المجموعة", "المبلغ", "التاريخ"], payments.map(p => [esc(p.profiles?.name || "—"), esc(p.groups?.name || "—"), money(p.amount), formatDate(p.paid_at)])) : '<div class="empty-state">لا توجد مدفوعات مسجلة.</div>';

  function updateGroupStudents(groupId, selectIds) {
    const ids = teacherStudents.filter(x => x.group_id === groupId);
    for (const id of selectIds) { const el = $(id); if (el) el.innerHTML = '<option value="">اختار الطالب</option>' + ids.map(x => `<option value="${x.student_id}">${esc(x.profiles?.name || x.profiles?.email || "طالب")}</option>`).join(""); }
  }
  for (const id of ["#attendance-group", "#grade-group", "#payment-group", "#xp-group"]) $(id)?.addEventListener("change", e => updateGroupStudents(e.target.value, id === "#grade-group" ? ["#grade-student"] : id === "#payment-group" ? ["#payment-student"] : id === "#xp-group" ? ["#xp-student"] : []));
  $("#attendance-group").addEventListener("change", () => { const rows = sessions.filter(s => s.group_id === $("#attendance-group").value); $("#attendance-session").innerHTML = '<option value="">اختار الحصة</option>' + rows.map(s => `<option value="${s.id}">${formatDate(s.date)} - ${esc(s.topic || "حصة")}</option>`).join(""); });

  $("#group-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.from("groups").insert({ name: $("#group-name").value, grade: $("#group-grade").value, price: Number($("#group-price").value), schedule: $("#group-schedule").value, teacher_id: ctx.user.id }); if (error) { toast(error.message); return; } toast("تم إنشاء المجموعة"); location.reload(); });
  $("#add-student-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.rpc("add_student_to_group", { p_email: $("#add-student-email").value.trim(), p_group_id: $("#add-student-group").value }); if (error) { toast(error.message); return; } toast("تم إضافة الطالب للمجموعة"); location.reload(); });
  $("#session-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.from("sessions").insert({ group_id: $("#session-group").value, date: $("#session-date").value, topic: $("#session-topic").value }); if (error) { toast(error.message); return; } toast("تمت إضافة الحصة"); location.reload(); });
  $("#xp-form").addEventListener("submit", async e => { e.preventDefault(); const form = e.currentTarget; const { error } = await sb.rpc("award_student_xp", { p_student_id: $("#xp-student").value, p_group_id: $("#xp-group").value, p_xp: Number($("#xp-value").value), p_reason: $("#xp-reason").value }); if (error) { toast(friendlyError(error)); return; } toast("تم منح نقاط المنافسة"); form.reset(); });
  $("#attendance-form").addEventListener("submit", async e => { e.preventDefault(); const sid = $("#attendance-session").value; if (!sid) { toast("اختار الحصة أولاً"); return; } const { data: roster, error } = await sb.from("enrollments").select("student_id,profiles(name)").eq("group_id", $("#attendance-group").value); if (error) { toast(error.message); return; } const { data: old } = await sb.from("attendance").select("student_id,status").eq("session_id", sid); renderRoster(roster || [], old || [], sid, ctx); });
  $("#grade-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.from("grades").insert({ group_id: $("#grade-group").value, student_id: $("#grade-student").value, title: $("#grade-title").value, score: Number($("#grade-score").value), total: Number($("#grade-total").value), created_by: ctx.user.id }); if (error) { toast(error.message); return; } toast("تم حفظ الدرجة"); location.reload(); });
  $("#material-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.from("materials").insert({ group_id: $("#material-group").value, title: $("#material-title").value, file_url: $("#material-url").value, visible_to_students: $("#material-visible").checked, uploaded_by: ctx.user.id }); if (error) { toast(error.message); return; } toast("تمت إضافة الملف"); location.reload(); });
  $("#payment-form").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.from("payments").insert({ group_id: $("#payment-group").value, student_id: $("#payment-student").value, amount: Number($("#payment-amount").value), recorded_by: ctx.user.id }); if (error) { toast(error.message); return; } toast("تم تسجيل الدفعة"); location.reload(); });
}

function renderRoster(roster, old, sessionId, ctx) {
  const host = $("#attendance-roster");
  if (!host) return;
  const oldMap = new Map(old.map(x => [x.student_id, x.status]));
  if (!roster.length) { host.innerHTML = '<div class="empty-state">لا يوجد طلاب في المجموعة.</div>'; return; }
  host.innerHTML = `<form id="roster-form"><div class="data-list">${roster.map(x => `<div class="data-row"><b>${esc(x.profiles?.name || "طالب")}</b><select data-student="${x.student_id}"><option value="present" ${oldMap.get(x.student_id) === "present" ? "selected" : ""}>حاضر</option><option value="absent" ${oldMap.get(x.student_id) === "absent" ? "selected" : ""}>غائب</option><option value="late" ${oldMap.get(x.student_id) === "late" ? "selected" : ""}>متأخر</option></select></div>`).join("")}</div><button class="btn btn-gold" style="margin-top:14px">حفظ الحضور</button></form>`;
  $("#roster-form").addEventListener("submit", async ev => {
    ev.preventDefault();
    const records = $$("#roster-form select").map(s => ({ session_id: sessionId, student_id: s.dataset.student, status: s.value, marked_by: ctx.user.id }));
    const { error } = await sb.from("attendance").upsert(records, { onConflict: "session_id,student_id" });
    toast(error ? error.message : "تم حفظ الحضور");
  });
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
  bar.innerHTML = tabs.map((t, i) => `<button class="tab${i === 0 ? " active" : ""}" data-shell-tab="${t.role}">${esc(t.label)}</button>`).join("");
  const note = $("#shell-note");
  if (tabs.length > 1 && note) { note.hidden = false; note.textContent = "عندك أكتر من دور: بتنقل بين الواجهات من التابات فوق."; }

  const frames = {};
  const show = role => {
    const t = tabs.find(x => x.role === role) || tabs[0];
    if (!frames[t.role]) {
      const frame = document.createElement("iframe");
      frame.className = "shell-frame";
      frame.title = t.label;
      frame.src = t.page;
      const wrap = document.createElement("div");
      wrap.className = "shell-panel";
      wrap.dataset.shellPanel = t.role;
      wrap.appendChild(frame);
      host.appendChild(wrap);
      frames[t.role] = { wrap, frame };
      frame.addEventListener("load", () => sizeFrame(frame));
    }
    Object.entries(frames).forEach(([role2, f]) => f.wrap.classList.toggle("active", role2 === t.role));
    $$("#shell-tabs .tab").forEach(b => b.classList.toggle("active", b.dataset.shellTab === t.role));
    history.replaceState(null, "", `${SHELL}?tab=${encodeURIComponent(t.role)}`);
    if (frames[t.role]) sizeFrame(frames[t.role].frame);
  };
  function sizeFrame(frame) {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      const h = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
      if (h > 200) frame.style.height = `${h + 8}px`;
    } catch (e) { /* مش مشكلة: بنسيب الارتفاع الافتراضي */ }
  }
  bar.addEventListener("click", e => {
    const btn = e.target.closest("[data-shell-tab]");
    if (!btn) return;
    show(btn.dataset.shellTab);
  });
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
    sessions = sRes.data || []; attendance = aRes.data || []; grades = gRes.data || []; payments = pRes.data || [];
  }

  const present = attendance.filter(x => x.status === "present").length;
  const rate = $("#child-attendance-rate"); if (rate) rate.textContent = attendance.length ? `${Math.round(present / attendance.length * 100)}%` : "—";
  const latest = $("#child-latest-grade"); if (latest) latest.textContent = grades[0] ? `${grades[0].score}/${grades[0].total}` : "—";
  const latestLabel = $("#child-latest-grade-label"); if (latestLabel) latestLabel.textContent = grades[0]?.title || "مفيش درجات بعد";

  const sHost = $("#child-sessions");
  if (sHost) sHost.innerHTML = sessions.length ? sessions.map(s => `<div class="data-row"><div><b>${esc(s.topic || "حصة")}</b><small>${formatDate(s.date)}</small></div></div>`).join("") : '<div class="empty-state">مفيش حصص قادمة مسجلة.</div>';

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

function attLabel(status) {
  return ({ present: "حاضر", absent: "غائب", late: "متأخر" })[status] || "—";
}

/* ---------- لوحة السكرتارية ---------- */
let staffGroups = [], staffStudents = [], staffEnrollments = [], staffSessions = [];
async function initSecretary() {
  const ctx = await requireRole("secretary", "teacher");
  if (!ctx) return;
  commonDash(ctx);
  initTabs();
  initModals();
  if ($("#open-enroll")) $("#open-enroll").onclick = () => $("#enroll-modal").classList.add("open");

  const [gRes, pRes, eRes, sRes, payRes] = await Promise.all([
    sb.from("groups").select("id,name,grade,schedule,price").order("created_at", { ascending: false }),
    sb.from("profiles").select("id,name,phone,email").eq("role", "student").order("name"),
    sb.from("enrollments").select("id,student_id,group_id,created_at,profiles(name,phone),groups(name)").order("created_at", { ascending: false }).limit(300),
    sb.from("sessions").select("id,group_id,date,topic").order("date", { ascending: false }).limit(300),
    sb.from("payments").select("amount,paid_at,profiles(name),groups(name)").order("paid_at", { ascending: false }).limit(100)
  ]);
  if (gRes.error) { toast(friendlyError(gRes.error)); return; }
  staffGroups = gRes.data || [];
  staffStudents = pRes.data || [];
  staffEnrollments = eRes.data || [];
  staffSessions = sRes.data || [];
  const payments = payRes.data || [];
  if (pRes.error || eRes.error) toast(friendlyError(pRes.error || eRes.error));

  $("#count-groups").textContent = staffGroups.length;
  $("#count-students").textContent = staffStudents.length;
  const monthKey = new Date().toISOString().slice(0, 7);
  $("#count-sessions").textContent = staffSessions.filter(s => String(s.date || "").slice(0, 7) === monthKey).length;
  $("#count-payments").textContent = money(payments.filter(p => String(p.paid_at || "").slice(0, 7) === monthKey).reduce((a, p) => a + Number(p.amount || 0), 0));

  fillSelect($("#enroll-group"), staffGroups);
  fillSelect($("#enroll-student"), staffStudents, "اختار الطالب", x => x.name || x.email);
  fillSelect($("#attendance-group"), staffGroups);
  fillSelect($("#session-group"), staffGroups);
  fillSelect($("#payment-group"), staffGroups);

  renderStaffEnrollments("");
  $("#student-search")?.addEventListener("input", e => renderStaffEnrollments(e.target.value.trim()));

  const payHost = $("#staff-payments");
  if (payHost) payHost.innerHTML = payments.length ? table(["الطالب", "المجموعة", "المبلغ", "التاريخ"], payments.map(p => [esc(p.profiles?.name || "—"), esc(p.groups?.name || "—"), money(p.amount), formatDate(p.paid_at)])) : '<div class="empty-state">لا توجد مدفوعات مسجلة.</div>';

  function fillGroupStudents(groupId) {
    const rows = staffEnrollments.filter(x => x.group_id === groupId);
    const sel = $("#payment-student");
    if (!sel) return;
    sel.innerHTML = '<option value="">اختار الطالب</option>' + rows.map(x => `<option value="${x.student_id}">${esc(x.profiles?.name || "طالب")}</option>`).join("");
  }
  $("#payment-group")?.addEventListener("change", e => fillGroupStudents(e.target.value));

  const refreshSessions = () => {
    const rows = staffSessions.filter(s => s.group_id === $("#attendance-group").value);
    $("#attendance-session").innerHTML = '<option value="">اختار الحصة</option>' + rows.map(s => `<option value="${s.id}">${formatDate(s.date)} - ${esc(s.topic || "حصة")}</option>`).join("");
  };
  $("#attendance-group")?.addEventListener("change", refreshSessions);

  $("#attendance-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const sid = $("#attendance-session").value, gid = $("#attendance-group").value;
    if (!sid) { toast("اختار الحصة الأول"); return; }
    const roster = staffEnrollments.filter(x => x.group_id === gid).map(x => ({ student_id: x.student_id, profiles: x.profiles }));
    const { data: old, error } = await sb.from("attendance").select("student_id,status").eq("session_id", sid);
    if (error) { toast(error.message); return; }
    renderRoster(roster, old || [], sid, ctx);
  });

  $("#enroll-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const studentId = $("#enroll-student").value, groupId = $("#enroll-group").value;
    if (!studentId || !groupId) { toast("اختار الطالب والمجموعة"); return; }
    const { error } = await sb.from("enrollments").insert({ student_id: studentId, group_id: groupId });
    if (error) { toast(error.code === "23505" ? "الطالب مسجل في المجموعة دي بالفعل." : error.message); return; }
    toast("تم تسجيل الطالب في المجموعة");
    setTimeout(() => location.reload(), 700);
  });

  $("#session-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const { error } = await sb.from("sessions").insert({ group_id: $("#session-group").value, date: $("#session-date").value, topic: $("#session-topic").value });
    if (error) { toast(error.message); return; }
    toast("تمت إضافة الحصة");
    setTimeout(() => location.reload(), 700);
  });

  $("#payment-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const studentId = $("#payment-student").value;
    if (!studentId) { toast("اختار الطالب الأول"); return; }
    const { error } = await sb.from("payments").insert({ group_id: $("#payment-group").value, student_id: studentId, amount: Number($("#payment-amount").value), recorded_by: ctx.user.id });
    if (error) { toast(error.message); return; }
    toast("تم تسجيل الدفعة");
    setTimeout(() => location.reload(), 700);
  });

  /* ---------- أولياء الأمور ---------- */
  const [plRes, linkRes] = await Promise.all([
    sb.from("profiles").select("id,name,email,phone").eq("role", "parent").order("name"),
    sb.from("parent_students").select("id,parent_id,student_id,relation,created_at").order("created_at", { ascending: false })
  ]);
  const staffParents = plRes.data || [];
  const parentLinks = linkRes.data || [];
  if (plRes.error) toast(friendlyError(plRes.error));
  if (linkRes.error) toast(friendlyError(linkRes.error));
  fillSelect($("#parent-student"), staffStudents, "اختار الطالب", x => x.name || x.email);

  const host = $("#staff-parents");
  if (host) {
    if (!parentLinks.length) host.innerHTML = '<div class="empty-state">مفيش أولياء أمور مربوطين لسه.</div>';
    else {
      host.innerHTML = table(["ولي الأمر", "الطالب", "القرابة", "تاريخ الربط", ""], parentLinks.map(l => {
        const par = staffParents.find(x => x.id === l.parent_id) || {};
        const st = staffStudents.find(x => x.id === l.student_id) || {};
        return [esc(par.name || par.email || "—"), esc(st.name || "—"), esc(l.relation || "—"), formatDate(l.created_at), `<button class="btn btn-ghost btn-sm" data-unlink="${l.id}">فك الربط</button>`];
      }));
      $$("#staff-parents [data-unlink]").forEach(b => b.onclick = async () => {
        const { error } = await sb.from("parent_students").delete().eq("id", b.dataset.unlink);
        if (error) { toast(friendlyError(error)); return; }
        toast("تم فك الربط");
        setTimeout(() => location.reload(), 600);
      });
    }
  }

  $("#parent-link-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const studentId = $("#parent-student").value, email = $("#parent-email").value.trim();
    if (!studentId || !email) { toast("اختار الطالب واكتب بريد ولي الأمر"); return; }
    const { error } = await sb.rpc("link_parent", { p_email: email, p_student_id: studentId, p_relation: $("#parent-relation").value.trim() || null });
    if (error) { toast(friendlyError(error)); return; }
    toast("تم ربط ولي الأمر بالطالب");
    setTimeout(() => location.reload(), 700);
  });
}

function renderStaffEnrollments(query) {
  const host = $("#staff-enrollments");
  if (!host) return;
  const q = (query || "").toLowerCase();
  const rows = staffEnrollments.filter(x => {
    if (!q) return true;
    const name = (x.profiles?.name || "").toLowerCase();
    const phone = (x.profiles?.phone || "").toLowerCase();
    const group = (x.groups?.name || "").toLowerCase();
    return name.includes(q) || phone.includes(q) || group.includes(q);
  });
  host.innerHTML = rows.length ? table(["الطالب", "الموبايل", "المجموعة", "تاريخ التسجيل"], rows.map(x => [esc(x.profiles?.name || "—"), esc(x.profiles?.phone || "—"), esc(x.groups?.name || "—"), formatDate(x.created_at)])) : '<div class="empty-state">مفيش نتائج.</div>';
}

/* ---------- التشغيل ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
  $(".menu-toggle")?.addEventListener("click", () => $("nav")?.classList.toggle("open"));
  if (window.self !== window.top) document.body.classList.add("embedded");
  const page = document.body.dataset.page;
  if (page === "home") loadPublicGroups();
  if (page === "register") initRegister();
  if (page === "login") initLogin();
  if (page === "student") initStudent();
  if (page === "teacher") initTeacher();
  if (page === "secretary") initSecretary();
  if (page === "parent") initParent();
  if (page === "app") initShell();
});
