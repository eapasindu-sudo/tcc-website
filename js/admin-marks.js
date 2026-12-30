/* Term tests on the admin page (admin.html): marks storage, term tests (open / closed for mark entry) and subjects.
   Uses from admin.html: $, say, putFile, token, dataKey. Uses window.Marks (js/marks-core.js).
   admin.html calls adminMarksStart() after signing in. */
window.adminMarksStart = async function () {
  const M = window.Marks, esc = M.esc;
  const el = (id) => document.getElementById(id);
  const card = el("marksCard"); if (!card) return;
  let config = null;

  function showStore(has) {
    el("mkStoreForm").hidden = has; el("mk-main").hidden = !has; el("mk-change-store").hidden = !has;
    el("mk-store-now").textContent = has ? `Marks are saved in the private repository ${M.storeRepo()}.` : "";
  }

  function renderTerms() {
    const terms = config.terms.slice().sort((a, b) => b.year - a.year || b.term - a.term || String(b.created).localeCompare(String(a.created)));
    el("mk-terms").innerHTML = terms.length ? terms.map((t) => `<div class="item" style="grid-template-columns:minmax(0,1fr) auto">
        <div><h3>${esc(t.title)} <span class="mk-pill ${t.open ? "on" : "off"}">${t.open ? "Open for mark entry" : "Closed"}</span></h3>
        <small>Grades: ${t.grades && t.grades.length ? esc(t.grades.join(", ")) : "all"}</small></div>
        <div class="row"><button type="button" class="${t.open ? "ghost" : ""}" data-mktoggle="${esc(t.id)}">${t.open ? "Close mark entry" : "Open mark entry"}</button>
        <button type="button" class="danger" data-mkdel="${esc(t.id)}">Remove</button></div></div>`).join("")
      : `<p class="help">No term tests yet. Add one above.</p>`;
  }
  function renderSubjects() {
    el("mk-subjects").innerHTML = M.GROUPS.map(([g]) => `<label>Grades ${g}<textarea data-mkgroup="${g}" rows="8">${esc(config.subjects[g].join("\n"))}</textarea></label>`).join("");
  }
  function autoTitle() {
    if (el("mk-title").dataset.touched) return;
    el("mk-title").value = `${M.TERMS[+el("mk-term").value - 1]} ${el("mk-year").value}`;
  }

  async function load() {
    el("mkStatus").textContent = ""; el("mkStatus").className = "";
    const has = await M.open(dataKey, token);
    showStore(has);
    if (!has) return;
    config = await M.loadConfig();
    renderTerms(); renderSubjects();
  }

  if (!card.dataset.ready) {
    card.dataset.ready = "1";
    el("mk-year").value = new Date().getFullYear();
    el("mk-grades").innerHTML = [6, 7, 8, 9, 10, 11, 12, 13].map((g) => `<label class="mk-check"><input type="checkbox" value="${g}"${g <= 11 ? " checked" : ""}> ${g}</label>`).join("");
    el("mk-year").oninput = autoTitle; el("mk-term").onchange = autoTitle;
    el("mk-title").oninput = () => { el("mk-title").dataset.touched = "1"; };
    autoTitle();

    el("mk-change-store").onclick = () => { el("mkStoreForm").hidden = false; el("mk-repo").value = M.storeRepo() || el("mk-repo").value; };

    el("mkStoreForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const s = { repo: el("mk-repo").value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/+$/, ""), token: el("mk-token").value.trim() };
      el("mkStoreBtn").disabled = true;
      try {
        if (!/^[\w.-]+\/[\w.-]+$/.test(s.repo)) throw new Error("Write the repository as owner/name, for example eapasindu-sudo/tcc-marks.");
        const info = await M.checkStore(s);
        if (!info.private) throw new Error("This repository is public. Make it private first, so the marks files cannot be seen.");
        if (s.repo.toLowerCase() === "eapasindu-sudo/tcc-website") throw new Error("Use a separate private repository for marks, not the website repository.");
        await putFile("data/marks-key.json", JSON.stringify(await M.sealKeyFile(s)) + "\n", "Update marks storage");
        M.useStore(s);
        el("mk-token").value = "";
        config = await M.loadConfig();
        showStore(true); renderTerms(); renderSubjects();
        say(el("mkStatus"), "Saved. Teachers can enter marks once a term test is open (the website takes about a minute to update).", true);
      } catch (err) { say(el("mkStatus"), err.message, false); }
      el("mkStoreBtn").disabled = false;
    };

    el("mkTermForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const year = +el("mk-year").value, term = +el("mk-term").value, title = el("mk-title").value.trim();
      const grades = [...el("mk-grades").querySelectorAll("input:checked")].map((x) => +x.value);
      if (!grades.length) { say(el("mkStatus"), "Tick at least one grade.", false); return; }
      el("mkAddBtn").disabled = true;
      try {
        const id = M.slug(`${year}-T${term}-${Date.now().toString(36)}`);
        config = await M.changeConfig((c) => {
          if (c.terms.some((t) => t.title.toLowerCase() === title.toLowerCase())) throw new Error("A term test with this name already exists.");
          c.terms.push({ id, title, year, term, grades, open: true, created: new Date().toISOString() });
        }, "Add term test: " + title);
        renderTerms();
        delete el("mk-title").dataset.touched; autoTitle();
        say(el("mkStatus"), `Added "${title}". It is open, so teachers can enter marks now.`, true);
      } catch (err) { say(el("mkStatus"), err.message, false); }
      el("mkAddBtn").disabled = false;
    };

    el("mk-terms").onclick = async (ev) => {
      const tg = ev.target.closest("[data-mktoggle]"), del = ev.target.closest("[data-mkdel]");
      if (tg) {
        tg.disabled = true;
        try {
          let now;
          config = await M.changeConfig((c) => { const t = c.terms.find((x) => x.id === tg.dataset.mktoggle); if (t) { t.open = !t.open; now = t; } }, "Open/close term test");
          renderTerms();
          if (now) say(el("mkStatus"), now.open ? `"${now.title}" is open. Teachers can enter and change marks.` : `"${now.title}" is closed. Teachers can still view the marks but cannot change them.`, true);
        } catch (err) { say(el("mkStatus"), err.message, false); tg.disabled = false; }
      }
      if (del) {
        if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "Click again to remove"; return; }
        del.disabled = true;
        try {
          config = await M.changeConfig((c) => { c.terms = c.terms.filter((x) => x.id !== del.dataset.mkdel); }, "Remove term test");
          renderTerms();
          say(el("mkStatus"), "Removed from the list. Marks already entered stay saved in the marks repository.", true);
        } catch (err) { say(el("mkStatus"), err.message, false); del.disabled = false; }
      }
    };

    el("mkSubjBtn").onclick = async () => {
      el("mkSubjBtn").disabled = true;
      try {
        const lists = {};
        el("mk-subjects").querySelectorAll("[data-mkgroup]").forEach((t) => { lists[t.dataset.mkgroup] = [...new Set(t.value.split("\n").map((x) => x.trim()).filter(Boolean))]; });
        config = await M.changeConfig((c) => { for (const g in lists) if (lists[g].length) c.subjects[g] = lists[g]; }, "Update subjects");
        renderSubjects();
        say(el("mkStatus"), "Subjects saved.", true);
      } catch (err) { say(el("mkStatus"), err.message, false); }
      el("mkSubjBtn").disabled = false;
    };
  }

  try { await load(); } catch (err) { say(el("mkStatus"), err.message, false); }
};
