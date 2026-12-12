/* =====================================================================
   جداولي وخططي — Tasks-Tables
   ===================================================================== */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let S = { tables: [], view: "cards", dark: false },
  cur = null,
  sel = null,
  hist = { p: [], f: [] },
  PRE = false;
try {
  Object.assign(S, JSON.parse(localStorage.getItem("jdwl") || "{}"));
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem("jdwl", JSON.stringify(S));
  } catch (e) {}
};
const T = () => S.tables.find((t) => t.id === cur);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const cells = (R, C) =>
  Array.from({ length: R }, () =>
    Array.from({ length: C }, () => ({ v: "", x: "" })),
  );
const LOC = (t) =>
  t == "h"
    ? "ar-SA-u-ca-islamic-umalqura-nu-latn"
    : "ar-SA-u-ca-gregory-nu-latn";
const fd = (d, t, o) => new Intl.DateTimeFormat(LOC(t), o).format(d);
const toast = (m) => {
  const e = $("#toast");
  e.textContent = m;
  e.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove("on"), 2400);
};
function ask(m, y = "نعم") {
  return new Promise((r) => {
    $("#ovt").textContent = m;
    $("#ovy").textContent = y;
    $("#ov").classList.add("on");
    const f = (v) => {
      $("#ov").classList.remove("on");
      $("#ovy").onclick = $("#ovn").onclick = null;
      r(v);
    };
    $("#ovy").onclick = () => f(1);
    $("#ovn").onclick = () => f(0);
  });
}
const iso = (d) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
const today = () => iso(new Date());
const closeOvl = () => $$(".ovl.on").forEach((m) => m.classList.remove("on"));

/* ---------- الأرقام ---------- */
function normNum(s) {
  s = String(s ?? "")
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776)
    .replace(/[٫,،]/g, ".")
    .replace(/[^0-9.]/g, "");
  const i = s.indexOf(".");
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
  return s;
}
const numOf = (x) => {
  const s = normNum(x.x);
  return s === "" || s === "." ? null : parseFloat(s);
};
const fmtN = (n) => String(Math.round(n * 100) / 100);

/* ---------- بيانات ---------- */
const GC0 = {
  dr: "#991b1b",
  rd: "#d64545",
  lr: "#f4a6a6",
  lg: "#86d49f",
  gr: "#2e9e5b",
  dg: "#14683a",
};
function newT() {
  return {
    id: "t" + Date.now() + Math.random().toString(36).slice(2, 5),
    title: "جدول جديد",
    created: Date.now(),
    done: false,
    auto: true,
    rows: 8,
    cols: 6,
    cells: cells(8, 6),
    fmt: {
      head: "#1f6f8b",
      ok: "#2e9e5b",
      no: "#d64545",
      font: "Cairo",
      size: 16,
      bw: 1,
      gc: { ...GC0 },
    },
    cal: { start: today(), type: "g", step: "day", axis: "col" },
  };
}
const isTx = (t, r, c) => {
  const x = t.cells[r][c];
  return r == 0 || c == 0 || x.rs > 1 || x.cs > 1;
};

/* الأهداف: تُخزَّن على خلية عنوان الصف (عمود 0) أو عنوان العمود (صف 0) */
const goalOK = (t, g) => t.cal.ap !== (g == "r" ? "col" : "row");
function lineGoal(t, g, i) {
  if (!goalOK(t, g)) return null;
  const x = g == "r" ? t.cells[i][0] : t.cells[0][i];
  return x && x.g && !(x.rs > 1 || x.cs > 1) ? x.g : null;
}
function effGoal(t, r, c) {
  if (r < 1 || c < 1) return null;
  const x = t.cells[r][c];
  if (x.h || x.rs > 1 || x.cs > 1) return null;
  const gr = lineGoal(t, "r", r),
    gc = lineGoal(t, "c", c);
  if (gr && gc) return x.gs == "c" ? { ...gc, src: "c" } : { ...gr, src: "r" };
  if (gr) return { ...gr, src: "r" };
  if (gc) return { ...gc, src: "c" };
  return null;
}
/* نوع الخلية: h مخفية | tx عنوان/نص | num رقمية بهدف | text كتابة | mark علامات */
function kind(t, r, c) {
  const x = t.cells[r][c];
  if (x.h) return "h";
  if (isTx(t, r, c)) return "tx";
  if (x.k) return x.k == "text" ? "text" : "mark";
  if (effGoal(t, r, c)) return "num";
  return t.mode == "text" ? "text" : "mark";
}
const isDc = (t, r, c) => kind(t, r, c) == "mark";
/* حالة الخلية الرقمية: اللون والرمز وموضعه (a فوق الرقم، s بجانبه) */
function gState(g, v) {
  if (v === null) return { cls: "", gl: "", pos: "" };
  if (g.d == "down") {
    if (v === 0) return { cls: "g-dg", gl: "↑", pos: "a" };
    if (v < g.n) return { cls: "g-lg", gl: "↑", pos: "a" };
    if (v === g.n) return { cls: "g-lr", gl: "=", pos: "s" };
    return { cls: "g-dr", gl: "✗", pos: "s" };
  }
  if (v === 0) return { cls: "g-dr", gl: "✗", pos: "s" };
  if (v < g.n) return { cls: "g-rd", gl: "↓", pos: "a" };
  if (v === g.n) return { cls: "g-gr", gl: "✓", pos: "s" };
  return { cls: "g-dg", gl: "↑", pos: "a" };
}
const goalTxt = (g) =>
  fmtN(g.n) + (g.u ? " " + g.u : "") + (g.d == "down" ? " ↓" : " ↑");
/* معلومات الخلية للإحصاء: st حالة صارمة، f نسبة دقيقة */
function cellInfo(t, r, c) {
  const k = kind(t, r, c),
    x = t.cells[r][c];
  if (k == "mark")
    return {
      st: x.v == "ok" ? "ok" : x.v == "no" ? "no" : "",
      f: x.v == "ok" ? 1 : 0,
    };
  if (k == "num") {
    const g = effGoal(t, r, c),
      v = numOf(x);
    if (v === null) return { st: "", f: 0 };
    return g.d == "down"
      ? { st: v < g.n ? "ok" : "no", f: Math.max(0, 1 - v / g.n) }
      : { st: v >= g.n ? "ok" : "no", f: v / g.n };
  }
  return null;
}
function stat(t, list) {
  let o = 0,
    n = 0,
    no = 0,
    sf = 0;
  list.forEach(([r, c]) => {
    const i = cellInfo(t, r, c);
    if (!i) return;
    n++;
    if (i.st == "ok") o++;
    if (i.st == "no") no++;
    sf += i.f;
  });
  return {
    o,
    n,
    no,
    sf,
    fl: o + no,
    p: n ? Math.round((o / n) * 100) : 0,
    pp: n ? Math.round((sf / n) * 100) : 0,
  };
}
const all = (t) => {
  const l = [];
  for (let r = 1; r < t.rows; r++)
    for (let c = 1; c < t.cols; c++) l.push([r, c]);
  return l;
};
const lineList = (t, g, i) => {
  const l = [];
  if (g == "r") for (let c = 1; c < t.cols; c++) l.push([i, c]);
  else for (let r = 1; r < t.rows; r++) l.push([r, i]);
  return l;
};
/* خلية الإنجاز لكل صف/عمود: للخط الرقمي «المجموع / المطلوب» وتحته النسبة */
function statHTML(t, g, i) {
  const list = lineList(t, g, i),
    gl = lineGoal(t, g, i);
  if (gl) {
    let k = 0,
      sum = 0;
    list.forEach(([r, c]) => {
      const e = effGoal(t, r, c);
      if (e && e.src == g && kind(t, r, c) == "num") {
        k++;
        sum += numOf(t.cells[r][c]) || 0;
      }
    });
    if (k) {
      const tot = gl.n * k,
        p = Math.round((sum / tot) * 100),
        good = gl.d == "down" ? p < 100 : p >= 100;
      return `<b>${fmtN(sum)} / ${fmtN(tot)}</b><small class="${good ? "sg" : "sr"}">${p}٪</small>`;
    }
  }
  const s = stat(t, list);
  return s.n ? s.p + "٪" : "—";
}
const prog = (t) => stat(t, all(t)).p;
const progTxt = (t) => {
  const s = stat(t, all(t));
  return s.n ? s.p + "٪ إنجاز" : "بدون علامات";
};
const clearData = (t) =>
  t.cells.forEach((row, r) =>
    row.forEach((x, c) => {
      x.v = "";
      if (r > 0 && c > 0 && !(x.rs > 1 || x.cs > 1)) x.x = "";
    }),
  );
