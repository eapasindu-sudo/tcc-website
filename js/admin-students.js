/* Student details on the admin page (admin.html).
   Saved in data/students.json, encrypted with the results key (seal/unseal in admin.html),
   so the list can only be read after signing in as admin.
   Uses these from admin.html: $, esc, say, seal, unseal, getJSON, putFile, readTable, dataKey. */
(function () {
  const PATH = "data/students.json";
  const FIELDS = [
    ["adm", "Admission no.", /admission|adm\.?\s*no|^adm|ඇතුළත්|ඇතුලත්|ඇ\.?\s*අ/i],
    ["name", "Full name", /name|නම/i],
    ["class", "Class", /^class|^cls|grade|පන්තිය|ශ්‍රේණිය/i],
    ["gender", "Gender", /gender|sex|ස්ත්‍රී|පුරුෂ/i],
    ["dob", "Date of birth", /birth|\bdob\b|උපන්/i],
    ["guardian", "Parent / guardian", /guardian|parent|father|mother|භාරකරු|දෙමාපිය|පියා|මව/i],
    ["phone", "Phone", /phone|mobile|tel|contact|දුරකථන/i],
    ["address", "Address", /address|ලිපිනය/i],
  ];
  let students = [], sha = null, editing = null, loadedOnce = false;

  const clean = (v) => String(v ?? "").trim();
  const normGender = (v) => { const g = clean(v).toUpperCase(); return /^(M|MALE|BOY|පිරිමි|පුරුෂ)/.test(g) ? "M" : /^(F|FEMALE|GIRL|ගැහැණු|ස්ත්‍රී)/.test(g) ? "F" : ""; };
  const normDob = (v) => typeof v === "number" ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : clean(v);
  const byClassThenName = (a, b) => a.class.localeCompare(b.class, undefined, { numeric: true }) || a.name.localeCompare(b.name);

  async function load() {
    const j = await getJSON(PATH, null);
    sha = j.sha;
    students = j.data ? await unseal(j.data) : [];
    loadedOnce = true;
    render();
  }
  async function save(list, message) {
    // re-read first so another browser's changes are not lost
    const j = await getJSON(PATH, null);
    await putFile(PATH, JSON.stringify(await seal(list.slice().sort(byClassThenName))) + "\n", message, j.sha);
    students = list.slice().sort(byClassThenName);
  }

  function filtered() {
    const q = $("s-q").value.trim().toLowerCase(), c = $("s-fclass").value;
    return students.filter((s) => (!c || s.class === c) && (!q || s.name.toLowerCase().includes(q) || s.adm.toLowerCase().includes(q)));
  }
  function render() {
    const classes = [...new Set(students.map((s) => s.class).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const cur = $("s-fclass").value;
    $("s-fclass").innerHTML = `<option value="">All classes</option>` + classes.map((c) => `<option${c === cur ? " selected" : ""}>${esc(c)}</option>`).join("");
    const rows = filtered();
    $("s-count").textContent = `${rows.length} of ${students.length} students`;
    $("s-table").innerHTML = students.length
      ? `<thead><tr>${FIELDS.map((f) => `<th>${f[1]}</th>`).join("")}<th></th></tr></thead><tbody>${rows.map((s) => `<tr>${FIELDS.map(([k]) => `<td>${esc(k === "gender" ? ({ M: "Male", F: "Female" }[s[k]] || "") : s[k])}</td>`).join("")}
          <td><button type="button" class="ghost" data-sedit="${esc(s.adm)}">Edit</button> <button type="button" class="danger" data-sdel="${esc(s.adm)}">Delete</button></td></tr>`).join("")}</tbody>`
      : `<tbody><tr><td class="help">No students saved yet.</td></tr></tbody>`;
  }

  function readForm() { const s = {}; FIELDS.forEach(([k]) => { s[k] = clean($("s-" + k).value); }); return s; }
  function resetForm() {
    editing = null; FIELDS.forEach(([k]) => { $("s-" + k).value = ""; });
    $("sFormTitle").textContent = "Add a student"; $("sSaveBtn").textContent = "Add student"; $("sCancelBtn").hidden = true;
  }
  $("sCancelBtn").onclick = resetForm;

  $("sForm").onsubmit = async (ev) => {
    ev.preventDefault();
    const s = readForm();
    if (students.some((x) => x.adm.toLowerCase() === s.adm.toLowerCase() && x.adm !== editing)) return say($("sStatus"), `Admission no. ${s.adm} is already saved. Use Edit to change that student.`, false);
    $("sSaveBtn").disabled = true;
    try {
      await load();
      const list = students.filter((x) => x.adm !== editing);
      list.push(s);
      await save(list, (editing ? "Update" : "Add") + " student details");
      say($("sStatus"), `Saved ${s.name} (${s.adm}).`, true);
      resetForm(); render();
    } catch (err) { say($("sStatus"), err.message, false); }
    $("sSaveBtn").disabled = false;
  };

  $("s-table").onclick = async (ev) => {
    const ed = ev.target.closest("[data-sedit]"), del = ev.target.closest("[data-sdel]");
    if (ed) {
      const s = students.find((x) => x.adm === ed.dataset.sedit); if (!s) return;
      editing = s.adm; FIELDS.forEach(([k]) => { $("s-" + k).value = s[k] || ""; });
      $("sFormTitle").textContent = "Edit " + s.name; $("sSaveBtn").textContent = "Save changes"; $("sCancelBtn").hidden = false;
      $("studentsCard").scrollIntoView({ behavior: "smooth" });
    }
    if (del) {
      if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "Click again to delete"; return; }
      del.disabled = true;
      try {
        await load();
        const s = students.find((x) => x.adm === del.dataset.sdel);
        await save(students.filter((x) => x.adm !== del.dataset.sdel), "Delete student details");
        say($("sStatus"), `Deleted ${s ? s.name : "student"}.`, true); render();
      } catch (err) { say($("sStatus"), err.message, false); del.disabled = false; }
    }
  };

  $("s-file").onchange = async () => {
    const f = $("s-file").files[0]; if (!f) return;
    try {
      const rows = await readTable(f);
      // header row = first row (within 15) that has an admission number or name heading
      let h = rows.slice(0, 15).findIndex((r) => r.some((c) => /admission|ඇතුළත්|ඇතුලත්|name|නම/i.test(String(c))));
      if (h < 0) throw new Error("Could not find the heading row. The file needs columns such as Admission No and Name.");
      const head = rows[h].map(clean), used = new Set(), col = {};
      FIELDS.forEach(([k, , re]) => { const i = head.findIndex((x, j) => !used.has(j) && re.test(x)); if (i >= 0) { col[k] = i; used.add(i); } });
      if (col.adm === undefined || col.name === undefined) throw new Error("The file needs an Admission No column and a Name column.");
      const incoming = rows.slice(h + 1).map((r) => {
        const s = {}; FIELDS.forEach(([k]) => { const v = col[k] === undefined ? "" : r[col[k]]; s[k] = k === "gender" ? normGender(v) : k === "dob" ? normDob(v) : clean(v); });
        return s;
      }).filter((s) => s.adm && s.name);
      if (!incoming.length) throw new Error("No students found in this file.");
      say($("sStatus"), `Saving ${incoming.length} students…`, true);
      await load();
      const map = new Map(students.map((s) => [s.adm.toLowerCase(), s]));
      let added = 0, updated = 0;
      incoming.forEach((s) => {
        const key = s.adm.toLowerCase(), old = map.get(key);
        if (old) { updated++; FIELDS.forEach(([k]) => { if (!s[k]) s[k] = old[k] || ""; }); } else added++;
        map.set(key, s);
      });
      await save([...map.values()], "Upload student details");
      say($("sStatus"), `Saved: ${added} new, ${updated} updated. Columns found: ${FIELDS.filter(([k]) => col[k] !== undefined).map((f) => f[1]).join(", ")}.`, true);
      render();
    } catch (err) { say($("sStatus"), err.message || "Could not read this file.", false); }
    $("s-file").value = "";
  };

  $("s-q").oninput = render; $("s-fclass").onchange = render;
  $("s-csv").onclick = () => {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "\ufeff" + [FIELDS.map((f) => q(f[1])).join(","), ...filtered().map((s) => FIELDS.map(([k]) => q(s[k])).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "Students" + ($("s-fclass").value ? " " + $("s-fclass").value : "") + ".csv"; a.click();
  };

  // load the list once the admin has signed in (the #app section becomes visible)
  const app = $("app");
  const tryLoad = () => { if (!app.hidden && dataKey && !loadedOnce) load().catch(() => say($("sStatus"), "Could not open the saved student list.", false)); };
  new MutationObserver(tryLoad).observe(app, { attributes: true, attributeFilter: ["hidden"] });
  tryLoad();
})();
