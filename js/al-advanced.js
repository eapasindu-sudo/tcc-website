/* Advanced analysis for the A/L Results Analyzer:
   - Insights: automatic key findings, students who missed by one subject, result patterns,
     Z-score spread, and how each subject compares with the school average.
   - Year comparison: compares results saved on the website (needs admin or teacher sign in). */
(function () {
  const $ = (id) => document.getElementById(id);
  const MIN_SITTERS = 3; // a subject needs at least this many sitters to count as "best" or "weakest"

  /* ================= INSIGHTS ================= */
  function nearMiss(data) {
    // appeared, not qualified, and failed exactly one subject while passing the other two
    return data.filter((s) => !s.isAbsent && !s.isQualified)
      .map((s) => ({ s, failed: s.subjects.filter((x) => x && (x.grade === 'F' || x.grade === '+')), passed: s.subjects.filter((x) => x && 'ABCS'.includes(x.grade)) }))
      .filter((o) => o.passed.length === 2 && o.failed.length === 1);
  }
  function patternCounts(data) {
    const m = {};
    data.filter((s) => !s.isAbsent).forEach((s) => { const p = resultPattern(s); m[p] = (m[p] || 0) + 1; });
    const score = (p) => p.split(' ').reduce((t, x) => t + (+x[0]) * ({ A: 100, B: 10, C: 1, S: 0.1, F: 0 }[x[1]] || 0), 0);
    return Object.entries(m).sort((a, b) => score(b[0]) - score(a[0]) || b[1] - a[1]);
  }
  const Z_BANDS = [[-99, -1, '< -1.0'], [-1, -0.5, '-1.0 – -0.5'], [-0.5, 0, '-0.5 – 0'], [0, 0.5, '0 – 0.5'], [0.5, 1, '0.5 – 1.0'], [1, 1.5, '1.0 – 1.5'], [1.5, 2, '1.5 – 2.0'], [2, 99, '≥ 2.0']];
  function zBands(data) {
    const z = data.filter((s) => !s.isAbsent && s.zscore !== null).map((s) => s.zscore);
    return Z_BANDS.map(([a, b, l]) => ({ label: l, count: z.filter((v) => v >= a && v < b).length }));
  }
  function findings(data) {
    const o = summarize(data), out = [];
    if (!o.appeared) return ['පෙනී සිටි සිසුන් නැත.'];
    out.push(`පෙනී සිටි සිසුන් <b>${o.appeared}</b> දෙනාගෙන් <b>${o.qualified}</b> දෙනෙක් (<b>${fmtPct(o.pr)}</b>) විශ්වවිද්‍යාල වරම් ලබා ඇත.`);
    const subs = allSubjectStats(data).filter((s) => s.present >= MIN_SITTERS).sort((a, b) => b.pr - a.pr);
    if (subs.length) {
      const b = subs[0], w = subs[subs.length - 1];
      out.push(`ඉහළම සමත් අනුපාතය: <b>${esc(subjectName(b.code))}</b> (${fmtPct(b.pr)}, සිසුන් ${b.present}).`);
      if (w !== b) out.push(`අවධානය යොමු කළ යුතු විෂය: <b>${esc(subjectName(w.code))}</b> (සමත් ${fmtPct(w.pr)}, F ${w.grades.F}).`);
      const ab = subs.slice().sort((x, y) => y.abPct - x.abPct)[0];
      if (ab && ab.abPct > 0) out.push(`වැඩිම A/B ප්‍රතිශතය: <b>${esc(subjectName(ab.code))}</b> (${fmtPct(ab.abPct)}).`);
    }
    const ss = streamSummaries().filter((s) => s.appeared >= MIN_SITTERS).sort((a, b) => b.pr - a.pr);
    if (ss.length > 1) out.push(`හොඳම Stream: <b>${esc(ss[0].stream)}</b> (${fmtPct(ss[0].pr)}), අඩුම: <b>${esc(ss[ss.length - 1].stream)}</b> (${fmtPct(ss[ss.length - 1].pr)}).`);
    const m = data.filter((s) => s.gender === 'M'), f = data.filter((s) => s.gender === 'F');
    const sm = summarize(m), sf = summarize(f);
    if (sm.appeared && sf.appeared) out.push(`පිරිමි සමත් අනුපාතය ${fmtPct(sm.pr)}, ගැහැණු ${fmtPct(sf.pr)} (වෙනස ${Math.abs(sm.pr - sf.pr).toFixed(1)}%).`);
    const a1 = summarize(data.filter((s) => s.attempt === 1)), a2 = summarize(data.filter((s) => s.attempt === 2));
    if (a1.appeared && a2.appeared) out.push(`පළමු වර සමත් අනුපාතය ${fmtPct(a1.pr)}, දෙවන වර ${fmtPct(a2.pr)}.`);
    const nm = nearMiss(data).length;
    if (nm) out.push(`<b>${nm}</b> දෙනෙක් එක් විෂයකින් පමණක් වරම අහිමි කරගෙන ඇත (පහත ලැයිස්තුව).`);
    const threeA = data.filter((s) => !s.isAbsent && s.subjects.filter((x) => x && x.grade === 'A').length === 3).length;
    if (threeA) out.push(`A සාමාර්ථ 3ක් ලබාගත් සිසුන්: <b>${threeA}</b>.`);
    const cgtFail = data.filter((s) => s.isQualified && s.cgtStatus === 'marks' && s.cgtMarks < 30).length;
    if (cgtFail) out.push(`විෂය 3ම සමත් වුවත් Common General Test ලකුණු 30ට අඩු සිසුන්: <b>${cgtFail}</b>.`);
    return out;
  }
  function subjectGap(data) {
    const o = summarize(data);
    const avgPr = (() => { const s = allSubjectStats(data); const p = s.reduce((t, x) => t + x.pass, 0), n = s.reduce((t, x) => t + x.present, 0); return pct(p, n); })();
    return { avgPr, list: allSubjectStats(data).filter((s) => s.present > 0).map((s) => ({ s, gap: s.pr - avgPr })).sort((a, b) => b.gap - a.gap), o };
  }
  function cfgGap(g) {
    return { type: 'bar', data: { labels: g.list.map((x) => x.s.code + ' - ' + subjShort(x.s.code)),
      datasets: [{ label: 'පාසල් සාමාන්‍යයට වඩා වෙනස (%)', data: g.list.map((x) => +x.gap.toFixed(1)), backgroundColor: g.list.map((x) => x.gap >= 0 ? '#22c55e' : '#ef4444'),
        valueLabels: g.list.map((x) => (x.gap >= 0 ? '+' : '') + x.gap.toFixed(1) + '%') }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { y: { ticks: { autoSkip: false, font: { size: 12, weight: 'bold' } } } }, layout: { padding: { top: 10, right: 70, bottom: 4, left: 4 } } } };
  }
  function cfgZ(b) {
    return { type: 'bar', data: { labels: b.map((x) => x.label), datasets: [{ label: 'සිසුන් ගණන', data: b.map((x) => x.count), backgroundColor: b.map((_, i) => rainbow(i)) }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } };
  }
  function nearMissTable(list) {
    if (!list.length) return '<p style="padding:20px;text-align:center;color:var(--muted)">එක් විෂයකින් අසමත් වූ සිසුන් නැත</p>';
    return `<table><thead><tr><th>#</th><th>සිසුවාගේ නම</th><th>Index No</th><th>Stream</th><th>සමත් විෂය</th><th>අසමත් විෂය</th><th>Attempt</th></tr></thead><tbody>
      ${list.map((o, i) => `<tr class="clickable" onclick="openStudentModal(${o.s.id})"><td>${i + 1}</td><td class="name-cell"><strong>${esc(o.s.name)}</strong></td><td>${esc(o.s.indexNo)}</td><td>${esc(o.s.stream)}</td>
        <td>${o.passed.map(subjectCellHtml).join(' ')}</td><td>${o.failed.map(subjectCellHtml).join(' ')}</td><td>${o.s.attempt}</td></tr>`).join('')}</tbody></table>`;
  }
  function patternTable(p, appeared) {
    return `<table><thead><tr><th>ප්‍රතිඵල රටාව</th><th>සිසුන් ගණන</th><th>%</th></tr></thead><tbody>
      ${p.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${v}</td><td>${fmtPct(pct(v, appeared))}</td></tr>`).join('')}</tbody></table>`;
  }
  window.renderInsights = function () {
    const data = getData(), o = summarize(data), nm = nearMiss(data), g = subjectGap(data), zb = zBands(data);
    $('in-findings').innerHTML = `<ul class="in-list">${findings(data).map((t) => `<li>${t}</li>`).join('')}</ul>`;
    $('in-stats').innerHTML = `
      <div class="stat-card pass"><div class="lbl">සමත් අනුපාතය</div><div class="val">${fmtPct(o.pr)}</div><div class="sub">${o.qualified} / ${o.appeared}</div></div>
      <div class="stat-card orange"><div class="lbl">එක් විෂයකින් අසමත්</div><div class="val">${nm.length}</div><div class="sub">Missed by one subject</div></div>
      <div class="stat-card purple"><div class="lbl">විෂය සමත් අනුපාතය</div><div class="val">${fmtPct(g.avgPr)}</div><div class="sub">All subject sittings</div></div>
      <div class="stat-card pink"><div class="lbl">Z-Score > 0</div><div class="val">${data.filter((s) => !s.isAbsent && s.zscore > 0).length}</div><div class="sub">Above national average</div></div>`;
    $('in-gap-wrap').style.height = subjChartHeight(g.list.length) + 'px';
    const cg = cfgGap(g); mkChart('chart-in-gap', cg.type, cg.data, cg.options);
    const cz = cfgZ(zb); mkChart('chart-in-z', cz.type, cz.data, cz.options);
    $('in-near').innerHTML = nearMissTable(nm);
    $('in-pattern').innerHTML = patternTable(patternCounts(data), o.appeared);
  };
  window.dlInsightsPDF = function () {
    const data = getData(), g = subjectGap(data), nm = nearMiss(data), o = summarize(data);
    const body = `<h2 style="font-size:13px;color:#0d1b3e;margin:6px 0 8px">💡 ප්‍රධාන නිරීක්ෂණ</h2><ul style="font-size:11.5px;line-height:1.8;padding-left:18px">${findings(data).map((t) => `<li>${t}</li>`).join('')}</ul>`
      + pdfChartBlock('📊 පාසල් සාමාන්‍යයට සාපේක්ෂව විෂය', cfgImage(cfgGap(g), 760, Math.max(260, g.list.length * 30 + 60)))
      + pdfChartBlock('📈 Z-Score ව්‍යාප්තිය', cfgImage(cfgZ(zBands(data)), 760, 280))
      + `<h2 style="font-size:13px;color:#0d1b3e;margin:18px 0 8px">⚠ එක් විෂයකින් අසමත් සිසුන් (${nm.length})</h2>`
      + `<table><thead><tr><th>#</th><th>Name</th><th>Index</th><th>Stream</th><th>Passed</th><th>Failed</th></tr></thead><tbody>${nm.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.s.name)}</td><td>${esc(x.s.indexNo)}</td><td>${esc(x.s.stream)}</td><td>${x.passed.map(pdfSubj).join(', ')}</td><td>${x.failed.map(pdfSubj).join(', ')}</td></tr>`).join('')}</tbody></table>`
      + `<h2 style="font-size:13px;color:#0d1b3e;margin:18px 0 8px">🔢 ප්‍රතිඵල රටා</h2><table><thead><tr><th>Pattern</th><th>Students</th><th>%</th></tr></thead><tbody>${patternCounts(data).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td><td>${fmtPct(pct(v, o.appeared))}</td></tr>`).join('')}</tbody></table>`;
    printReport('Insights — A/L ප්‍රතිඵල විශ්ලේෂණය', pdfSubtitle('Advanced Insights'), sbox('pass', fmtPct(o.pr), 'Pass Rate') + sbox('orange', nm.length, 'Missed by 1') + sbox('purple', fmtPct(g.avgPr), 'Subject Pass Rate'), body);
  };
  window.dlNearMissCSV = function () {
    const rows = [['#', 'Name', 'Index No', 'Gender', 'Stream', 'Passed subjects', 'Failed subject', 'Attempt']];
    nearMiss(getData()).forEach((o, i) => rows.push([i + 1, o.s.name, o.s.indexNo, o.s.gender, o.s.stream, o.passed.map(subjCsvLabel).join(' | '), o.failed.map(subjCsvLabel).join(' | '), o.s.attempt]));
    downloadCSV(csvName('MissedByOne'), rows);
  };

  /* ================= YEAR COMPARISON ================= */
  let picked = [], loaded = {}; // id -> {e, data}
  function parseInto(rows) {
    // parseRows fills the global ALL; run it, take a copy, then put the current data back
    const keep = ALL; parseRows(rows); const out = ALL; ALL = keep; populateDropdowns(); return out;
  }
  function summaryOf(data) {
    const subs = allSubjectStats(data), streams = {};
    [...new Set(data.map((s) => s.stream))].forEach((st) => { streams[st] = summarize(data.filter((s) => s.stream === st)); });
    const subjects = {}; subs.forEach((s) => { subjects[s.code] = s; });
    return { all: summarize(data), streams, subjects };
  }
  async function ensureLoaded(ids) {
    for (const id of ids) if (!loaded[id]) {
      const r = await window.alSaved.loadRows(id);
      loaded[id] = { e: r.e, sum: summaryOf(parseInto(r.rows)) };
    }
  }
  function cmpLabel(id) { const e = loaded[id].e; return `${e.year} · ${e.title}`; }
  window.renderCompare = async function () {
    const box = $('cmp-picker');
    if (!window.alSaved || !window.alSaved.signedIn()) {
      box.innerHTML = `<p class="sv-help">වසර අනුව සංසන්දනය සඳහා <a href="#" onclick="showPage('saved');return false">Saved Results</a> page එකෙන් admin හෝ teacher ලෙස sign in වන්න. ඉන්පසු save කළ ප්‍රතිඵල 2ක් හෝ වැඩි ගණනක් මෙතන තෝරන්න.</p>`;
      $('cmp-out').hidden = true; return;
    }
    let list;
    try { list = await window.alSaved.getList(); } catch (e) { box.innerHTML = '<p class="sv-msg err">Save කළ ප්‍රතිඵල ලැයිස්තුව open කරන්න බැරි වුණා.</p>'; return; }
    if (list.length < 2) { box.innerHTML = '<p class="sv-help">සංසන්දනය කරන්න save කළ ප්‍රතිඵල 2ක් වත් අවශ්‍යයි. Saved Results page එකෙන් වසර කිහිපයක ප්‍රතිඵල save කරන්න.</p>'; $('cmp-out').hidden = true; return; }
    list = list.slice().sort((a, b) => String(a.year).localeCompare(String(b.year)) || String(a.saved).localeCompare(String(b.saved)));
    picked = picked.filter((id) => list.some((e) => e.id === id));
    if (!picked.length) picked = list.slice(-3).map((e) => e.id);
    box.innerHTML = `<div class="cmp-picks">${list.map((e) => `<label class="toggle-pill"><input type="checkbox" value="${esc(e.id)}" ${picked.includes(e.id) ? 'checked' : ''}><span>${esc(e.year)} · ${esc(e.title)}</span></label>`).join('')}</div>`;
    box.querySelectorAll('input').forEach((i) => i.addEventListener('change', () => { picked = [...box.querySelectorAll('input:checked')].map((x) => x.value); drawCompare(); }));
    drawCompare();
  };
  async function drawCompare() {
    const out = $('cmp-out'), msg = $('cmp-msg');
    if (picked.length < 2) { out.hidden = true; msg.className = 'sv-msg err'; msg.textContent = 'අවම වශයෙන් ප්‍රතිඵල 2ක් තෝරන්න.'; return; }
    msg.className = 'sv-msg ok'; msg.textContent = 'Loading…';
    try { await ensureLoaded(picked); } catch (e) { msg.className = 'sv-msg err'; msg.textContent = 'ප්‍රතිඵල open කරන්න බැරි වුණා.'; return; }
    msg.textContent = ''; out.hidden = false;
    const ids = picked.slice().sort((a, b) => String(loaded[a].e.year).localeCompare(String(loaded[b].e.year)));
    const labels = ids.map(cmpLabel), S = ids.map((id) => loaded[id].sum);
    const delta = (arr, i, f) => { if (i === 0) return ''; const d = f(arr[i]) - f(arr[i - 1]); return ` <small style="color:${d >= 0 ? '#15803d' : '#b91c1c'}">${d >= 0 ? '▲' : '▼'}${Math.abs(d).toFixed(1)}</small>`; };
    $('cmp-tbl').innerHTML = `<table><thead><tr><th>ප්‍රතිඵල</th><th>මුළු</th><th>පෙනී සිටි</th><th>සමත් (Qualified)</th><th>සමත් %</th><th>සාමාන්‍ය Z</th><th>ඉහළම District Rank</th></tr></thead><tbody>
      ${S.map((s, i) => `<tr style="background:${prRowBg(s.all.pr)}"><td><strong>${esc(labels[i])}</strong></td><td>${s.all.total}</td><td>${s.all.appeared}</td><td>${s.all.qualified}</td>
        <td><strong style="color:${prColor(s.all.pr)}">${fmtPct(s.all.pr)}</strong>${delta(S, i, (x) => x.all.pr)}</td><td>${s.all.avgZ === null ? '—' : s.all.avgZ.toFixed(3)}</td><td>${fmtRank(s.all.bestDistrict)}</td></tr>`).join('')}</tbody></table>`;
    mkChart('chart-cmp-all', 'bar', { labels, datasets: [
      { label: 'පෙනී සිටි', data: S.map((s) => s.all.appeared), backgroundColor: '#93c5fd' },
      { label: 'සමත්', data: S.map((s) => s.all.qualified), backgroundColor: '#22c55e', valueLabels: S.map((s) => s.all.qualified + ' (' + fmtPct(s.all.pr) + ')') }] },
      { plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } });
    const streams = [...new Set(S.flatMap((s) => Object.keys(s.streams)))].sort();
    mkChart('chart-cmp-stream', 'bar', { labels: streams, datasets: ids.map((id, i) => ({ label: labels[i], data: streams.map((st) => S[i].streams[st] ? +S[i].streams[st].pr.toFixed(1) : null), backgroundColor: rainbow(i * 3) })) },
      { plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, max: 100, title: { display: true, text: 'සමත් %' } }, x: { ticks: { autoSkip: false, maxRotation: 35 } } } });
    const codes = [...new Set(S.flatMap((s) => Object.keys(s.subjects)))].sort((a, b) => (parseInt(a) - parseInt(b)) || a.localeCompare(b));
    $('cmp-subj-tbl').innerHTML = `<table><thead><tr><th>විෂය</th>${labels.map((l) => `<th>${esc(l)}<br><small>සිසුන් / සමත් %</small></th>`).join('')}<th>වෙනස</th></tr></thead><tbody>
      ${codes.map((c) => { const v = S.map((s) => s.subjects[c]); const f = v.find(Boolean), l = [...v].reverse().find(Boolean); const d = f && l && f !== l ? l.pr - f.pr : null;
        return `<tr><td class="name-cell"><strong>${esc(subjectName(c))}</strong></td>${v.map((x) => `<td>${x ? `${x.present} / <strong style="color:${prColor(x.pr)}">${fmtPct(x.pr)}</strong>` : '—'}</td>`).join('')}
        <td>${d === null ? '—' : `<strong style="color:${d >= 0 ? '#15803d' : '#b91c1c'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(1)}%</strong>`}</td></tr>`; }).join('')}</tbody></table>`;
  }
  window.dlComparePDF = function () {
    if ($('cmp-out').hidden) { alert('පළමුව ප්‍රතිඵල 2ක් හෝ වැඩි ගණනක් තෝරන්න.'); return; }
    const img = (id) => liveChartImage(id);
    printReport('වසර අනුව ප්‍රතිඵල සංසන්දනය', pdfSubtitle('Year Comparison'), '',
      `<div class="tbl">${$('cmp-tbl').innerHTML}</div>` + pdfChartBlock('📊 පෙනී සිටි සහ සමත්', img('chart-cmp-all')) + pdfChartBlock('🧭 Stream අනුව සමත් %', img('chart-cmp-stream'))
      + `<h2 style="font-size:13px;color:#0d1b3e;margin:18px 0 8px">📚 විෂය අනුව</h2>${$('cmp-subj-tbl').innerHTML}`);
  };
})();