function unmerge(t, r, c) {
  const x = t.cells[r][c];
  if (!x.rs) return;
  for (let i = r; i < r + x.rs; i++)
    for (let j = c; j < c + x.cs; j++)
      if (t.cells[i] && t.cells[i][j]) t.cells[i][j].h = false;
  x.rs = x.cs = 0;
}
function resize(t, R, C) {
  for (let r = 0; r < t.rows; r++)
    for (let c = 0; c < t.cols; c++) {
      const x = t.cells[r][c];
      if (x.rs && (r + x.rs > R || c + x.cs > C)) unmerge(t, r, c);
    }
  t.cells = Array.from({ length: R }, (_, r) =>
    Array.from(
      { length: C },
      (_, c) => (t.cells[r] && t.cells[r][c]) || { v: "", x: "" },
    ),
  );
  t.rows = R;
  t.cols = C;
}
/* تاريخ */
const hDay = (d) =>
  +new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
    day: "numeric",
  }).format(d);
const addD = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
function gen(start, step, type, n) {
  let d = new Date(start + "T12:00:00");
  const out = [];
  if (step == "work") while ([5, 6].includes(d.getDay())) d = addD(d, 1);
  const s0 = new Date(d),
    tg = hDay(d);
  for (let i = 0; i < n; i++) {
    out.push(new Date(d));
    if (step == "day") d = addD(d, 1);
    else if (step == "week") d = addD(d, 7);
    else if (step == "work") {
      do d = addD(d, 1);
      while ([5, 6].includes(d.getDay()));
    } else if (type == "g")
      d = new Date(
        s0.getFullYear(),
        s0.getMonth() + i + 1,
        Math.min(s0.getDate(), 28),
        12,
      );
    else {
      let e = addD(d, 27),
        k = 0;
      while (hDay(e) != tg && k < 6) {
        e = addD(e, 1);
        k++;
      }
      d = e;
    }
  }
  return out;
}
const dopt = (step) =>
  step == "month"
    ? { month: "long", year: "numeric" }
    : step == "week"
      ? { day: "numeric", month: "short", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "short" };
const todayIdx = (t) =>
  t.cal.ap && t.cal.iso ? t.cal.iso.indexOf(today()) : -1;
const isToday = (t, ti, r, c) =>
  ti >= 0 && (t.cal.ap == "col" ? r == ti + 1 : t.cal.ap == "row" ? c == ti + 1 : false);

/* ---------- قوالب الجداول الجاهزة ---------- */
const TPL = {
  habits: {
    title: "عادات يومية",
    cols: ["صلاة الفجر", "قراءة", "رياضة", "شرب الماء", "نوم مبكر"],
  },
  study: {
    title: "خطة دراسة",
    cols: [
      ["قراءة", "صفحة", 20, "up"],
      ["مراجعة", "دقيقة", 45, "up"],
      ["حل تمارين", "تمرين", 10, "up"],
    ],
  },
  fitness: {
    title: "متابعة رياضة",
    cols: [
      ["الخطوات", "خطوة", 8000, "up"],
      ["الماء", "كوب", 8, "up"],
      ["التمرين", "دقيقة", 30, "up"],
      ["الحلويات", "قطعة", 2, "down"],
    ],
  },
};
function fromTpl(k) {
  const p = TPL[k],
    t = newT();
  t.title = p.title;
  t.rows = 8;
  t.cols = p.cols.length + 1;
  t.cells = cells(t.rows, t.cols);
  p.cols.forEach((n, i) => {
    const x = t.cells[0][i + 1];
    if (Array.isArray(n)) {
      x.x = n[0];
      x.g = { n: n[2], u: n[1], d: n[3] };
    } else x.x = n;
  });
  const ds = gen(today(), "day", "g", 7);
  ds.forEach((d, i) => {
    t.cells[i + 1][0].x = fd(d, "g", dopt("day"));
  });
  t.cal.axis = "col";
  t.cal.ap = "col";
  t.cal.iso = ds.map(iso);
  return t;
}

/* ---------- تاريخ التعديلات ---------- */
function ph() {
  hist.p.push(JSON.stringify(T()));
  if (hist.p.length > 100) hist.p.shift();
  hist.f = [];
  btns();
}
function rep(j) {
  const i = S.tables.findIndex((t) => t.id === cur);
  S.tables[i] = JSON.parse(j);
  sel = null;
  save();
  fill();
  renderGrid();
  hdr();
  btns();
  if ($("#pC").classList.contains("in")) chart();
}
const undo = () => {
  if (hist.p.length) {
    hist.f.push(JSON.stringify(T()));
    rep(hist.p.pop());
  }
};
const redo = () => {
  if (hist.f.length) {
    hist.p.push(JSON.stringify(T()));
    rep(hist.f.pop());
  }
};
const btns = () => {
  $("#un").disabled = !hist.p.length;
  $("#rd").disabled = !hist.f.length;
};
const capUI = () => $("#cap").classList.toggle("d", !!T().done);
/* اكتمال تلقائي: عند تحقق كل الخلايا يصير الجدول «مكتمل» */
function party() {
  const f = document.createElement("div"),
    cols = ["#f5b82e", "#2563eb", "#2e9e5b", "#d64545", "#a855f7", "#06b6d4"];
  f.className = "confetti";
  let h = "";
  for (let i = 0; i < 48; i++)
    h += `<i style="left:${Math.random() * 100}%;background:${cols[i % 6]};animation-delay:${Math.random() * 0.6}s;animation-duration:${1.6 + Math.random() * 1.2}s"></i>`;
  f.innerHTML = h;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 3400);
}
function autoCheck(t) {
  if (t.auto === false) return;
  const s = stat(t, all(t)),
    comp = s.n > 0 && s.o === s.n;
  if (comp && !t.ac) {
    t.ac = true;
    if (!t.done) {
      t.done = true;
      t.ad = true;
      party();
      toast("🎉 اكتمل الجدول!");
    }
  } else if (!comp && t.ac) {
    t.ac = false;
    if (t.ad && t.done) {
      t.done = false;
      t.ad = false;
    }
  }
}
function mut(fn) {
  ph();
  fn(T());
  autoCheck(T());
  save();
  renderGrid();
  capUI();
}
/* بعد تعديل نص/رقم داخل خلية دون إعادة رسم الجدول */
function afterEdit() {
  autoCheck(T());
  save();
  updStats();
  updStreak();
  capUI();
}
function updStats() {
  const t = T();
  $$("#grid td[data-sr]").forEach(
    (td) => (td.innerHTML = statHTML(t, "r", +td.dataset.sr)),
  );
  $$("#grid td[data-sc]").forEach(
    (td) => (td.innerHTML = statHTML(t, "c", +td.dataset.sc)),
  );
}

/* ---------- المحاور والسلسلة ---------- */
const hdrTxt = (t, g, i) => {
  const x = g == "r" ? t.cells[i][0] : t.cells[0][i];
  return (x.x || "").trim() || (g == "r" ? "صف " : "عمود ") + i;
};
function axes(t) {
  if (t.cal.ap == "col") return { hasCal: true, ser: "r", tk: ["c"] };
  if (t.cal.ap == "row") return { hasCal: true, ser: "c", tk: ["r"] };
  let rg = 0,
    cg = 0;
  for (let r = 1; r < t.rows; r++) if (lineGoal(t, "r", r)) rg++;
  for (let c = 1; c < t.cols; c++) if (lineGoal(t, "c", c)) cg++;
  return { hasCal: false, ser: cg > 0 && rg == 0 ? "r" : "c", tk: ["r", "c"] };
}
function tasksOf(t) {
  const ax = axes(t),
    out = [];
  ax.tk.forEach((g) => {
    const n = g == "r" ? t.rows : t.cols;
    for (let i = 1; i < n; i++) {
      const x = g == "r" ? t.cells[i][0] : t.cells[0][i];
      if (x.h) continue;
      const goal = lineGoal(t, g, i);
      if (!goal && !(x.x || "").trim()) continue;
      out.push({ g, i, label: hdrTxt(t, g, i), goal });
    }
  });
  return out;
}
function runBack(comp, end) {
  let c = 0;
  for (let i = end; i >= 1 && comp[i]; i--) c++;
  return c;
}
function streakNum(t) {
  const ax = axes(t),
    n = (ax.ser == "r" ? t.rows : t.cols) - 1;
  if (n < 1) return 0;
  const comp = [],
    fil = [];
  for (let i = 1; i <= n; i++) {
    const s = stat(t, lineList(t, ax.ser, i));
    comp[i] = s.n > 0 && s.o === s.n;
    fil[i] = s.fl > 0;
  }
  let end = -1;
  const k = t.cal.ap && t.cal.iso ? t.cal.iso.indexOf(today()) : -1;
  if (k >= 0 && k + 1 <= n) end = comp[k + 1] ? k + 1 : k;
  else
    for (let i = n; i >= 1; i--)
      if (fil[i]) {
        end = i;
        break;
      }
  return end < 1 ? 0 : runBack(comp, end);
}
function streakLine(t, g, i) {
  const ax = axes(t),
    list = lineList(t, g, i),
    comp = [],
    fil = [];
  list.forEach(([r, c], j) => {
    const inf = cellInfo(t, r, c);
    comp[j + 1] = !!inf && inf.st == "ok";
    fil[j + 1] = !!inf && !!inf.st;
  });
  const n = list.length,
    along = g == "r" ? "c" : "r";
  let end = -1;
  const k =
    ax.hasCal && along == ax.ser && t.cal.iso ? t.cal.iso.indexOf(today()) : -1;
  if (k >= 0 && k + 1 <= n) end = comp[k + 1] ? k + 1 : k;
  else
    for (let j = n; j >= 1; j--)
      if (fil[j]) {
        end = j;
        break;
      }
  return end < 1 ? 0 : runBack(comp, end);
}
function updStreak() {
  const el = $("#strk");
  if (!el || !T()) return;
  const n = streakNum(T());
  el.textContent = n > 0 ? "🔥 " + n + " متتالية" : "";
  el.classList.toggle("on", n > 0);
}

