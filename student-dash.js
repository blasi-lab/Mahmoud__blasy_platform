/* ============================================================
   لوحة الطالب — النسخة الكاملة (f855923)
   ملف مستقل بيتحمّل على student.html بس، عشان باقي المنصة تفضل
   على نسخة ed4fd3e زي ما هي.
   ============================================================ */
(function () {
  const AR_NUM = "ar-EG-u-nu-latn";
  const AR_DATE = { year: "numeric", month: "short", day: "numeric" };

  /* تواريخ بأرقام لاتينية وأسماء شهور عربية */
  function formatDate(v) { if (!v) return "—"; return new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString(AR_NUM, AR_DATE); }
  function formatDay(v) { if (!v) return "—"; return new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString(AR_NUM, { weekday: "long", day: "numeric", month: "long" }); }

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

async function initStudent() {
  const ctx = await requireRole("student");
  if (!ctx) return;
  commonDash(ctx);
  /* التاريخ في الهيدر بأرقام لاتينية زي باقي اللوحة */
  const todayChip = document.getElementById("today-date");
  if (todayChip) todayChip.textContent = new Date().toLocaleDateString(AR_NUM, { weekday: "long", day: "numeric", month: "long" });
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

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page === "student") initStudent();
  });
})();
