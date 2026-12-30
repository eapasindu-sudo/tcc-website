/* Term test marks: shared code for admin.html and teacher.html.

   Where things are kept
   - data/marks-key.json (website repo, public file): { v, iv, ct } sealed with the results data key.
     Opened, it is { repo: "owner/name", token } — a GitHub token that can only write the marks repo.
   - In the marks repo (private), every file is sealed with the same data key:
       config.json                     { terms: [...], subjects: { "6-9": [...], "10-11": [...], "12-13": [...] } }
       terms/<termId>/<class>.json     { term, class, subjects: { <subject>: { marks: { <adm>: "72" | "ab" }, by, at } } }
   - Students come from data/students.json (website repo), sealed the same way:
       [{ adm, name, class, ... }]

   One file per class per term. Saving re-reads the file and changes only the one subject, so two teachers
   saving different subjects of the same class at the same time do not overwrite each other. */
window.Marks = (function () {
  const SITE_REPO = "eapasindu-sudo/tcc-website", BRANCH = "main";
  const KEY_PATH = "data/marks-key.json", STUDENTS_PATH = "data/students.json";
  const GROUPS = [["6-9", 6, 9], ["10-11", 10, 11], ["12-13", 12, 13]];
  const DEFAULT_SUBJECTS = {
    "6-9": ["Buddhism", "Sinhala", "English", "Mathematics", "Science", "History", "Geography", "Civic Education",
      "Health & Physical Education", "Tamil", "ICT", "Practical & Technical Skills", "Art", "Music", "Dancing"],
    "10-11": ["Buddhism", "Sinhala", "English", "Mathematics", "Science", "History",
      "Business & Accounting Studies", "Geography", "Civic Education", "Tamil", "Sinhala Literature", "English Literature",
      "Art", "Music", "Dancing", "Drama & Theatre", "ICT", "Agriculture", "Health & Physical Education", "Home Economics"],
    "12-13": ["Combined Mathematics", "Physics", "Chemistry", "Biology", "Agriculture", "Accounting", "Business Studies",
      "Economics", "Sinhala", "Political Science", "Geography", "Buddhist Civilization", "Buddhism", "History", "Logic",
      "Communication & Media", "Art", "ICT", "Engineering Technology", "Bio-systems Technology", "Science for Technology",
      "General English"],
  };
  const TERMS = ["First Term Test", "Second Term Test", "Third Term Test"];

  let dataKey = null, store = null; // store = { repo, token }

  const u8 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const tob64 = (buf) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
  const b64encode = (str) => tob64(new TextEncoder().encode(str));
  const b64decode = (b64) => new TextDecoder().decode(u8(b64.replace(/\n/g, "")));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byNum = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

  async function key() { return crypto.subtle.importKey("raw", u8(dataKey), "AES-GCM", false, ["encrypt", "decrypt"]); }
  async function seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { v: 1, iv: tob64(iv), ct: tob64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(JSON.stringify(obj)))) };
  }
  async function unseal(b) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u8(b.iv) }, await key(), u8(b.ct)))); }

  /* ---- reading the website's own files (public, sealed) ---- */
  async function siteFile(path, ghToken) {
    // straight from GitHub first, so a change made a moment ago is seen; the published copy if that fails
    try {
      const h = { Accept: "application/vnd.github+json" }; if (ghToken) h.Authorization = `Bearer ${ghToken}`;
      const r = await fetch(`https://api.github.com/repos/${SITE_REPO}/contents/${path}?ref=${BRANCH}&t=${Date.now()}`, { headers: h });
      if (r.status === 404) return null;
      if (r.ok) return JSON.parse(b64decode((await r.json()).content));
    } catch (e) { /* fall through */ }
    const r2 = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
    return r2.ok ? r2.json() : null;
  }

  /* ---- the marks repo ---- */
  const api = (path) => `https://api.github.com/repos/${store.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  const hdr = () => ({ Authorization: `Bearer ${store.token}`, Accept: "application/vnd.github+json" });
  function apiError(r) {
    if (r.status === 401) return new Error("The marks token is not valid any more. Ask the admin to enter a new one.");
    if (r.status === 403 || r.status === 404) return new Error("The marks token cannot reach the marks repository. Ask the admin to check it.");
    return new Error("Could not reach GitHub (" + r.status + "). Check the internet connection and try again.");
  }
  async function getFile(path) {
    const r = await fetch(`${api(path)}?ref=${BRANCH}&t=${Date.now()}`, { headers: hdr(), cache: "no-store" });
    if (r.status === 404) return { data: null, sha: null };
    if (!r.ok) throw apiError(r);
    const j = await r.json();
    return { data: await unseal(JSON.parse(b64decode(j.content))), sha: j.sha };
  }
  async function putFile(path, obj, message, sha) {
    const body = { message, branch: BRANCH, content: b64encode(JSON.stringify(await seal(obj)) + "\n") };
    if (sha) body.sha = sha;
    const r = await fetch(api(path), { method: "PUT", headers: hdr(), body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) return false; // someone else saved first
    if (!r.ok) throw apiError(r);
    return true;
  }
  // read, change, write; tries again if another teacher saved in between
  async function update(path, change, message) {
    for (let i = 0; i < 5; i++) {
      const f = await getFile(path);
      const next = change(f.data);
      if (await putFile(path, next, message, f.sha)) return next;
      await new Promise((res) => setTimeout(res, 400 + Math.random() * 800));
    }
    throw new Error("Someone else is saving at the same moment. Wait a few seconds and press Save again.");
  }

  /* ---- setup ---- */
  async function open(dk, ghToken) {
    dataKey = dk; store = null;
    const k = await siteFile(KEY_PATH, ghToken);
    if (!k) return false;
    store = await unseal(k);
    return true;
  }
  function useStore(s) { store = s; }
  async function sealKeyFile(s) { return seal(s); }
  async function checkStore(s) {
    const r = await fetch(`https://api.github.com/repos/${s.repo}`, { headers: { Authorization: `Bearer ${s.token}`, Accept: "application/vnd.github+json" } });
    if (r.status === 401) throw new Error("This token is not valid.");
    if (!r.ok) throw new Error(`This token cannot see the repository "${s.repo}". Check the name and that the token was made for it.`);
    const j = await r.json();
    if (j.permissions && !j.permissions.push) throw new Error("This token can read but not save. Give it Contents: Read and write.");
    return j;
  }

  /* ---- config: term tests and subjects ---- */
  function normConfig(c) {
    c = c || {};
    const subjects = {};
    for (const [g] of GROUPS) subjects[g] = (c.subjects && c.subjects[g] && c.subjects[g].length) ? c.subjects[g] : DEFAULT_SUBJECTS[g].slice();
    return { terms: Array.isArray(c.terms) ? c.terms : [], subjects };
  }
  async function loadConfig() { return normConfig((await getFile("config.json")).data); }
  async function changeConfig(fn, message) { return normConfig(await update("config.json", (c) => { const n = normConfig(c); fn(n); return n; }, message)); }

  /* ---- students ---- */
  async function loadStudents(ghToken) {
    const s = await siteFile(STUDENTS_PATH, ghToken);
    return s ? (await unseal(s)).filter((x) => x && x.adm && x.class) : [];
  }
  const gradeOf = (cls) => { const m = String(cls).match(/\d+/); return m ? +m[0] : 0; };
  const groupOf = (cls) => { const g = gradeOf(cls); const x = GROUPS.find(([, a, b]) => g >= a && g <= b); return x ? x[0] : null; };
  const subjectsFor = (config, cls) => { const g = groupOf(cls); return g ? config.subjects[g] : [...new Set(Object.values(config.subjects).flat())]; };
  const termHasGrade = (term, cls) => !term.grades || !term.grades.length || term.grades.includes(gradeOf(cls));

  /* ---- marks ---- */
  const slug = (s) => String(s).trim().replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "") || "x";
  const classPath = (termId, cls) => `terms/${slug(termId)}/${slug(cls)}.json`;
  async function loadClass(termId, cls) { return (await getFile(classPath(termId, cls))).data || { term: termId, class: cls, subjects: {} }; }
  async function saveSubject(termId, cls, subject, marks, by) {
    // the admin may have closed the test while this page was open
    const config = await loadConfig();
    const term = config.terms.find((t) => t.id === termId);
    if (!term) throw new Error("This term test was removed by the admin.");
    if (!term.open) throw new Error("Mark entry for this term test has been closed by the admin.");
    return update(classPath(termId, cls), (d) => {
      d = d || { term: termId, class: cls, subjects: {} };
      d.subjects = d.subjects || {};
      d.subjects[subject] = { marks, by, at: new Date().toISOString() };
      return d;
    }, `Marks: ${term.title} · ${cls} · ${subject}`);
  }
  // "72", "ab" or "" (not taking the subject / not entered)
  function cleanMark(v) {
    const s = String(v ?? "").trim().toLowerCase();
    if (!s) return { ok: true, v: "" };
    if (/^(ab|a|absent|-)$/.test(s)) return { ok: true, v: "ab" };
    if (/^\d{1,3}(\.\d+)?$/.test(s) && +s <= 100) return { ok: true, v: String(Math.round(+s * 10) / 10) };
    return { ok: false };
  }
  const gradeLetter = (m) => m >= 75 ? "A" : m >= 65 ? "B" : m >= 55 ? "C" : m >= 35 ? "S" : "W";

  /* Table of one class: rows of students with every subject, total, average and place. */
  function classTable(students, data, subjects) {
    const subs = [...subjects, ...Object.keys(data.subjects || {}).filter((s) => !subjects.includes(s))];
    const rows = students.map((st) => {
      const m = {}; let total = 0, n = 0;
      for (const s of subs) {
        const v = data.subjects[s] && data.subjects[s].marks ? data.subjects[s].marks[st.adm] : undefined;
        m[s] = v ?? "";
        if (v !== undefined && v !== "" && v !== "ab") { total += +v; n++; }
      }
      return { st, m, total: Math.round(total * 10) / 10, n, avg: n ? Math.round((total / n) * 100) / 100 : null };
    });
    const ranked = rows.filter((r) => r.n).sort((a, b) => b.total - a.total);
    ranked.forEach((r, i) => { r.place = i && ranked[i - 1].total === r.total ? ranked[i - 1].place : i + 1; });
    const stats = {};
    for (const s of subs) {
      const vals = rows.map((r) => r.m[s]).filter((v) => v !== "" && v !== "ab").map(Number);
      const g = { A: 0, B: 0, C: 0, S: 0, W: 0 }; vals.forEach((v) => g[gradeLetter(v)]++);
      stats[s] = {
        entered: !!data.subjects[s], n: vals.length, absent: rows.filter((r) => r.m[s] === "ab").length,
        avg: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null,
        max: vals.length ? Math.max(...vals) : null, min: vals.length ? Math.min(...vals) : null,
        pass: vals.filter((v) => v >= 35).length, grades: g,
        by: data.subjects[s] ? data.subjects[s].by : "", at: data.subjects[s] ? data.subjects[s].at : "",
      };
    }
    return { subs, rows, stats };
  }

  function csv(name, header, rows) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const text = "\ufeff" + [header.map(q).join(","), ...rows.map((r) => r.map(q).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = name.replace(/[^\w\- ]+/g, "").trim() + ".csv"; a.click();
  }

  return {
    GROUPS, DEFAULT_SUBJECTS, TERMS, esc, byNum,
    open, useStore, sealKeyFile, checkStore, hasStore: () => !!store, storeRepo: () => store && store.repo,
    loadConfig, changeConfig, loadStudents, gradeOf, groupOf, subjectsFor, termHasGrade,
    loadClass, saveSubject, cleanMark, gradeLetter, classTable, csv, slug,
  };
})();