/* ---------- الرئيسية ---------- */
function home() {
  const g = $("#cards");
  g.className = "grid" + (S.view == "list" ? " list" : "");
  $("#vw").textContent = S.view == "list" ? "▦ كروت" : "☰ أسطر";
  if (!S.tables.length) {
    g.innerHTML =
      '<div class="empty"><div style="font-size:60px">🗂</div><p>لا توجد جداول بعد. ابدأ بإنشاء أول جدول.</p></div>';
    return;
  }
  g.innerHTML = S.tables
    .map(
      (
        t,
        i,
      ) => `<div class="card" draggable="true" data-id="${t.id}" style="animation-delay:${i * 40}ms">
 <div class="top"><span class="pill ${t.done ? "d" : "w"}">${t.done ? "مكتمل" : "قيد العمل"}</span><button class="x" data-del="${t.id}" title="حذف">✕</button></div>
 <div><h3>${esc(t.title) || "بدون عنوان"}</h3><div class="meta">${fd(new Date(t.created), "g", { day: "numeric", month: "long", year: "numeric" })} · ${t.rows}×${t.cols}</div></div>
 <div><div class="pb"><i style="width:${prog(t)}%"></i></div><div class="meta" style="margin-top:6px">${progTxt(t)}</div></div></div>`,
    )
    .join("");
}
let dragId = null;
$("#cards").addEventListener("click", async (e) => {
  const x = e.target.closest("[data-del]");
  if (x) {
    e.stopPropagation();
    if (await ask("حذف هذا الجدول نهائياً؟", "حذف")) {
      S.tables = S.tables.filter((t) => t.id != x.dataset.del);
      save();
      home();
    }
    return;
  }
  const c = e.target.closest(".card");
  if (c) open(c.dataset.id);
});
$("#cards").addEventListener("dragstart", (e) => {
  const c = e.target.closest(".card");
  if (c) {
    dragId = c.dataset.id;
    c.classList.add("drag");
    e.dataTransfer.effectAllowed = "move";
  }
});
$("#cards").addEventListener("dragover", (e) => {
  e.preventDefault();
  const c = e.target.closest(".card");
  if (!c || !dragId || c.dataset.id == dragId) return;
  const a = S.tables.findIndex((t) => t.id == dragId),
    b = S.tables.findIndex((t) => t.id == c.dataset.id),
    m = S.tables.splice(a, 1)[0];
  S.tables.splice(b, 0, m);
  const d = $(".card.drag");
  a < b ? c.after(d) : c.before(d);
});
$("#cards").addEventListener("dragend", () => {
  dragId = null;
  save();
  home();
});
$("#nw").onclick = () => $("#tpm").classList.add("on");
$("#tpm").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tpl]");
  if (b) {
    const t = b.dataset.tpl == "blank" ? newT() : fromTpl(b.dataset.tpl);
    S.tables.unshift(t);
    save();
    $("#tpm").classList.remove("on");
    open(t.id);
  } else if (e.target.id == "tpm" || e.target.closest("[data-x]"))
    $("#tpm").classList.remove("on");
});
$("#vw").onclick = () => {
  S.view = S.view == "list" ? "cards" : "list";
  save();
  home();
};

/* ---------- فتح/إغلاق ---------- */
function scrollToday() {
  const el = $("#grid td.tdy.fc") || $("#grid td.tdy.hd");
  if (el && el.scrollIntoView)
    el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
}
function open(id) {
  cur = id;
  hist = { p: [], f: [] };
  sel = null;
  $("#pC").classList.remove("in");
  $("#pT").classList.remove("out");
  anClose();
  fill();
  renderGrid();
  hdr();
  btns();
  $("#home").classList.remove("on");
  $("#tbl").classList.add("on");
  setTimeout(scrollToday, 450);
}
function closeT() {
  $("#tbl").classList.remove("on");
  $("#home").classList.add("on");
  anClose();
  closeOvl();
  home();
  menu(0);
}
$("#hm").onclick = closeT;
function hdr() {
  const t = T();
  capUI();
  $("#ttl").textContent = t.title;
  const d = new Date(t.created);
  $("#dts").innerHTML =
    "الإنشاء: " +
    fd(d, "g", { day: "numeric", month: "long", year: "numeric" }) +
    "<br>" +
    fd(d, "h", { day: "numeric", month: "long", year: "numeric" });
}
$("#cap").onclick = () => {
  const t = T();
  t.done = !t.done;
  t.ad = false;
  save();
  capUI();
};
$("#ttl").addEventListener("keydown", (e) => {
  if (e.key == "Enter") {
    e.preventDefault();
    e.target.blur();
  }
});
$("#ttl").addEventListener("blur", (e) => {
  const t = T(),
    v = e.target.textContent.trim();
  if (t && v !== t.title) {
    ph();
    t.title = v;
    save();
  }
});
$("#sbt").onclick = () => $("#sd").classList.toggle("c");
function dark() {
  S.dark = !S.dark;
  document.body.classList.toggle("dark", S.dark);
  $("#dk1").textContent = $("#dk2").textContent = S.dark ? "☀️" : "🌙";
  save();
}
$("#dk1").onclick = $("#dk2").onclick = dark;

