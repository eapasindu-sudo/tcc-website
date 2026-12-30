/* Term test marks on the teacher page (teacher.html): enter marks, and view any class's marks.
   Uses window.Marks (js/marks-core.js). teacher.html calls teacherMarksStart(dataKey, teacherName) after sign in. */
window.teacherMarksStart = async function (dataKey, teacherName) {
  const M = window.Marks, esc = M.esc, byNum = M.byNum;
  const el = (id) => document.getElementById(id);
  const say = (e, text, ok) => { e.className = text ? "msg " + (ok ? "ok" : "err") : ""; e.textContent = text; };
  let config = null, students = [], classes = [], entry = null, view = null, dirty = false;

  /* ---------- tabs ---------- */
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.onclick = () => {
      if (dirty && b.dataset.tab !== "enter" && !confirm("You have marks that are not saved. Leave without saving?")) return;
      if (b.dataset.tab !== "enter") dirty = false;
      document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("on", x === b));
      document.querySelectorAll("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
      if (b.dataset.tab === "view") refreshView();
    };
  });
  window.addEventListener("beforeunload", (ev) => { if (dirty) { ev.preventDefault(); ev.returnValue = ""; } });

  /* ---------- load ---------- */
  try {
    if (!(await M.open(dataKey))) { say(el("me-msg"), "Mark entry is not set up yet. Ask the admin to set up marks storage on the admin page.", false); say(el("mv-msg"), "Mark entry is not set up yet.", false); return; }
    [config, students] = await Promise.all([M.loadConfig(), M.loadStudents()]);
  } catch (err) { say(el("me-msg"), err.message, false); say(el("mv-msg"), err.message, false); return; }
  classes = [...new Set(students.map((s) => s.class))].sort(byNum);
  if (!students.length) { const t = "No student list yet. Ask the admin to add students on the admin page (Student details)."; say(el("me-msg"), t, false); say(el("mv-msg"), t, false); }
  const termsSorted = () => config.terms.slice().sort((a, b) => b.year - a.year || b.term - a.term);
  const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(label)}</option>`;
  const inClass = (cls) => students.filter((s) => s.class === cls).sort((a, b) => a.name.localeCompare(b.name));

  /* ---------- enter marks ---------- */
  function fillEntrySelects() {
    const open = termsSorted().filter((t) => t.open), cur = el("me-term").value;
    el("me-term").innerHTML = open.length ? open.map((t) => opt(t.id, t.title, t.id === cur)).join("") : `<option value="">No term test is open for mark entry</option>`;
    fillEntryClasses();
  }
  function fillEntryClasses() {
    const t = config.terms.find((x) => x.id === el("me-term").value), cur = el("me-class").value;
    const list = t ? classes.filter((c) => M.termHasGrade(t, c)) : [];
    el("me-class").innerHTML = `<option value="">Choose a class</option>` + list.map((c) => opt(c, c, c === cur)).join("");
    fillEntrySubjects();
  }
  function fillEntrySubjects() {
    const cls = el("me-class").value, cur = el("me-subject").value;
    el("me-subject").innerHTML = `<option value="">Choose a subject</option>` + (cls ? M.subjectsFor(config, cls).map((s) => opt(s, s, s === cur)).join("") : "");
    loadEntry();
  }
  async function loadEntry() {
    const termId = el("me-term").value, cls = el("me-class").value, subject = el("me-subject").value;
    entry = null; dirty = false; el("me-table").innerHTML = ""; el("me-actions").hidden = true; el("me-last").textContent = "";
    if (!termId || !cls || !subject) { if (config.terms.some((t) => t.open)) say(el("me-msg"), "", true); return; }
    say(el("me-msg"), "Loading…", true);
    try {
      const data = await M.loadClass(termId, cls);
      if (el("me-term").value !== termId || el("me-class").value !== cls || el("me-subject").value !== subject) return;
      const saved = (data.subjects[subject] && data.subjects[subject].marks) || {};
      entry = { termId, cls, subject, list: inClass(cls) };
      const s = data.subjects[subject];
      el("me-last").textContent = s ? `Last saved by ${s.by} on ${new Date(s.at).toLocaleString()}.` : "No marks saved for this subject yet.";
      el("me-table").innerHTML = `<thead><tr><th>#</th><th>Adm. no.</th><th>Name</th><th style="width:120px">Mark</th></tr></thead><tbody>` +
        entry.list.map((st, i) => `<tr><td>${i + 1}</td><td>${esc(st.adm)}</td><td>${esc(st.name)}</td>
          <td><input class="mk-in" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(saved[st.adm] === "ab" ? "ab" : saved[st.adm] ?? "")}"></td></tr>`).join("") + `</tbody>`;
      el("me-actions").hidden = !entry.list.length;
      say(el("me-msg"), entry.list.length ? "" : "No students in this class.", !!entry.list.length);
      count();
    } catch (err) { say(el("me-msg"), err.message, false); }
  }
  function count() {
    const ins = [...el("me-table").querySelectorAll(".mk-in")];
    let n = 0, ab = 0, bad = 0;
    ins.forEach((i) => { const c = M.cleanMark(i.value); i.classList.toggle("bad", !c.ok); if (!c.ok) bad++; else if (c.v === "ab") ab++; else if (c.v !== "") n++; });
    el("me-count").textContent = `${n} marks, ${ab} absent, ${ins.length - n - ab - bad} empty of ${ins.length} students` + (bad ? ` · ${bad} not valid (use 0–100 or "ab")` : "");
  }
  el("me-table").addEventListener("input", () => { dirty = true; count(); });
  el("me-table").addEventListener("keydown", (ev) => {
    if (!ev.target.classList.contains("mk-in")) return;
    const step = ev.key === "Enter" || ev.key === "ArrowDown" ? 1 : ev.key === "ArrowUp" ? -1 : 0; if (!step) return;
    ev.preventDefault();
    const n = el("me-table").querySelector(`.mk-in[data-i="${+ev.target.dataset.i + step}"]`); if (n) { n.focus(); n.select(); }
  });
  // paste a column from Excel: fills this box and the ones below it
  el("me-table").addEventListener("paste", (ev) => {
    if (!ev.target.classList.contains("mk-in")) return;
    const lines = (ev.clipboardData || window.clipboardData).getData("text").replace(/\r/g, "").split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    if (lines.length < 2) return;
    ev.preventDefault();
    lines.forEach((v, k) => { const n = el("me-table").querySelector(`.mk-in[data-i="${+ev.target.dataset.i + k}"]`); if (n) n.value = v.split("\t")[0].trim(); });
    dirty = true; count();
  });
  el("me-save").onclick = async () => {
    if (!entry) return;
    const ins = [...el("me-table").querySelectorAll(".mk-in")], marks = {};
    for (const i of ins) {
      const c = M.cleanMark(i.value);
      if (!c.ok) { i.focus(); say(el("me-msg"), `"${i.value}" is not a mark. Use a number from 0 to 100, "ab" for absent, or leave it empty.`, false); return; }
      if (c.v !== "") marks[entry.list[+i.dataset.i].adm] = c.v;
    }
    el("me-save").disabled = true; say(el("me-msg"), "Saving…", true);
    try {
      const d = await M.saveSubject(entry.termId, entry.cls, entry.subject, marks, teacherName);
      dirty = false;
      const s = d.subjects[entry.subject];
      el("me-last").textContent = `Last saved by ${s.by} on ${new Date(s.at).toLocaleString()}.`;
      say(el("me-msg"), `Saved ${entry.subject} marks for ${entry.cls}.`, true);
    } catch (err) {
      say(el("me-msg"), err.message, false);
      if (/closed|removed/.test(err.message)) { config = await M.loadConfig().catch(() => config); fillEntrySelects(); }
    }
    el("me-save").disabled = false;
  };
  const guard = (fn) => (ev) => {
    if (dirty && !confirm("You have marks that are not saved. Change without saving?")) { ev.target.value = ev.target.dataset.prev || ""; return; }
    fn();
  };
  for (const id of ["me-term", "me-class", "me-subject"]) el(id).addEventListener("focus", (ev) => { ev.target.dataset.prev = ev.target.value; });
  el("me-term").onchange = guard(fillEntryClasses); el("me-class").onchange = guard(fillEntrySubjects); el("me-subject").onchange = guard(loadEntry);

  /* ---------- view a class ---------- */
  function fillViewSelects() {
    const cur = el("mv-term").value, t = termsSorted();
    el("mv-term").innerHTML = t.length ? t.map((x) => opt(x.id, x.title + (x.open ? "" : " (closed)"), x.id === cur)).join("") : `<option value="">No term tests yet</option>`;
    const cc = el("mv-class").value;
    el("mv-class").innerHTML = `<option value="">Choose a class</option>` + classes.map((c) => opt(c, c, c === cc)).join("");
  }
  async function refreshView() {
    try { config = await M.loadConfig(); } catch (e) { /* keep the old list */ }
    fillViewSelects(); fillEntrySelects(); loadView();
  }
  async function loadView() {
    const termId = el("mv-term").value, cls = el("mv-class").value;
    view = null; el("mv-out").hidden = true;
    if (!termId || !cls) return;
    say(el("mv-msg"), "Loading…", true);
    try {
      const data = await M.loadClass(termId, cls);
      if (el("mv-term").value !== termId || el("mv-class").value !== cls) return;
      const term = config.terms.find((t) => t.id === termId);
      view = { term, cls, ...M.classTable(inClass(cls), data, M.subjectsFor(config, cls)) };
      const cur = el("mv-subject").value;
      el("mv-subject").innerHTML = `<option value="">All subjects</option>` + view.subs.map((s) => opt(s, s, s === cur)).join("");
      say(el("mv-msg"), "", true);
      renderView();
    } catch (err) { say(el("mv-msg"), err.message, false); }
  }
  const show = (v) => v === "ab" ? `<span class="help">ab</span>` : esc(v);
  function renderView() {
    if (!view) return;
    const subj = el("mv-subject").value, sortBy = el("mv-sort").value;
    el("mv-out").hidden = false;
    const entered = view.subs.filter((s) => view.stats[s].entered);
    el("mv-head").textContent = `${view.term ? view.term.title : ""} · ${view.cls} · ${view.rows.length} students · ${entered.length} of ${view.subs.length} subjects entered`;
    const rows = view.rows.slice();
    if (subj) {
      const val = (r) => (r.m[subj] === "" || r.m[subj] === "ab") ? -1 : +r.m[subj];
      if (sortBy === "rank") rows.sort((a, b) => val(b) - val(a) || a.st.name.localeCompare(b.st.name));
      const st = view.stats[subj];
      el("mv-table").innerHTML = `<thead><tr><th>#</th><th>Adm. no.</th><th>Name</th><th>${esc(subj)}</th><th>Grade</th></tr></thead><tbody>` +
        rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.st.adm)}</td><td>${esc(r.st.name)}</td><td>${show(r.m[subj])}</td><td>${r.m[subj] !== "" && r.m[subj] !== "ab" ? M.gradeLetter(+r.m[subj]) : ""}</td></tr>`).join("") +
        `</tbody><tfoot><tr><th colspan="3">Average</th><th>${st.avg ?? "–"}</th><th></th></tr></tfoot>`;
    } else {
      if (sortBy === "rank") rows.sort((a, b) => (a.place || 1e9) - (b.place || 1e9) || a.st.name.localeCompare(b.st.name));
      const cols = entered.length ? entered : view.subs; // only subjects that have marks
      el("mv-table").innerHTML = `<thead><tr><th>#</th><th>Adm. no.</th><th>Name</th>${cols.map((s) => `<th title="${esc(s)}">${esc(s)}</th>`).join("")}<th>Total</th><th>Average</th><th>Place</th></tr></thead><tbody>` +
        rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.st.adm)}</td><td>${esc(r.st.name)}</td>${cols.map((s) => `<td>${show(r.m[s])}</td>`).join("")}<td><b>${r.n ? r.total : ""}</b></td><td>${r.avg ?? ""}</td><td>${r.place ?? ""}</td></tr>`).join("") +
        `</tbody><tfoot><tr><th colspan="3">Subject average</th>${cols.map((s) => `<th>${view.stats[s].avg ?? "–"}</th>`).join("")}<th colspan="3"></th></tr></tfoot>`;
    }
    const list = subj ? [subj] : view.subs;
    el("mv-stats").innerHTML = `<thead><tr><th>Subject</th><th>Entered by</th><th>Sat</th><th>Absent</th><th>Average</th><th>Highest</th><th>Lowest</th><th>Pass (35+)</th><th>A</th><th>B</th><th>C</th><th>S</th><th>W</th></tr></thead><tbody>` +
      list.map((s) => { const x = view.stats[s]; return `<tr${x.entered ? "" : ' class="skip-row"'}><td>${esc(s)}</td><td>${x.entered ? esc(x.by) + `<br><small class="help">${new Date(x.at).toLocaleDateString()}</small>` : "Not entered"}</td><td>${x.n}</td><td>${x.absent}</td><td>${x.avg ?? "–"}</td><td>${x.max ?? "–"}</td><td>${x.min ?? "–"}</td><td>${x.n ? `${x.pass} (${Math.round((x.pass / x.n) * 100)}%)` : "–"}</td>${["A", "B", "C", "S", "W"].map((g) => `<td>${x.grades[g]}</td>`).join("")}</tr>`; }).join("") + `</tbody>`;
  }
  el("mv-term").onchange = loadView; el("mv-class").onchange = loadView; el("mv-subject").onchange = renderView; el("mv-sort").onchange = renderView;
  el("mv-csv").onclick = () => {
    if (!view) return;
    const subj = el("mv-subject").value, name = `${view.term ? view.term.title : "Marks"} ${view.cls}${subj ? " " + subj : ""}`;
    if (subj) M.csv(name, ["Adm. no.", "Name", subj, "Grade"], view.rows.map((r) => [r.st.adm, r.st.name, r.m[subj], r.m[subj] !== "" && r.m[subj] !== "ab" ? M.gradeLetter(+r.m[subj]) : ""]));
    else M.csv(name, ["Adm. no.", "Name", ...view.subs, "Total", "Average", "Place"], view.rows.map((r) => [r.st.adm, r.st.name, ...view.subs.map((s) => r.m[s]), r.n ? r.total : "", r.avg ?? "", r.place ?? ""]));
  };

  fillEntrySelects(); fillViewSelects();
};
