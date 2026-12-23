/* Saved A/L results for the A/L Results Analyzer (al-results.html).
   The admin saves the loaded Excel sheet to data/al-results/, encrypted with the same results key
   the admin page uses for exam results (kept inside data/admin-key.json and data/teachers.json).
   Admin and teachers sign in with their usual username and password to open saved results.
   Only the admin (who holds the GitHub token) can save or delete. */
(function () {
  const OWNER = "eapasindu-sudo", REPO = "tcc-website", BRANCH = "main", DIR = "data/al-results";
  const $ = (id) => document.getElementById(id);
  let token = "", dataKey = null, who = "", list = [], listSha = null;

  // chunked base64 so large sheets don't overflow the call stack
  const bytesToB64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const b64ToBytes = (b64) => { const s = atob(b64.replace(/\s/g, "")); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const textToB64 = (t) => bytesToB64(new TextEncoder().encode(t));
  const b64ToText = (b) => new TextDecoder().decode(b64ToBytes(b));
  const say = (el, text, ok) => { el.className = "sv-msg " + (ok ? "ok" : "err"); el.textContent = text; };

  async function deriveKey(user, pass, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(user.trim().toLowerCase() + "\n" + pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  }
  async function unlock(user, pass, k) {
    const key = await deriveKey(user, pass, b64ToBytes(k.salt), k.iter);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(k.iv) }, key, b64ToBytes(k.ct)));
  }
  const dk = () => crypto.subtle.importKey("raw", b64ToBytes(dataKey), "AES-GCM", false, ["encrypt", "decrypt"]);
  async function seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await dk(), new TextEncoder().encode(JSON.stringify(obj)));
    return { v: 1, iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
  }
  async function unseal(b) {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(b.iv) }, await dk(), b64ToBytes(b.ct))));
  }

  /* ---------- reading and writing files ---------- */
  const api = (path) => `https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`;
  const ghHeaders = () => ({ Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" });
  // The admin reads straight from GitHub (sees new saves at once); teachers read the published site files.
  async function readJSON(path) {
    if (token) {
      const r = await fetch(`${api(path)}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders() });
      if (r.status === 404) return { data: null, sha: null };
      if (!r.ok) throw new Error("GitHub (" + r.status + ")");
      const j = await r.json();
      // files over 1 MB come without content; fetch them as raw
      if (!j.content && j.download_url) {
        const r2 = await fetch(`${api(path)}?ref=${BRANCH}&t=${Date.now()}`, { headers: { ...ghHeaders(), Accept: "application/vnd.github.raw" } });
        return { data: await r2.json(), sha: j.sha };
      }
      return { data: JSON.parse(b64ToText(j.content)), sha: j.sha };
    }
    const r = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
    if (r.status === 404) return { data: null, sha: null };
    if (!r.ok) throw new Error("load (" + r.status + ")");
    return { data: await r.json(), sha: null };
  }
  async function putFile(path, text, message, sha) {
    if (sha === undefined) { const r0 = await fetch(`${api(path)}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders() }); sha = r0.ok ? (await r0.json()).sha : null; }
    const body = { message, branch: BRANCH, content: textToB64(text) }; if (sha) body.sha = sha;
    const r = await fetch(api(path), { method: "PUT", headers: ghHeaders(), body: JSON.stringify(body) });
    if (!r.ok) throw new Error(r.status === 403 || r.status === 404 ? "මෙම token එකට website එක වෙනස් කරන්න බැහැ." : "Save failed (" + r.status + ").");
    return (await r.json()).content.sha;
  }
  async function delFile(path, message) {
    const r0 = await fetch(`${api(path)}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders() }); if (!r0.ok) return;
    await fetch(api(path), { method: "DELETE", headers: ghHeaders(), body: JSON.stringify({ message, branch: BRANCH, sha: (await r0.json()).sha }) });
  }

  /* ---------- sign in ---------- */
  function restoreSession() {
    try {
      const t = sessionStorage.getItem("tcc-admin-token"), k = sessionStorage.getItem("tcc-admin-dk");
      if (t && k) { token = t; dataKey = k; who = "Admin"; return true; }
      const s = JSON.parse(sessionStorage.getItem("tcc-teacher") || "null");
      if (s && s.k) { dataKey = s.k; who = s.n || "Teacher"; return true; }
    } catch (e) {}
    return false;
  }
  async function getStatic(path) { const r = await fetch(path + "?t=" + Date.now(), { cache: "no-store" }); return r.ok ? r.json() : null; }

  $("sv-login-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const user = $("sv-user").value, pass = $("sv-pass").value;
    $("sv-login-btn").disabled = true; say($("sv-login-msg"), "Sign in වෙමින්…", true);
    try {
      let ok = false;
      const adminKey = await getStatic("data/admin-key.json");
      if (adminKey) {
        try {
          const o = JSON.parse(await unlock(user, pass, adminKey));
          if (o && o.k) { token = o.t; dataKey = o.k; who = "Admin"; ok = true; }
        } catch (e) {}
      }
      if (!ok) {
        const teachers = (await getStatic("data/teachers.json")) || [];
        const t = teachers.find((x) => x.u === user.trim().toLowerCase());
        if (t) { try { dataKey = await unlock(user, pass, t); who = t.name; ok = true; } catch (e) {} }
      }
      if (!ok) throw new Error("Username හෝ password වැරදියි.");
      try {
        if (token) { sessionStorage.setItem("tcc-admin-token", token); sessionStorage.setItem("tcc-admin-dk", dataKey); }
        else sessionStorage.setItem("tcc-teacher", JSON.stringify({ k: dataKey, n: who }));
      } catch (e) {}
      $("sv-pass").value = ""; say($("sv-login-msg"), "", true);
      await showApp();
    } catch (err) { say($("sv-login-msg"), err.message, false); }
    $("sv-login-btn").disabled = false;
  });
  $("sv-logout").addEventListener("click", (ev) => {
    ev.preventDefault();
    try { ["tcc-admin-token", "tcc-admin-dk", "tcc-teacher"].forEach((k) => sessionStorage.removeItem(k)); } catch (e) {}
    token = ""; dataKey = null; who = "";
    $("sv-app").hidden = true; $("sv-login").hidden = false;
  });

  /* ---------- list, open, save, delete ---------- */
  async function loadList() {
    const r = await readJSON(`${DIR}/index.json`);
    listSha = r.sha;
    list = r.data ? await unseal(r.data) : [];
  }
  function renderList() {
    const box = $("sv-list");
    if (!list.length) { box.innerHTML = `<p class="sv-help">තවම කිසිම A/L ප්‍රතිඵලයක් save කර නැත.</p>`; return; }
    box.innerHTML = list.slice().sort((a, b) => String(b.saved).localeCompare(String(a.saved))).map((e) => `
      <div class="sv-item">
        <div class="yr">${esc(e.year)}</div>
        <div class="tx"><b>${esc(e.title)}</b><small>${esc(e.count)} සිසුන් · ${esc(e.school || "")} · Save කළේ ${esc(new Date(e.saved).toLocaleDateString())}</small></div>
        <button class="dl-btn full" data-open="${esc(e.id)}">📊 Open</button>
        ${token ? `<button class="dl-btn del" data-del="${esc(e.id)}">🗑 Delete</button>` : ""}
      </div>`).join("");
  }
  function updateSaveCard() {
    const can = !!token;
    $("sv-save-card").hidden = !can;
    if (!can) return;
    const loaded = typeof LAST_ROWS !== "undefined" && LAST_ROWS && ALL.length;
    $("sv-save-btn").disabled = !loaded;
    $("sv-save-info").textContent = loaded
      ? `දැනට load කර ඇති "${LAST_FILE}" (සිසුන් ${ALL.length}) website එකේ encrypt කර save වේ. Admin සහ teachers ට පමණක් sign in වී open කළ හැක.`
      : "පළමුව Home / Upload එකෙන් A/L Excel file එක load කරන්න. ඉන්පසු මෙතනින් save කරන්න.";
    if (!$("sv-year").value) $("sv-year").value = new Date().getFullYear();
  }
  async function showApp() {
    $("sv-login").hidden = true; $("sv-app").hidden = false;
    $("sv-who").innerHTML = `Signed in: <strong>${esc(who)}</strong>`;
    updateSaveCard();
    $("sv-list").innerHTML = `<p class="sv-help">Loading…</p>`; say($("sv-list-msg"), "", true);
    try { await loadList(); renderList(); }
    catch (e) { $("sv-list").innerHTML = ""; say($("sv-list-msg"), "Save කළ ප්‍රතිඵල open කරන්න බැරි වුණා. නැවත sign in වී බලන්න.", false); }
  }
  window.alSavedShow = function () {
    if (dataKey) showApp(); else { $("sv-login").hidden = false; $("sv-app").hidden = true; }
  };

  $("sv-save-btn").addEventListener("click", async () => {
    const title = $("sv-title").value.trim() || `${$("sv-year").value} A/L ප්‍රතිඵල`, year = $("sv-year").value;
    const id = `al-${year}-${Date.now().toString(36)}`;
    $("sv-save-btn").disabled = true; say($("sv-save-msg"), "Save වෙමින්…", true);
    try {
      const payload = { school: SCHOOL_NAME, file: LAST_FILE, rows: LAST_ROWS };
      await putFile(`${DIR}/${id}.json`, JSON.stringify(await seal(payload)) + "\n", "Save A/L results analysis", null);
      await loadList();
      list.push({ id, title, year, school: SCHOOL_NAME, file: LAST_FILE, count: ALL.length, saved: new Date().toISOString() });
      listSha = await putFile(`${DIR}/index.json`, JSON.stringify(await seal(list)) + "\n", "Update A/L results list", listSha);
      say($("sv-save-msg"), `"${title}" save විය. Teachers ට විනාඩියකින් පමණ පෙනේ.`, true);
      $("sv-title").value = ""; renderList();
    } catch (err) { say($("sv-save-msg"), err.message, false); }
    $("sv-save-btn").disabled = false;
  });

  $("sv-list").addEventListener("click", async (ev) => {
    const open = ev.target.closest("[data-open]"), del = ev.target.closest("[data-del]");
    if (open) {
      const e = list.find((x) => x.id === open.dataset.open); if (!e) return;
      open.disabled = true; document.getElementById("loading").classList.add("show");
      try {
        const r = await readJSON(`${DIR}/${e.id}.json`);
        if (!r.data) throw new Error("missing");
        const p = await unseal(r.data);
        parseRows(p.rows);
        LAST_ROWS = p.rows; LAST_FILE = p.file || e.title;
        if (p.school) setSchoolName(p.school);
        document.getElementById("load-status").textContent = `✅ ${ALL.length} සිසුන් load විය (${e.title})`;
        document.getElementById("loading").classList.remove("show");
        showPage("dashboard");
      } catch (err) {
        document.getElementById("loading").classList.remove("show");
        say($("sv-list-msg"), "මෙම ප්‍රතිඵල open කරන්න බැරි වුණා. (Save කර විනාඩියක් ඇතුළත නම් ටිකකින් නැවත උත්සාහ කරන්න.)", false);
      }
      open.disabled = false;
    }
    if (del) {
      if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "නැවත click කරන්න"; return; }
      del.disabled = true;
      try {
        await loadList();
        const e = list.find((x) => x.id === del.dataset.del);
        list = list.filter((x) => x.id !== del.dataset.del);
        listSha = await putFile(`${DIR}/index.json`, JSON.stringify(await seal(list)) + "\n", "Update A/L results list", listSha);
        await delFile(`${DIR}/${del.dataset.del}.json`, "Delete A/L results analysis");
        say($("sv-list-msg"), `"${e ? e.title : ""}" delete විය.`, true); renderList();
      } catch (err) { say($("sv-list-msg"), err.message, false); del.disabled = false; }
    }
  });

  /* used by the year comparison page (al-advanced.js) */
  window.alSaved = {
    signedIn: () => !!dataKey,
    getList: async () => { await loadList(); return list.slice(); },
    loadRows: async (id) => {
      const e = list.find((x) => x.id === id);
      const r = await readJSON(`${DIR}/${id}.json`);
      if (!r.data) throw new Error("missing");
      return { e, rows: (await unseal(r.data)).rows };
    },
  };

  restoreSession();
})();