/* ---------- الشريط الجانبي ---------- */
const GK = [
  ["gc1", "dr"],
  ["gc2", "rd"],
  ["gc3", "lr"],
  ["gc4", "lg"],
  ["gc5", "gr"],
  ["gc6", "dg"],
];
function fill() {
  const t = T();
  $("#nr").value = t.rows;
  $("#nc").value = t.cols;
  $("#cs").value = t.cal.start;
  $("#ct").value = t.cal.type;
  $("#cst").value = t.cal.step;
  $("#cax").value = t.cal.axis;
  $("#fh").value = t.fmt.head;
  $("#fo").value = t.fmt.ok;
  $("#fn").value = t.fmt.no;
  $("#ff").value = t.fmt.font;
  $("#fz").value = t.fmt.size;
  $("#fb").value = t.fmt.bw;
  $("#nc").max = 60;
  $("#md1").classList.toggle("on", (t.mode || "mark") == "mark");
  $("#md2").classList.toggle("on", t.mode == "text");
  $("#au").checked = t.auto !== false;
  const gc = { ...GC0, ...(t.fmt.gc || {}) };
  GK.forEach(([i, k]) => ($("#" + i).value = gc[k]));
}
const cl = (v, a, b) => Math.max(a, Math.min(b, +v || a));
function dims() {
  mut((t) => resize(t, cl($("#nr").value, 2, 60), cl($("#nc").value, 2, 60)));
  fill();
}
$("#nr").onchange = $("#nc").onchange = dims;
const setMode = (m) => {
  mut((t) => {
    t.mode = m;
  });
  fill();
  toast(m == "text" ? "وضع الكتابة: أرقام ونصوص ✎" : "وضع العلامات ✓ ✗");
};
$("#md1").onclick = () => setMode("mark");
$("#md2").onclick = () => setMode("text");
$("#ar").onclick = () => {
  mut((t) => resize(t, Math.min(60, t.rows + 1), t.cols));
  fill();
};
$("#ac").onclick = () => {
  mut((t) => resize(t, t.rows, Math.min(60, t.cols + 1)));
  fill();
};
$("#dr").onclick = () => {
  mut((t) => resize(t, Math.max(2, t.rows - 1), t.cols));
  fill();
};
$("#dc").onclick = () => {
  mut((t) => resize(t, t.rows, Math.max(2, t.cols - 1)));
  fill();
};
["cs", "ct", "cst", "cax"].forEach(
  (i) =>
    ($("#" + i).onchange = () => {
      const t = T();
      Object.assign(t.cal, {
        start: $("#cs").value || today(),
        type: $("#ct").value,
        step: $("#cst").value,
        axis: $("#cax").value,
      });
      save();
    }),
);
$("#ca").onclick = async () => {
  const t = T(),
    c = t.cal,
    ax = c.axis,
    n = ax == "col" ? t.rows - 1 : t.cols - 1,
    axCell = (t, i) => (ax == "col" ? t.cells[i + 1][0] : t.cells[0][i + 1]);
  let stuff = false;
  for (let i = 0; i < n; i++) {
    const x = axCell(t, i);
    if (!x.h && (x.g || (c.ap !== ax && (x.x || "").trim()))) stuff = true;
  }
  if (
    stuff &&
    !(await ask(
      "المحور المختار فيه مهام أو أهداف مكتوبة، وسيتم مسحها لأن التقويم سيكتب التواريخ مكانها. متابعة؟",
      "متابعة",
    ))
  )
    return;
  const ds = gen(c.start || today(), c.step, c.type, n);
  mut((t) => {
    ds.forEach((d, i) => {
      const x = axCell(t, i);
      x.x = fd(d, t.cal.type, dopt(t.cal.step));
      delete x.g;
    });
    t.cal.ap = ax;
    t.cal.iso = ds.map(iso);
  });
  fill();
  toast("تم ملء التواريخ");
  setTimeout(scrollToday, 150);
};
[
  ["fh", "head"],
  ["fo", "ok"],
  ["fn", "no"],
  ["ff", "font"],
  ["fz", "size"],
  ["fb", "bw"],
].forEach(
  ([i, k]) =>
    ($("#" + i).oninput = (e) => {
      const t = T();
      t.fmt[k] = ["size", "bw"].includes(k) ? +e.target.value : e.target.value;
      save();
      applyFmt();
    }),
);
GK.forEach(
  ([i, k]) =>
    ($("#" + i).oninput = (e) => {
      const t = T();
      t.fmt.gc = { ...GC0, ...(t.fmt.gc || {}) };
      t.fmt.gc[k] = e.target.value;
      save();
      applyFmt();
    }),
);
$("#au").onchange = (e) => {
  T().auto = e.target.checked;
  save();
};
function applyFmt() {
  const f = T().fmt,
    g = $("#exp"),
    gc = { ...GC0, ...(f.gc || {}) };
  g.style.setProperty("--head", f.head);
  g.style.setProperty("--ok", f.ok);
  g.style.setProperty("--no", f.no);
  g.style.setProperty("--ff", f.font + ",sans-serif");
  g.style.setProperty("--fs", f.size + "px");
  g.style.setProperty("--bw", f.bw + "px");
  Object.keys(gc).forEach((k) => g.style.setProperty("--g" + k, gc[k]));
}

/* ---------- الجدول ---------- */
const pill = (g, i, x) =>
  `<div class="gpw"><span class="gp${x.g ? " on" : ""}" data-g="${g}" data-i="${i}">🎯${x.g ? " " + esc(goalTxt(x.g)) : ""}</span></div>`;
function numTd(t, r, c, tdy) {
  const x = t.cells[r][c],
    g = effGoal(t, r, c),
    s = normNum(x.x),
    v = s === "" || s === "." ? null : parseFloat(s),
    st = gState(g, v);
  return `<td class="gc ${st.cls}${tdy}" data-r="${r}" data-c="${c}"><span class="ga">${st.pos == "a" ? st.gl : ""}</span><div class="gw"><div class="ed" contenteditable="true" inputmode="decimal" enterkeyhint="next" spellcheck="false">${esc(s)}</div><span class="gs">${st.pos == "s" ? st.gl : ""}</span></div></td>`;
}
function renderGrid() {
  const t = T();
  applyFmt();
  $("#sub").textContent = `${t.rows} صفوف × ${t.cols} أعمدة`;
  const ti = todayIdx(t);
  let h = "<table><tbody>";
  for (let r = 0; r < t.rows; r++) {
    h += "<tr>";
    for (let c = 0; c < t.cols; c++) {
      const x = t.cells[r][c],
        k = kind(t, r, c);
      if (k == "h") continue;
      const sp =
          (x.rs > 1 ? ` rowspan="${x.rs}"` : "") +
          (x.cs > 1 ? ` colspan="${x.cs}"` : ""),
        td = isToday(t, ti, r, c) ? " tdy" : "";
      if (k == "tx") {
        const hr = c == 0 && r > 0 && !(x.rs > 1),
          hc = r == 0 && c > 0 && !(x.cs > 1),
          gp = hc
            ? `<span class="grip cg${lockedLine(t, "c") ? " lk" : ""}" data-g="c" data-i="${c}">⋯</span>`
            : hr
              ? `<span class="grip rg${lockedLine(t, "r") ? " lk" : ""}" data-g="r" data-i="${r}">⋮</span>`
              : "",
          pl =
            hc && goalOK(t, "c")
              ? pill("c", c, x)
              : hr && goalOK(t, "r")
                ? pill("r", r, x)
                : "";
        h += `<td class="${r == 0 ? "hd" : c == 0 ? "fc" : "mg"}${td}" data-r="${r}" data-c="${c}"${sp}><div class="ed" contenteditable="true" spellcheck="false">${esc(x.x)}</div>${pl}${gp}</td>`;
      } else if (k == "num") h += numTd(t, r, c, td);
      else if (k == "text")
        h += `<td class="tw${td}" data-r="${r}" data-c="${c}"><div class="ed" contenteditable="true" spellcheck="false">${esc(x.x)}</div></td>`;
      else
        h += `<td class="d ${x.v}${td}" data-r="${r}" data-c="${c}">${x.v == "ok" ? "✓" : x.v == "no" ? "✗" : ""}</td>`;
    }
    h +=
      r == 0
        ? '<td class="st hd" style="background:var(--bg);color:var(--mut)">الإنجاز</td>'
        : `<td class="st" data-sr="${r}">${statHTML(t, "r", r)}</td>`;
    h += "</tr>";
  }
  h += '<tr><td class="st">الإنجاز</td>';
  for (let c = 1; c < t.cols; c++)
    h += `<td class="st" data-sc="${c}">${statHTML(t, "c", c)}</td>`;
  h += '<td class="st"></td></tr></tbody></table>';
  $("#grid").innerHTML = h;
  sel = null;
  menu(0);
  btns();
  updStreak();
}
function focusCell(r, c) {
  const td = document.querySelector(
      `#grid td[data-r="${r}"][data-c="${c}"]`,
    ),
    ed = td && td.querySelector(".ed");
  if (!ed) return false;
  ed.focus();
  const rg = document.createRange();
  rg.selectNodeContents(ed);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(rg);
  return true;
}
function paintNum(td) {
  const t = T(),
    g = effGoal(t, +td.dataset.r, +td.dataset.c);
  if (!g) return;
  const s = normNum(td.querySelector(".ed").textContent),
    v = s === "" || s === "." ? null : parseFloat(s),
    st = gState(g, v);
  [...td.classList]
    .filter((k) => k.startsWith("g-"))
    .forEach((k) => td.classList.remove(k));
  if (st.cls) td.classList.add(st.cls);
  td.querySelector(".ga").textContent = st.pos == "a" ? st.gl : "";
  td.querySelector(".gs").textContent = st.pos == "s" ? st.gl : "";
}
$("#grid").addEventListener("input", (e) => {
  const d = e.target.closest(".ed"),
    td = d && d.closest("td.gc");
  if (!td) return;
  const raw = d.textContent,
    n = normNum(raw);
  if (n !== raw) {
    d.textContent = n;
    const rg = document.createRange();
    rg.selectNodeContents(d);
    rg.collapse(false);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(rg);
  }
  paintNum(td);
});
$("#grid").addEventListener("focusout", (e) => {
  const d = e.target.closest(".ed");
  if (!d) return;
  const td = d.closest("td"),
    t = T();
  if (!td || !t || td.dataset.r === undefined) return;
  const x = t.cells[+td.dataset.r][+td.dataset.c],
    isNum = td.classList.contains("gc");
  let v = d.textContent;
  if (isNum) {
    v = normNum(v);
    if (v === ".") v = "";
    if (d.textContent !== v) d.textContent = v;
    paintNum(td);
  }
  if (v !== x.x) {
    ph();
    x.x = v;
    afterEdit();
  }
});
$("#grid").addEventListener("focusin", (e) => {
  const d = e.target.closest(".ed"),
    td = d && d.closest("td.gc");
  if (!td) return;
  const t = T(),
    r = +td.dataset.r,
    c = +td.dataset.c;
  if (t.cells[r][c].gs || !lineGoal(t, "r", r) || !lineGoal(t, "c", c)) return;
  askSource(r, c);
});
$("#grid").addEventListener("keydown", (e) => {
  if (e.key != "Enter" || !e.target.classList.contains("ed")) return;
  e.preventDefault();
  const td = e.target.closest("td");
  if (
    td &&
    td.classList.contains("gc") &&
    matchMedia("(pointer: fine)").matches
  ) {
    const t = T(),
      r = +td.dataset.r,
      c = +td.dataset.c,
      g = effGoal(t, r, c);
    if (g) {
      let nr = r,
        nc = c;
      for (;;) {
        if (g.src == "r") nc++;
        else nr++;
        if (nr >= t.rows || nc >= t.cols) break;
        const e2 = kind(t, nr, nc) == "num" ? effGoal(t, nr, nc) : null;
        if (e2 && e2.src == g.src) {
          focusCell(nr, nc);
          return;
        }
      }
    }
  }
  e.target.blur();
});
$("#grid").addEventListener("click", (e) => {
  const p = e.target.closest(".gp");
  if (p) openGoal(p.dataset.g, +p.dataset.i);
});

