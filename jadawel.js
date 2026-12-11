const $ = (s) => document.querySelector(s);
let S = { tables: [], view: "cards", dark: false },
  cur = null,
  sel = null,
  hist = { p: [], f: [] };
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
  toast.t = setTimeout(() => e.classList.remove("on"), 2200);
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
const today = () => {
  const d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
};

/* ---------- بيانات ---------- */
function newT() {
  return {
    id: "t" + Date.now() + Math.random().toString(36).slice(2, 5),
    title: "جدول جديد",
    created: Date.now(),
    done: false,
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
    },
    cal: { start: today(), type: "g", step: "day", axis: "col" },
  };
}
const isTx = (t, r, c) => {
  const x = t.cells[r][c];
  return r == 0 || c == 0 || x.rs > 1 || x.cs > 1;
};
const isDc = (t, r, c) => {
  const x = t.cells[r][c];
  return !x.h && r > 0 && c > 0 && !(x.rs > 1 || x.cs > 1);
};
function stat(t, list) {
  let o = 0,
    n = 0,
    no = 0;
  list.forEach(([r, c]) => {
    if (isDc(t, r, c)) {
      n++;
      const v = t.cells[r][c].v;
      if (v == "ok") o++;
      if (v == "no") no++;
    }
  });
  return { o, n, no, p: n ? Math.round((o / n) * 100) : 0 };
}
const all = (t) => {
  const l = [];
  for (let r = 1; r < t.rows; r++)
    for (let c = 1; c < t.cols; c++) l.push([r, c]);
  return l;
};
const prog = (t) => stat(t, all(t)).p;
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
function mut(fn) {
  ph();
  fn(T());
  save();
  renderGrid();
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
 <div><div class="pb"><i style="width:${prog(t)}%"></i></div><div class="meta" style="margin-top:6px">${prog(t)}٪ إنجاز</div></div></div>`,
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
$("#nw").onclick = () => {
  const t = newT();
  S.tables.unshift(t);
  save();
  open(t.id);
};
$("#vw").onclick = () => {
  S.view = S.view == "list" ? "cards" : "list";
  save();
  home();
};

/* ---------- فتح/إغلاق ---------- */
function open(id) {
  cur = id;
  hist = { p: [], f: [] };
  sel = null;
  $("#pC").classList.remove("in");
  $("#pT").classList.remove("out");
  fill();
  renderGrid();
  hdr();
  btns();
  $("#home").classList.remove("on");
  $("#tbl").classList.add("on");
}
function closeT() {
  $("#tbl").classList.remove("on");
  $("#home").classList.add("on");
  home();
  menu(0);
}
$("#hm").onclick = closeT;
function hdr() {
  const t = T();
  $("#cap").classList.toggle("d", t.done);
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
  save();
  hdr();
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
}
const cl = (v, a, b) => Math.max(a, Math.min(b, +v || a));
function dims() {
  mut((t) => resize(t, cl($("#nr").value, 2, 60), cl($("#nc").value, 2, 60)));
  fill();
}
$("#nr").onchange = $("#nc").onchange = dims;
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
$("#ca").onclick = () => {
  const t = T(),
    c = t.cal;
  mut((t) => {
    const n = c.axis == "col" ? t.rows - 1 : t.cols - 1,
      ds = gen(c.start || today(), c.step, c.type, n);
    ds.forEach((d, i) => {
      const x = c.axis == "col" ? t.cells[i + 1][0] : t.cells[0][i + 1];
      x.x = fd(d, c.type, dopt(c.step));
    });
  });
  c.ap = c.axis;
  save();
  fill();
  toast("تم ملء التواريخ");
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
function applyFmt() {
  const f = T().fmt,
    g = $("#exp");
  g.style.setProperty("--head", f.head);
  g.style.setProperty("--ok", f.ok);
  g.style.setProperty("--no", f.no);
  g.style.setProperty("--ff", f.font + ",sans-serif");
  g.style.setProperty("--fs", f.size + "px");
  g.style.setProperty("--bw", f.bw + "px");
}

/* ---------- الجدول ---------- */
function renderGrid() {
  const t = T();
  applyFmt();
  $("#sub").textContent = `${t.rows} صفوف × ${t.cols} أعمدة`;
  let h = "<table><tbody>";
  for (let r = 0; r < t.rows; r++) {
    h += "<tr>";
    for (let c = 0; c < t.cols; c++) {
      const x = t.cells[r][c];
      if (x.h) continue;
      const sp =
        (x.rs > 1 ? ` rowspan="${x.rs}"` : "") +
        (x.cs > 1 ? ` colspan="${x.cs}"` : "");
      if (isTx(t, r, c)) {
        const gp =
          r == 0 && c > 0 && !(x.cs > 1)
            ? `<span class="grip cg${lockedLine(t, "c") ? " lk" : ""}" data-g="c" data-i="${c}">⋯</span>`
            : c == 0 && r > 0 && !(x.rs > 1)
              ? `<span class="grip rg${lockedLine(t, "r") ? " lk" : ""}" data-g="r" data-i="${r}">⋮</span>`
              : "";
        h += `<td class="${r == 0 ? "hd" : c == 0 ? "fc" : "mg"}" data-r="${r}" data-c="${c}"${sp}><div class="ed" contenteditable="true" spellcheck="false">${esc(x.x)}</div>${gp}</td>`;
      } else
        h += `<td class="d ${x.v}" data-r="${r}" data-c="${c}">${x.v == "ok" ? "✓" : x.v == "no" ? "✗" : ""}</td>`;
    }
    if (r == 0)
      h +=
        '<td class="st hd" style="background:var(--bg);color:var(--mut)">الإنجاز</td>';
    else {
      const s = stat(
        t,
        Array.from({ length: t.cols - 1 }, (_, i) => [r, i + 1]),
      );
      h += `<td class="st">${s.n ? s.p + "٪" : "—"}</td>`;
    }
    h += "</tr>";
  }
  h += '<tr><td class="st">الإنجاز</td>';
  for (let c = 1; c < t.cols; c++) {
    const s = stat(
      t,
      Array.from({ length: t.rows - 1 }, (_, i) => [i + 1, c]),
    );
    h += `<td class="st">${s.n ? s.p + "٪" : "—"}</td>`;
  }
  h += '<td class="st"></td></tr></tbody></table>';
  $("#grid").innerHTML = h;
  sel = null;
  menu(0);
  btns();
}
$("#grid").addEventListener("focusout", (e) => {
  const d = e.target.closest(".ed");
  if (!d) return;
  const td = d.parentNode,
    t = T(),
    x = t.cells[+td.dataset.r][+td.dataset.c],
    v = d.textContent;
  if (v !== x.x) {
    ph();
    x.x = v;
    save();
  }
});
$("#grid").addEventListener("keydown", (e) => {
  if (e.key == "Enter" && e.target.classList.contains("ed")) {
    e.preventDefault();
    e.target.blur();
  }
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
  if (e.button || e.target.closest(".grip")) return;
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
    }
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
$("#menu").addEventListener("click", (e) => {
  const a = e.target.dataset.a;
  if (!a || !sel) return;
  const q = rect();
  mut((t) => {
    for (let r = q.r1; r <= q.r2; r++)
      for (let c = q.c1; c <= q.c2; c++) {
        const x = t.cells[r][c];
        if (a == "um") unmerge(t, r, c);
        else if (a == "ok" || a == "no") {
          if (!x.h && isDc(t, r, c)) x.v = a;
        } else if (a == "cl") {
          if (!x.h && isDc(t, r, c)) x.v = "";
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
  if (lockedLine(T(), g)) {
    toast(
      g == "r"
        ? "الصفوف مرتبطة بالتقويم، لا يمكن تحريكها"
        : "الأعمدة مرتبطة بالتقويم، لا يمكن تحريكها",
    );
    return;
  }
  mv = { g, i, to: i };
  document.body.classList.add("dragging", "grabbing");
  lineCells(g, i).forEach((c) => c.classList.add("mvl"));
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
  if (to === mv.to) return;
  lineCells(mv.g, mv.to).forEach((c) => c.classList.remove("mvt"));
  mv.to = to;
  if (to !== mv.i) lineCells(mv.g, to).forEach((c) => c.classList.add("mvt"));
});
function endMv(ok) {
  if (!mv) return;
  const m = mv;
  mv = null;
  document.body.classList.remove("dragging", "grabbing");
  document
    .querySelectorAll(".mvl,.mvt")
    .forEach((c) => c.classList.remove("mvl", "mvt"));
  if (!ok || m.to === m.i) return;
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
document.addEventListener("keydown", (e) => e.key == "Escape" && endMv(false));

const doTp = () => {
  mut((t) => {
    const R = t.rows,
      C = t.cols;
    t.cells = Array.from({ length: C }, (_, r) =>
      Array.from({ length: R }, (_, c) => {
        const o = t.cells[c][r],
          x = { ...o };
        if (o.rs || o.cs) {
          x.rs = o.cs;
          x.cs = o.rs;
        }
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
  });
  toast("تم إلغاء التقويم");
};
/* ربط الزرين بالنقر المفوَّض: يعمل أينما كان الزر ومهما تكرر */
document.addEventListener("click", (e) => {
  if (e.target.closest("#tp")) doTp();
  else if (e.target.closest("#cu")) doCu();
});
/* ضمان أن زر التبديل داخل قائمة التنسيق، تحت عدد الأعمدة */
(() => {
  const all = document.querySelectorAll("#tp");
  all.forEach((b, i) => i && b.remove());
  const b = $("#tp"),
    l = $("#nc") && $("#nc").closest("label");
  if (b && l && !$("#sd").contains(b)) l.after(b);
})();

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
      "سيتم مسح كل العلامات (✓ و ✗) من الجدول. يمكنك التراجع لاحقاً. متابعة؟",
      "تصفير",
    )
  )
    mut((t) => t.cells.forEach((r) => r.forEach((x) => (x.v = ""))));
};
$("#cp").onclick = () => {
  const t = JSON.parse(JSON.stringify(T()));
  t.id = "t" + Date.now();
  t.title += " (نسخة)";
  t.created = Date.now();
  t.done = false;
  t.cells.forEach((r) => r.forEach((x) => (x.v = "")));
  const i = S.tables.findIndex((x) => x.id == cur);
  S.tables.splice(i + 1, 0, t);
  save();
  toast("تم نسخ الجدول بتنسيقه (دون العلامات) ✓");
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
    po = s.n ? s.o / s.n : 0,
    pn = s.n ? s.no / s.n : 0,
    f = t.fmt;
  $("#don").innerHTML =
    `<circle cx="100" cy="100" r="78" stroke="var(--line)"/><circle id="a1" cx="100" cy="100" r="78" stroke="${f.ok}" stroke-dasharray="0 ${C}" transform="rotate(-90 100 100)"/><circle id="a2" cx="100" cy="100" r="78" stroke="${f.no}" stroke-dasharray="0 ${C}" transform="rotate(${-90 + po * 360} 100 100)"/><text x="100" y="110" text-anchor="middle" font-size="34" font-weight="700" fill="currentColor">${s.p}٪</text>`;
  $("#lg").innerHTML =
    `<span><i style="background:${f.ok}"></i>✓ ${s.o}</span><span><i style="background:${f.no}"></i>✗ ${s.no}</span><span><i style="background:var(--line)"></i>فارغ ${s.n - s.o - s.no}</span>`;
  let b = "";
  for (let r = 1; r < t.rows; r++) {
    const q = stat(
      t,
      Array.from({ length: t.cols - 1 }, (_, i) => [r, i + 1]),
    );
    b += `<div class="bc">${q.p}٪<b data-h="${q.p}" style="background:${f.ok}"></b><small>${esc(t.cells[r][0].x) || "صف " + r}</small></div>`;
  }
  $("#bars").innerHTML = b;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      $("#a1").setAttribute("stroke-dasharray", `${po * C} ${C}`);
      $("#a2").setAttribute("stroke-dasharray", `${pn * C} ${C}`);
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
  $("#pC").classList.remove("in");
  $("#pT").classList.remove("out");
};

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