/* ---------- تحديد وتبديل ----------
   الماوس: سحب مباشر.
   اللمس (الجوال): ضغطة طويلة ثم سحب، والسحب العادي يمرّر الجدول. */
const LONG_PRESS_MS = 350;
let down = null,
  moved = false,
  lpT = null,
  lp = false;
const cellAt = (e) => {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  return el && el.closest("#grid td[data-r]");
};
const stopLP = () => {
  clearTimeout(lpT);
  lpT = null;
};
function beginDrag() {
  moved = true;
  document.body.classList.add("dragging");
  getSelection().removeAllRanges();
  document.activeElement.blur && document.activeElement.blur();
}
function startSel(td) {
  lp = true;
  beginDrag();
  const r = +td.dataset.r,
    c = +td.dataset.c;
  sel = { r1: r, c1: c, r2: r, c2: c, last: td };
  paint();
  navigator.vibrate && navigator.vibrate(25);
}
$("#grid").addEventListener("pointerdown", (e) => {
  if (e.button || e.target.closest(".grip") || e.target.closest(".gp")) return;
  menu(0);
  const td = e.target.closest("td[data-r]");
  if (!td) {
    clr();
    return;
  }
  down = {
    r: +td.dataset.r,
    c: +td.dataset.c,
    td,
    tgt: e.target,
    x: e.clientX,
    y: e.clientY,
    touch: e.pointerType == "touch",
  };
  moved = false;
  lp = false;
  if (down.touch)
    lpT = setTimeout(() => {
      if (down) startSel(td);
    }, LONG_PRESS_MS);
});
document.addEventListener("pointermove", (e) => {
  if (!down) return;
  if (down.touch && !lp) {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) stopLP();
    return;
  }
  const td = cellAt(e);
  if (!td) return;
  const r = +td.dataset.r,
    c = +td.dataset.c;
  if (!down.touch && r == down.r && c == down.c && !moved) return;
  if (!moved) beginDrag();
  sel = { r1: down.r, c1: down.c, r2: r, c2: c, last: td };
  paint();
});
document.addEventListener(
  "touchmove",
  (e) => {
    if (lp) e.preventDefault();
  },
  { passive: false },
);
$("#grid").addEventListener("contextmenu", (e) => {
  if (down && down.touch) e.preventDefault();
});
function endPointer(ok) {
  if (!down) return;
  stopLP();
  document.body.classList.remove("dragging");
  if (moved && sel) menu(1);
  else if (ok) {
    clr();
    const td = down.td;
    if (td.classList.contains("d")) {
      mut((t) => {
        const x = t.cells[+td.dataset.r][+td.dataset.c];
        x.v = x.v == "" ? "ok" : x.v == "ok" ? "no" : "";
      });
    } else if (
      td.classList.contains("gc") &&
      !(down.tgt && down.tgt.closest && down.tgt.closest(".ed"))
    )
      focusCell(+td.dataset.r, +td.dataset.c);
  }
  down = null;
  lp = false;
}
document.addEventListener("pointerup", () => endPointer(true));
document.addEventListener("pointercancel", () => endPointer(false));

const rect = () => ({
  r1: Math.min(sel.r1, sel.r2),
  r2: Math.max(sel.r1, sel.r2),
  c1: Math.min(sel.c1, sel.c2),
  c2: Math.max(sel.c1, sel.c2),
});
function paint() {
  const q = rect();
  document.querySelectorAll("#grid td[data-r]").forEach((td) => {
    const r = +td.dataset.r,
      c = +td.dataset.c;
    td.classList.toggle(
      "sel",
      r >= q.r1 && r <= q.r2 && c >= q.c1 && c <= q.c2,
    );
  });
}
function clr() {
  sel = null;
  document.querySelectorAll("td.sel").forEach((t) => t.classList.remove("sel"));
}
function menu(on) {
  const m = $("#menu");
  if (!on || !sel) {
    m.classList.remove("on");
    return;
  }
  const b = sel.last.getBoundingClientRect();
  m.style.top = Math.max(8, b.top - 54) + "px";
  m.style.left =
    Math.min(innerWidth - m.offsetWidth - 8, Math.max(8, b.left)) + "px";
  m.classList.add("on");
}
/* نافذة «املأ برقم» */
let NM = null;
function askNum(def) {
  return new Promise((res) => {
    NM = res;
    $("#nmi").value = def ?? "";
    $("#nm").classList.add("on");
    setTimeout(() => {
      $("#nmi").focus();
      $("#nmi").select();
    }, 60);
  });
}
function nmDone(v) {
  $("#nm").classList.remove("on");
  if (NM) {
    NM(v);
    NM = null;
  }
}
$("#nmok").onclick = () => {
  const s = normNum($("#nmi").value);
  if (s === "" || s === ".") {
    toast("اكتب رقماً");
    return;
  }
  nmDone(String(parseFloat(s)));
};
$("#nmx").onclick = () => nmDone(null);
$("#nm").addEventListener("click", (e) => {
  if (e.target.id == "nm") nmDone(null);
});
$("#nmi").addEventListener("keydown", (e) => {
  if (e.key == "Enter") $("#nmok").click();
});
$("#menu").addEventListener("click", async (e) => {
  const a = e.target.dataset.a;
  if (!a || !sel) return;
  const q = rect();
  if (a == "fn") {
    const t = T(),
      el = [],
      gs = new Set();
    for (let r = q.r1; r <= q.r2; r++)
      for (let c = q.c1; c <= q.c2; c++) {
        if (r < 1 || c < 1) continue;
        const k = kind(t, r, c);
        if (k == "num" || k == "text") {
          el.push([r, c]);
          const g = effGoal(t, r, c);
          if (g) gs.add(g.n);
        }
      }
    clr();
    menu(0);
    if (!el.length) {
      toast("لا توجد خلايا رقمية أو كتابية في التحديد");
      return;
    }
    const v = await askNum(gs.size == 1 ? [...gs][0] : "");
    if (v === null) return;
    mut((t) =>
      el.forEach(([r, c]) => {
        t.cells[r][c].x = v;
      }),
    );
    return;
  }
  mut((t) => {
    for (let r = q.r1; r <= q.r2; r++)
      for (let c = q.c1; c <= q.c2; c++) {
        const x = t.cells[r][c];
        if (a == "um") unmerge(t, r, c);
        else if (a == "ok" || a == "no") {
          if (isDc(t, r, c)) x.v = a;
        } else if (a == "cl") {
          const k = kind(t, r, c);
          if (k == "mark") x.v = "";
          else if (k == "text" || k == "num") x.x = "";
        } else if (a == "wr" || a == "mk" || a == "df") {
          if (!x.h && r > 0 && c > 0 && !(x.rs > 1 || x.cs > 1)) {
            if (a == "df") delete x.k;
            else x.k = a == "wr" ? "text" : "mark";
          }
        }
      }
    if (a == "mg") {
      for (let r = q.r1; r <= q.r2; r++)
        for (let c = q.c1; c <= q.c2; c++)
          if (t.cells[r][c].rs) unmerge(t, r, c);
      const f = t.cells[q.r1][q.c1];
      f.v = "";
      f.rs = q.r2 - q.r1 + 1;
      f.cs = q.c2 - q.c1 + 1;
      for (let r = q.r1; r <= q.r2; r++)
        for (let c = q.c1; c <= q.c2; c++)
          if (r != q.r1 || c != q.c1) t.cells[r][c].h = true;
    }
  });
  clr();
  menu(0);
});

/* ---------- نوافذ الهدف واختيار المصدر ---------- */
let GM = null;
function closeGM() {
  $("#gm").classList.remove("on");
  GM = null;
}
function openGoal(g, i) {
  const t = T(),
    x = g == "r" ? t.cells[i][0] : t.cells[0][i];
  GM = { g, i, d: (x.g && x.g.d) || "up" };
  $("#gmt").textContent = "🎯 هدف: " + hdrTxt(t, g, i);
  $("#gmn").value = x.g ? x.g.n : "";
  $("#gmu").value = x.g ? x.g.u || "" : "";
  $("#gmd").classList.toggle("d", GM.d == "up");
  $("#gmdel").style.display = x.g ? "" : "none";
  $("#gm").classList.add("on");
  setTimeout(() => $("#gmn").focus(), 60);
}
$("#gmd").onclick = () => {
  if (!GM) return;
  GM.d = GM.d == "up" ? "down" : "up";
  $("#gmd").classList.toggle("d", GM.d == "up");
};
$("#gmok").onclick = () => {
  if (!GM) return;
  const n = parseFloat(normNum($("#gmn").value));
  if (!(n > 0)) {
    toast("اكتب رقماً أكبر من الصفر");
    return;
  }
  const u = $("#gmu").value.trim(),
    { g, i, d } = GM;
  closeGM();
  mut((t) => {
    (g == "r" ? t.cells[i][0] : t.cells[0][i]).g = { n, u, d };
  });
  toast("تم حفظ الهدف 🎯");
};
$("#gmdel").onclick = () => {
  if (!GM) return;
  const { g, i } = GM;
  closeGM();
  mut((t) => {
    delete (g == "r" ? t.cells[i][0] : t.cells[0][i]).g;
  });
  toast("تم إلغاء الهدف");
};
$("#gmx").onclick = closeGM;
$("#gm").addEventListener("click", (e) => {
  if (e.target.id == "gm") closeGM();
});
$("#gm").addEventListener("keydown", (e) => {
  if (e.key == "Enter") $("#gmok").click();
});
let SM = null;
function askSource(r, c) {
  const t = T(),
    gr = lineGoal(t, "r", r),
    gc = lineGoal(t, "c", c);
  SM = { r, c };
  $("#smr").textContent = `الصف: ${hdrTxt(t, "r", r)} — ${goalTxt(gr)}`;
  $("#smc").textContent = `العمود: ${hdrTxt(t, "c", c)} — ${goalTxt(gc)}`;
  $("#sm").classList.add("on");
}
$("#sm").addEventListener("click", (e) => {
  const b = e.target.closest("[data-s]");
  if (b && SM) {
    const { r, c } = SM,
      s = b.dataset.s;
    SM = null;
    $("#sm").classList.remove("on");
    mut((t) => {
      t.cells[r][c].gs = s;
    });
    focusCell(r, c);
  } else if (e.target.id == "sm") {
    if (SM) {
      const { r, c } = SM;
      SM = null;
      $("#sm").classList.remove("on");
      mut((t) => {
        t.cells[r][c].gs = "r";
      });
    }
  }
});

/* ---------- تبديل الصفوف/الأعمدة + نقل الخطوط ---------- */
function lockedLine(t, g) {
  const a = t.cal.ap;
  return !!a && ((g == "r" && a == "col") || (g == "c" && a == "row"));
}
function spanHit(t, a, b, k) {
  const lo = Math.min(a, b),
    hi = Math.max(a, b);
  for (let r = 0; r < t.rows; r++)
    for (let c = 0; c < t.cols; c++) {
      const sp = t.cells[r][c][k];
      if (sp > 1) {
        const p = k == "rs" ? r : c;
        if (p <= hi && p + sp - 1 >= lo) return true;
      }
    }
  return false;
}
function lineCells(g, i) {
  const gr = $("#grid");
  if (g == "r") {
    const tr = gr.querySelectorAll("tr")[i];
    return tr ? [...tr.querySelectorAll("td")] : [];
  }
  const last = [...gr.querySelectorAll("tr:last-child td")][i];
  return [...gr.querySelectorAll(`td[data-c="${i}"]`), ...(last ? [last] : [])];
}
let mv = null;
$("#grid").addEventListener("pointerdown", (e) => {
  const gp = e.target.closest(".grip");
  if (!gp) return;
  e.preventDefault();
  menu(0);
  clr();
  const g = gp.dataset.g,
    i = +gp.dataset.i;
  const lk = lockedLine(T(), g);
  mv = { g, i, to: i, lk };
  document.body.classList.add("dragging");
  if (!lk) {
    document.body.classList.add("grabbing");
    lineCells(g, i).forEach((c) => c.classList.add("mvl"));
  }
});
document.addEventListener("pointermove", (e) => {
  if (!mv) return;
  const gb = $("#grid").getBoundingClientRect(),
    mb = $(".mn").getBoundingClientRect();
  if (mv.g == "c") {
    if (e.clientX < gb.left + 30) $("#grid").scrollLeft -= 12;
    else if (e.clientX > gb.right - 30) $("#grid").scrollLeft += 12;
  } else {
    if (e.clientY < mb.top + 40) $(".mn").scrollTop -= 12;
    else if (e.clientY > mb.bottom - 40) $(".mn").scrollTop += 12;
  }
  const el = document.elementFromPoint(e.clientX, e.clientY),
    td = el && el.closest("#grid td");
  if (!td) return;
  let to;
  if (mv.g == "r") to = td.parentNode.rowIndex;
  else if (td.dataset.c !== undefined) to = +td.dataset.c;
  else return;
  const t = T();
  to = Math.max(1, Math.min(mv.g == "r" ? t.rows - 1 : t.cols - 1, to));
  if (mv.lk) {
    if (to !== mv.i && !mv.w) {
      mv.w = 1;
      toast(
        mv.g == "r"
          ? "الصفوف مرتبطة بالتقويم، لا يمكن تحريكها"
          : "الأعمدة مرتبطة بالتقويم، لا يمكن تحريكها",
      );
    }
    return;
  }
  if (to === mv.to) return;
  lineCells(mv.g, mv.to).forEach((c) => c.classList.remove("mvt"));
  mv.to = to;
  if (to !== mv.i) lineCells(mv.g, to).forEach((c) => c.classList.add("mvt"));
});
function selLine(g, i) {
  const t = T(),
    r1 = g == "r" ? i : 1,
    r2 = g == "r" ? i : t.rows - 1,
    c1 = g == "c" ? i : 1,
    c2 = g == "c" ? i : t.cols - 1;
  const last = [...document.querySelectorAll("#grid td[data-r]")]
    .filter((td) => {
      const r = +td.dataset.r,
        c = +td.dataset.c;
      return r >= r1 && r <= r2 && c >= c1 && c <= c2;
    })
    .pop();
  if (!last) return;
  sel = { r1, c1, r2, c2, last };
  paint();
  menu(1);
}
function endMv(ok) {
  if (!mv) return;
  const m = mv;
  mv = null;
  document.body.classList.remove("dragging", "grabbing");
  document
    .querySelectorAll(".mvl,.mvt")
    .forEach((c) => c.classList.remove("mvl", "mvt"));
  if (!ok) return;
  if (m.to === m.i && !m.w) {
    selLine(m.g, m.i);
    return;
  }
  if (m.lk || m.to === m.i) return;
  const t = T();
  if (spanHit(t, m.i, m.to, m.g == "r" ? "rs" : "cs")) {
    toast("فك دمج الخلايا أولاً ثم أعد المحاولة");
    return;
  }
  mut((t) => {
    if (m.g == "r") t.cells.splice(m.to, 0, t.cells.splice(m.i, 1)[0]);
    else t.cells.forEach((r) => r.splice(m.to, 0, r.splice(m.i, 1)[0]));
  });
}
document.addEventListener("pointerup", () => endMv(true));
document.addEventListener("pointercancel", () => endMv(false));
document.addEventListener("keydown", (e) => {
  if (e.key != "Escape") return;
  endMv(false);
  if (NM) nmDone(null);
  closeOvl();
  if ($("#an").classList.contains("on")) anClose();
});

const doTp = () => {
  mut((t) => {
    const R = t.rows,
      C = t.cols;
    t.cells = Array.from({ length: C }, (_, r) =>
      Array.from({ length: R }, (_, c) => {
        const o = t.cells[c][r],
          x = { ...o };
        if (o.g) x.g = { ...o.g };
        if (o.rs || o.cs) {
          x.rs = o.cs;
          x.cs = o.rs;
        }
        if (o.gs) x.gs = o.gs == "r" ? "c" : "r";
        return x;
      }),
    );
    t.rows = C;
    t.cols = R;
    t.cal.axis = t.cal.axis == "col" ? "row" : "col";
    if (t.cal.ap) t.cal.ap = t.cal.ap == "col" ? "row" : "col";
  });
  fill();
  toast("تم تبديل الصفوف والأعمدة");
};
const doCu = async () => {
  if (
    !(await ask(
      "سيتم مسح التواريخ المكتوبة بالتقويم، وتبقى إعداداته كما هي. متابعة؟",
      "إلغاء التقويم",
    ))
  )
    return;
  mut((t) => {
    const ax = t.cal.ap || t.cal.axis,
      n = ax == "col" ? t.rows : t.cols;
    for (let i = 1; i < n; i++) {
      const x = ax == "col" ? t.cells[i][0] : t.cells[0][i];
      if (!x.h) x.x = "";
    }
    delete t.cal.ap;
    delete t.cal.iso;
  });
  toast("تم إلغاء التقويم");
};
/* ربط الزرين بالنقر المفوَّض: يعمل أينما كان الزر */
document.addEventListener("click", (e) => {
  if (e.target.closest("#tp")) doTp();
  else if (e.target.closest("#cu")) doCu();
});

/* أزرار سفلية */
$("#un").onclick = undo;
$("#rd").onclick = redo;
document.addEventListener("keydown", (e) => {
  if (
    !$("#tbl").classList.contains("on") ||
    e.target.isContentEditable ||
    e.target.tagName == "INPUT"
  )
    return;
  if ((e.ctrlKey || e.metaKey) && e.key == "z") {
    e.preventDefault();
    undo();
  }
  if ((e.ctrlKey || e.metaKey) && e.key == "y") {
    e.preventDefault();
    redo();
  }
});
$("#rs").onclick = async () => {
  if (
    await ask(
      "سيتم مسح العلامات والكتابة داخل الخلايا (عدا العناوين والأهداف). يمكنك التراجع لاحقاً. متابعة؟",
      "تصفير",
    )
  )
    mut((t) => clearData(t));
};
$("#cp").onclick = () => {
  const t = JSON.parse(JSON.stringify(T()));
  t.id = "t" + Date.now();
  t.title += " (نسخة)";
  t.created = Date.now();
  t.done = false;
  t.ac = false;
  t.ad = false;
  clearData(t);
  const i = S.tables.findIndex((x) => x.id == cur);
  S.tables.splice(i + 1, 0, t);
  save();
  toast("تم نسخ الجدول بتنسيقه وأهدافه (دون محتوى الخلايا) ✓");
};
async function cap() {
  clr();
  menu(0);
  const e = $("#exp");
  e.classList.add("exporting");
  try {
    return await html2canvas(e, { scale: 2, backgroundColor: null });
  } finally {
    e.classList.remove("exporting");
  }
}
const fname = () => (T().title || "جدول").replace(/[\\/:*?"<>|]/g, "");
$("#img").onclick = async () => {
  if (!window.html2canvas) return toast("يلزم اتصال بالإنترنت لأول مرة");
  const c = await cap();
  c.toBlob((b) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = fname() + ".png";
    a.click();
    toast("تم تصدير الصورة");
  });
};
$("#pdf").onclick = async () => {
  if (!window.html2canvas || !window.jspdf)
    return toast("يلزم اتصال بالإنترنت لأول مرة");
  const c = await cap(),
    w = c.width / 2 + 40,
    h = c.height / 2 + 40;
  const d = new jspdf.jsPDF({
    orientation: w > h ? "l" : "p",
    unit: "px",
    format: [w, h],
  });
  d.addImage(
    c.toDataURL("image/png"),
    "PNG",
    20,
    20,
    c.width / 2,
    c.height / 2,
  );
  d.save(fname() + ".pdf");
  toast("تم تصدير PDF");
};

/* ---------- المخطط ---------- */
function chart() {
  const t = T(),
    s = stat(t, all(t)),
    C = 2 * Math.PI * 78,
    f = t.fmt,
    pct = PRE ? s.pp : s.p,
    po = s.n ? (PRE ? Math.min(s.sf / s.n, 1) : s.o / s.n) : 0,
    pn = PRE || !s.n ? 0 : s.no / s.n;
  $("#don").innerHTML =
    `<circle cx="100" cy="100" r="78" stroke="var(--line)"/><circle id="a1" cx="100" cy="100" r="78" stroke="${f.ok}" stroke-dasharray="0 ${C}" transform="rotate(-90 100 100)"/><circle id="a2" cx="100" cy="100" r="78" stroke="${f.no}" stroke-dasharray="0 ${C}" transform="rotate(${-90 + po * 360} 100 100)"/><text x="100" y="${pct > 99 ? 108 : 110}" text-anchor="middle" font-size="${pct > 99 ? 30 : 34}" font-weight="700" fill="currentColor">${pct}٪</text>`;
  $("#lg").innerHTML = PRE
    ? `<span><i style="background:${f.ok}"></i>الإنجاز بدقة ${s.pp}٪${s.pp > 100 ? " (تجاوز الهدف)" : ""}</span>`
    : `<span><i style="background:${f.ok}"></i>✓ ${s.o}</span><span><i style="background:${f.no}"></i>✗ ${s.no}</span><span><i style="background:var(--line)"></i>فارغ ${s.n - s.fl}</span>`;
  let b = "";
  for (let r = 1; r < t.rows; r++) {
    const q = stat(t, lineList(t, "r", r)),
      v = PRE ? q.pp : q.p;
    b += `<div class="bc">${q.n ? v + "٪" : "—"}<b data-h="${Math.min(v, 100)}" style="background:${f.ok}"></b><small>${esc(t.cells[r][0].x) || "صف " + r}</small></div>`;
  }
  $("#bars").innerHTML = b;
  $("#pre").classList.toggle("p", PRE);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const a1 = $("#a1"),
        a2 = $("#a2");
      if (!a1 || !a2) return;
      a1.setAttribute("stroke-dasharray", `${po * C} ${C}`);
      a2.setAttribute("stroke-dasharray", `${pn * C} ${C}`);
      document
        .querySelectorAll(".bc b")
        .forEach((e) => (e.style.height = e.dataset.h * 1.7 + "px"));
    }),
  );
}
$("#go").onclick = () => {
  chart();
  $("#pT").classList.add("out");
  $("#pC").classList.add("in");
};
$("#bk").onclick = () => {
  anClose();
  $("#pC").classList.remove("in");
  $("#pT").classList.remove("out");
};
$("#pre").onclick = () => {
  PRE = !PRE;
  chart();
  if ($("#an").classList.contains("on")) anRefresh();
};

/* ---------- المخطط الخطي ---------- */
const shortL = (s) => (s.length > 9 ? s.slice(0, 8) + "…" : s);
function lineSVG(o) {
  const n = o.labels.length;
  if (!n || o.vals.every((v) => v === null))
    return '<p class="hint">لا توجد قيم مكتوبة بعد لعرضها</p>';
  const step = n > 10 ? 52 : 70,
    pl = 14,
    pr = 46,
    pt = 28,
    pb = 48,
    W = pl + pr + n * step,
    H = 240,
    mx = Math.max(o.goal || 0, ...o.vals.filter((v) => v !== null), 1) * 1.12,
    X = (i) => W - pr - step * (i + 0.5),
    Y = (v) => pt + (H - pt - pb) * (1 - v / mx),
    pc = o.unit === "٪";
  let g = "";
  for (let k = 0; k <= 4; k++) {
    const v = (mx * k) / 4,
      y = Y(v);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="gl"/><text x="${W - pr + 8}" y="${y + 4}" class="yl">${fmtN(Math.round(v * 10) / 10)}</text>`;
  }
  const gy = Y(o.goal);
  g += `<line x1="${pl}" x2="${W - pr}" y1="${gy}" y2="${gy}" class="gg"/><text x="${pl + 2}" y="${gy - 6}" class="gt">الغاية ${fmtN(o.goal)}${pc ? "٪" : o.unit ? " " + esc(o.unit) : ""}</text>`;
  let run = [];
  const runs = [];
  o.vals.forEach((v, i) => {
    if (v === null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push([X(i), Y(v)]);
  });
  if (run.length) runs.push(run);
  runs.forEach((r) => {
    if (r.length > 1)
      g += `<path class="ln" pathLength="1" d="M${r.map((p) => p[0] + " " + p[1]).join(" L")}"/>`;
  });
  o.vals.forEach((v, i) => {
    if (v === null) return;
    const ok = o.down ? v < o.goal : v >= o.goal,
      lb = o.pl && o.pl[i] ? o.pl[i] : fmtN(v) + (pc ? "٪" : "");
    g += `<circle cx="${X(i)}" cy="${Y(v)}" r="5" fill="${ok ? "#2e9e5b" : "#d64545"}" class="dt" style="animation-delay:${0.5 + i * 0.06}s"/><text x="${X(i)}" y="${Y(v) - 10}" class="vl" text-anchor="middle">${esc(lb)}</text>`;
  });
  o.labels.forEach((l, i) => {
    g += `<text x="${X(i)}" y="${H - pb + 18}" class="xl" text-anchor="middle">${esc(shortL(l))}</text>`;
  });
  return `<div class="lw"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="direction:ltr">${g}</svg></div><div class="lgd"><span class="l1">الإنجاز</span><span class="l2">الغاية</span></div>`;
}
function allChart(t) {
  const ax = axes(t),
    n = (ax.ser == "r" ? t.rows : t.cols) - 1,
    labels = [],
    vals = [];
  for (let i = 1; i <= n; i++) {
    labels.push(hdrTxt(t, ax.ser, i));
    const s = stat(t, lineList(t, ax.ser, i));
    vals.push(s.fl > 0 ? (PRE ? s.pp : s.p) : null);
  }
  return (
    `<div class="cpt">الإنجاز ${ax.hasCal ? "لكل يوم" : ax.ser == "r" ? "لكل صف" : "لكل عمود"} مقابل الغاية${PRE ? " (بدقة)" : ""}</div>` +
    lineSVG({ labels, vals, goal: 100, unit: "٪" })
  );
}
function dayChart(t, i) {
  const ax = axes(t),
    labels = [],
    vals = [],
    pl = [];
  tasksOf(t).forEach((tk) => {
    const r = ax.ser == "r" ? i : tk.i,
      c = ax.ser == "r" ? tk.i : i;
    labels.push(tk.label);
    const inf = cellInfo(t, r, c);
    if (!inf || !inf.st) {
      vals.push(null);
      pl.push("");
    } else {
      vals.push(PRE ? Math.round(inf.f * 100) : inf.st == "ok" ? 100 : 0);
      const g = effGoal(t, r, c);
      pl.push(
        g ? fmtN(numOf(t.cells[r][c])) + "/" + fmtN(g.n) : inf.st == "ok" ? "✓" : "✗",
      );
    }
  });
  return (
    `<div class="cpt">إنجاز «${esc(hdrTxt(t, ax.ser, i))}» لكل مهمة${PRE ? " (بدقة)" : ""}</div>` +
    lineSVG({ labels, vals, goal: 100, unit: "٪", pl })
  );
}
function taskChart(t, g, i) {
  const goal = lineGoal(t, g, i),
    og = g == "r" ? "c" : "r",
    labels = [],
    vals = [],
    pl = [];
  lineList(t, g, i).forEach(([r, c]) => {
    labels.push(hdrTxt(t, og, g == "r" ? c : r));
    const x = t.cells[r][c],
      k = kind(t, r, c);
    let v = null,
      p = "";
    if (k == "num") v = numOf(x);
    else if (k == "mark") {
      v = x.v == "ok" ? 1 : x.v == "no" ? 0 : null;
      p = v === 1 ? "✓" : v === 0 ? "✗" : "";
    }
    vals.push(v);
    pl.push(p);
  });
  return (
    `<div class="cpt">أعمال «${esc(hdrTxt(t, g, i))}» مقابل الغاية</div>` +
    lineSVG({
      labels,
      vals,
      goal: goal ? goal.n : 1,
      down: !!goal && goal.d == "down",
      unit: goal ? goal.u || "" : "",
      pl,
    })
  );
}

/* ---------- لوحة «عرض جزء من الإنجاز» ---------- */
let AN = { br: null, pick: null };
const BRN = { day: "اليوم", task: "المهمة", all: "الجدول كاملاً" };
function anClose() {
  const a = $("#an");
  if (!a) return;
  $("#anv").classList.remove("on");
  a.classList.remove("on");
  AN = { br: null, pick: null };
  $("#map").classList.remove("sel");
  $$("#map .mn2").forEach((b) => b.classList.remove("pick", "gone"));
  $("#anb2").innerHTML = "";
  $("#ant").textContent = "عرض جزء من الإنجاز";
}
function anOpen() {
  const t = T(),
    ax = axes(t);
  anClose();
  $$("#map .mn2").forEach((b) =>
    b.classList.toggle("off", b.dataset.k == "day" && !ax.hasCal),
  );
  $("#anv").classList.add("on");
  $("#an").classList.add("on");
  anBody();
}
function anBody() {
  const t = T(),
    ax = axes(t),
    box = $("#anb2");
  if (!AN.br) {
    box.innerHTML = '<p class="hint">اختر ما تريد عرضه من الإنجاز</p>';
    return;
  }
  if (AN.br == "all") {
    box.innerHTML = `<div class="pc show">${allChart(t)}</div>`;
    return;
  }
  let rows = "";
  if (AN.br == "day") {
    const n = (ax.ser == "r" ? t.rows : t.cols) - 1,
      ti = todayIdx(t);
    for (let i = 1; i <= n; i++) {
      const s = stat(t, lineList(t, ax.ser, i));
      rows += `<button class="pr" data-p="${i}"><span class="pn1">${esc(hdrTxt(t, ax.ser, i))}${i - 1 === ti ? " <em>اليوم</em>" : ""}</span><span class="pbar"><i style="width:${s.p}%"></i></span><span>${s.n ? s.p + "٪" : "—"}</span></button>`;
    }
  } else {
    tasksOf(t).forEach((tk) => {
      const s = stat(t, lineList(t, tk.g, tk.i)),
        sk = streakLine(t, tk.g, tk.i);
      rows += `<button class="pr" data-p="${tk.g}:${tk.i}"><span class="pn1">${esc(tk.label)}${ax.hasCal ? "" : ` <small>${tk.g == "r" ? "صف" : "عمود"}</small>`}</span><span class="gtag">${tk.goal ? "🎯 " + esc(goalTxt(tk.goal)) : "☑ علامات"}</span><span>${s.n ? s.p + "٪" : "—"}</span><span>${sk ? "🔥" + sk : ""}</span></button>`;
    });
  }
  if (!rows) {
    box.innerHTML =
      '<p class="hint">لا توجد عناصر بعد، اكتب عناوين الصفوف أو الأعمدة أولاً</p>';
    return;
  }
  box.innerHTML = `<div class="pk">${rows}</div><div class="pc" id="pch"><p class="hint">اختر عنصراً من القائمة لعرض إنجازه</p></div>`;
}
function anSet(br) {
  AN = { br, pick: null };
  $("#map").classList.toggle("sel", !!br);
  $$("#map .mn2").forEach((b) => {
    b.classList.toggle("pick", b.dataset.k == br);
    b.classList.toggle("gone", !!br && b.dataset.k != br);
  });
  $("#ant").textContent = br ? BRN[br] : "عرض جزء من الإنجاز";
  anBody();
}
function anChart(p) {
  const t = T();
  if (AN.br == "day") return dayChart(t, +p);
  const [g, i] = String(p).split(":");
  return taskChart(t, g, +i);
}
function anPick(p) {
  AN.pick = p;
  $$("#anb2 .pr").forEach((b) =>
    b.classList.toggle("on", p !== null && b.dataset.p === String(p)),
  );
  const box = $("#pch");
  if (!box) return;
  box.innerHTML =
    p === null
      ? '<p class="hint">اختر عنصراً من القائمة لعرض إنجازه</p>'
      : anChart(p);
  box.classList.toggle("show", p !== null);
}
function anRefresh() {
  if (AN.br == "all") anBody();
  else if (AN.pick !== null) anPick(AN.pick);
}
$("#anb0").onclick = anOpen;
$("#anx").onclick = anClose;
$("#anv").onclick = anClose;
$("#anbk").onclick = () => {
  if (AN.pick !== null) anPick(null);
  else if (AN.br) anSet(null);
  else anClose();
};
$("#map").addEventListener("click", (e) => {
  const b = e.target.closest(".mn2");
  if (!b || AN.br) return;
  if (b.classList.contains("off")) {
    toast("لم تحدد تقويماً على الجدول");
    return;
  }
  anSet(b.dataset.k);
});
$("#anb2").addEventListener("click", (e) => {
  const b = e.target.closest(".pr");
  if (b) anPick(b.dataset.p);
});

/* ---------- نسخة احتياطية ---------- */
$("#bkp").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(S)], { type: "application/json" }),
  );
  a.download = "jadawel-backup-" + today() + ".json";
  a.click();
  toast("تم حفظ النسخة الاحتياطية");
};
$("#imp").onclick = () => $("#fi").click();
$("#fi").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      (d.tables || []).forEach((t) => {
        const i = S.tables.findIndex((x) => x.id == t.id);
        i < 0 ? S.tables.push(t) : (S.tables[i] = t);
      });
      save();
      home();
      toast("تم الاستيراد ✓");
    } catch (x) {
      toast("ملف غير صالح");
    }
  };
  r.readAsText(f);
  e.target.value = "";
};

/* بدء */
document.body.classList.toggle("dark", S.dark);
$("#dk1").textContent = $("#dk2").textContent = S.dark ? "☀️" : "🌙";
home();
if (innerWidth < 760) $("#sd").classList.add("c");
