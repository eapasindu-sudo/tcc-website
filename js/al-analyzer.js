// SUBJECT CODE → NAME MAP
// ══════════════════════════════════════════════════════
const SUBJECT_NAMES = {
  '1':'Physics','2':'Chemistry','7':'Mathematics','8':'Agricultural Science','9':'Biology',
  '10':'Combined Mathematics','11':'Higher Mathematics','13':'General English','14':'Civil Technology',
  '15':'Mechanical Technology','16':'Electrical, Electronic & Information Technology','17':'Food Technology',
  '18':'Agro Technology','19':'Bio Resource Technology','20':'Information & Communication Technology',
  '21':'Economics','22':'Geography','23':'Political Science','24':'Logic & Scientific Method',
  '25A':'History of India','25B':'History of Europe','25C':'History of Modern World',
  '28':'Home Economics','29':'Communication & Media Studies','31':'Business Statistics',
  '32':'Business Studies','33':'Accounting','41':'Buddhism','42':'Hinduism','43':'Christianity',
  '44':'Islam','45':'Buddhist Civilization','46':'Hindu Civilization','47':'Islamic Civilization',
  '48':'Greek & Roman Civilization','49':'Christian Civilization','51':'Art','52':'Dancing (Indigenous)',
  '53':'Dancing (Bharatha)','54':'Oriental Music','55':'Carnatic Music','56':'Western Music',
  '57':'Drama & Theatre (Sinhala)','58':'Drama & Theatre (Tamil)','65':'Engineering Technology',
  '66':'Bio Systems Technology','67':'Science for Technology','71':'Sinhala','72':'Tamil','73':'English',
  '74':'Pali','75':'Sanskrit','78':'Arabic','79':'Malay','81':'French','82':'German','83':'Russian',
  '84':'Hindi','86':'Chinese','87':'Japanese','88':'Korean'
};
function subjectName(code){ return SUBJECT_NAMES[code] ? (code + ' - ' + SUBJECT_NAMES[code]) : (code || '—'); }
const PALETTE = ['#2563eb','#7c3aed','#db2777','#dc2626','#ea580c','#d4a017','#16a34a','#0891b2','#4f46e5','#059669','#c026d3','#0d9488','#65a30d','#e11d48'];
function paletteColor(i){ return PALETTE[i % PALETTE.length]; }
function prColor(pr){ return pr>=50 ? '#16a34a' : (pr>=25 ? '#d4a017' : '#dc2626'); }
function prRowBg(pr){ return pr>=50 ? 'rgba(22,163,74,0.06)' : (pr>=25 ? 'rgba(212,160,23,0.08)' : 'rgba(220,38,38,0.06)'); }
function pct(a,b){ return b>0 ? (a/b*100) : 0; }
function fmtPct(v){ return v.toFixed(1)+'%'; }
function esc(s){ return String(s===undefined||s===null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// Global Chart.js plugin: draws the underlying number on/beside each bar.
const valueLabelPlugin = {
  id: 'valueLabelPlugin',
  afterDatasetsDraw(chart){
    if(chart.config.type !== 'bar') return;
    const {ctx} = chart;
    const isHorizontal = chart.options.indexAxis === 'y';
    ctx.save();
    ctx.font = 'bold 11px DM Sans, Arial, sans-serif';
    ctx.fillStyle = '#1e293b';
    chart.data.datasets.forEach((dataset, dsIndex)=>{
      const meta = chart.getDatasetMeta(dsIndex);
      if(meta.hidden) return;
      meta.data.forEach((element, index)=>{
        const raw = dataset.data[index];
        if(raw===undefined || raw===null || raw==='') return;
        const override = dataset.valueLabels && dataset.valueLabels[index]!==undefined ? dataset.valueLabels[index] : null;
        const label = override!==null ? override : ((typeof raw==='number') ? (Number.isInteger(raw)?String(raw):raw.toFixed(1)) : String(raw));
        if(dataset.stackLabels){
          // stacked bars: draw the count centred inside the segment (skip zero / tiny segments)
          if(!raw) return;
          const c = element.getCenterPoint();
          const size = isHorizontal ? Math.abs(element.width||0) : Math.abs(element.height||0);
          if(size < 16) return;
          ctx.save(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, c.x, c.y); ctx.restore();
          return;
        }
        const pos = element.tooltipPosition ? element.tooltipPosition() : element.getCenterPoint();
        if(isHorizontal){
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(label, pos.x + 6, pos.y);
        } else {
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText(label, pos.x, pos.y - 4);
        }
      });
    });
    ctx.restore();
  }
};
Chart.register(valueLabelPlugin);

function idxAll(H, ...kw){ return H.findIndex(h=>kw.every(k=>h.includes(k))); }
function idxAny(H, ...kw){ return H.findIndex(h=>kw.some(k=>h.includes(k))); }
function detectColumns(headerRow){
  const H = (headerRow||[]).map(h=>String(h||'').trim().toUpperCase());
  const c = {};
  c.schoolCode = idxAll(H,'SCHOOL','CODE');
  c.school = idxAll(H,'SCHOOL','NAME');
  c.gender = idxAny(H,'GENDER','SEX');
  c.subj1 = idxAny(H,'SUBJECT 01','SUBJECT01');
  c.subj2 = idxAny(H,'SUBJECT 02','SUBJECT02');
  c.subj3 = idxAny(H,'SUBJECT 03','SUBJECT03');
  c.passCounts = idxAll(H,'SUBJECTS','PASSED'); if(c.passCounts===-1) c.passCounts = idxAny(H,'NO. OF SUBJECTS');
  c.total = H.indexOf('TOTAL'); if(c.total===-1) c.total = idxAny(H,'TOTAL');
  c.qualify = idxAny(H,'QUALIFY');
  c.stream = idxAny(H,'STREAM');
  c.zscore = idxAny(H,'Z-SCORE','ZSCORE','Z SCORE');
  c.districtRank = idxAll(H,'DISTRICT','RANK');
  c.islandRank = idxAll(H,'ISLAND','RANK');
  c.genEnglish = idxAny(H,'GENERAL ENGLISH');
  c.cgt = idxAny(H,'COMMON GENERAL TEST','GENERAL TEST MARKS');
  c.attempt = idxAny(H,'ATTEMPT');
  c.census = idxAny(H,'CENSUS');
  return c;
}

// Parses a subject cell like "20S   S X", "25AS   B 2", "  F X", "71    B X"
const SUBJ_RE = /^\s*(25[A-Ca-c]|\d+)?([STE])?\s*([ABCSF+])\s*([1-4X])?\s*$/;
function parseSubjectCell(raw){
  if(raw===undefined || raw===null) return null;
  const s = String(raw);
  const m = s.match(SUBJ_RE);
  if(!m) return null;
  const grade = m[3];
  if(!grade) return null;
  return { code: m[1]||null, medium: m[2]||null, grade: grade, comp: m[4]||null };
}
function mkChart(canvasId, type, data, extraOpts){
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  if(charts[canvasId]) charts[canvasId].destroy();
  const defaults = {
    responsive:true, maintainAspectRatio:false, animation:false,
    layout:{ padding:{ top:24, right:60, bottom:4, left:4 } }
  };
  charts[canvasId] = new Chart(ctx, { type, data, options: Object.assign(defaults, extraOpts||{}) });
  charts[canvasId].update('none');
}
function liveChartImage(canvasId){
  const c = charts[canvasId];
  if(!c) return null;
  c.resize(); c.update('none');
  return c.toBase64Image('image/png', 1.0);
}
function offscreenChartImage(type, data, options, width, height){
  width = width||640; height = height||320;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const defaults = {
    responsive:false, maintainAspectRatio:false, animation:false, devicePixelRatio:2,
    layout:{ padding:{ top:24, right:60, bottom:4, left:4 } }
  };
  const chart = new Chart(ctx, { type, data, options: Object.assign(defaults, options||{}) });
  chart.update('none');
  const img = chart.toBase64Image('image/png', 1.0);
  chart.destroy();
  return img;
}

function toCSV(rows){
  return rows.map(r=>r.map(c=>{
    const v = String(c===undefined||c===null?'':c);
    return /[",\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v;
  }).join(',')).join('\r\n');
}
function downloadCSV(filename, rows){
  const csv = '\uFEFF' + toCSV(rows);
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function subjCsvLabel(sub){
  if(!sub) return '';
  return (sub.code||'') + (sub.medium?'/'+sub.medium:'') + ' ' + sub.grade + (sub.comp?' '+sub.comp:'');
}
const PDF_CSS = `
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');
    *{box-sizing:border-box}
    body{font-family:'DM Sans','Noto Sans Sinhala',Arial,sans-serif;margin:0;color:#0f172a;background:#fff}
    .pdf-header{background:linear-gradient(135deg,#0b1730 0%,#1a3a7a 55%,#243a78 100%);padding:26px 30px 22px;color:#fff;position:relative;overflow:hidden;border-radius:16px;page-break-inside:avoid;break-inside:avoid}
    .pdf-header::after{content:'';position:absolute;left:0;right:0;bottom:0;height:5px;background:linear-gradient(90deg,#d4a017,#f0c040,#d4a017)}
    .pdf-header-row{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
    .pdf-header h1{font-size:21px;font-weight:700;margin:0 0 4px;color:#fff}
    .pdf-header .sub{font-size:11.5px;color:#c8d6f0}
    .pdf-badge{background:linear-gradient(135deg,#d4a017,#f0c040);color:#0d1b3e;padding:5px 16px;border-radius:20px;font-size:12px;font-weight:700;letter-spacing:.3px;white-space:nowrap}
    .pdf-body{padding:22px 30px 8px}
    .stat-row{display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap}
    .sbox{border-radius:10px;padding:12px 18px;text-align:center;min-width:108px;background:#f8fafc;border-left:4px solid #0d1b3e;page-break-inside:avoid;break-inside:avoid}
    .sbox .sv{font-size:19px;font-weight:700;color:#0d1b3e}
    .sbox .sl{font-size:9.5px;color:#64748b;text-transform:uppercase;letter-spacing:.5px;margin-top:2px}
    .sbox.blue{border-left-color:#2563eb}.sbox.blue .sv{color:#2563eb}
    .sbox.teal{border-left-color:#0891b2}.sbox.teal .sv{color:#0891b2}
    .sbox.purple{border-left-color:#7c3aed}.sbox.purple .sv{color:#7c3aed}
    .sbox.pass{border-left-color:#16a34a}.sbox.pass .sv{color:#16a34a}
    .sbox.gold{border-left-color:#d4a017}.sbox.gold .sv{color:#d4a017}
    .sbox.pink{border-left-color:#db2777}.sbox.pink .sv{color:#db2777}
    .sbox.fail{border-left-color:#dc2626}.sbox.fail .sv{color:#dc2626}
    table{width:100%;border-collapse:collapse;font-size:11px;margin-top:6px}
    th{background:linear-gradient(135deg,#0b1730,#1a3a7a);color:#fff;padding:9px 10px;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.4px;border:1px solid #64748b}
    td{padding:6px 10px;border:1px solid #94a3b8}
    tr:nth-child(even) td{background:#f8fafc}
    .footer{margin-top:26px;padding:14px 30px;font-size:9.5px;color:#94a3b8;text-align:center;border-top:2px solid #f0c040}
    @media print{ @page{ size:A4; margin-top:0.25in; margin-bottom:0.25in; margin-left:0.5in; margin-right:0.25in } .pdf-header{-webkit-print-color-adjust:exact;print-color-adjust:exact} th{-webkit-print-color-adjust:exact;print-color-adjust:exact} .pdf-badge{-webkit-print-color-adjust:exact;print-color-adjust:exact} }
`;
function sbox(cls, val, label){
  return `<div class="sbox ${cls}"><div class="sv">${val}</div><div class="sl">${label}</div></div>`;
}
function pdfChartBlock(title, imgDataUrl){
  if(!imgDataUrl) return '';
  return `<div style="margin:14px 0;page-break-inside:avoid;break-inside:avoid">
    <div style="font-size:11.5px;font-weight:700;color:#0d1b3e;margin-bottom:6px;page-break-after:avoid;break-after:avoid">${title}</div>
    <img src="${imgDataUrl}" style="width:100%;display:block;border:1px solid #e2e8f0;border-radius:8px;padding:8px;background:#fff">
  </div>`;
}

// ══════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════
let ALL = [];
let stuPage = 1;
let LAST_ROWS = null, LAST_FILE = ''; // the sheet as loaded, kept so it can be saved to the website
let attemptFilter = '';
let SCHOOL_NAME = '';
const STU_PER_PAGE = 50;
let charts = {};
const GRADES = ['A','B','C','S','F'];
const GRADE_COLORS = ['#8b5cf6','#3b82f6','#22c55e','#f59e0b','#ef4444']; // A violet -> F red (rainbow)
const RAINBOW = ['#ef4444','#f97316','#f59e0b','#84cc16','#22c55e','#14b8a6','#06b6d4','#3b82f6','#6366f1','#8b5cf6','#d946ef','#ec4899'];
function rainbow(i){ return RAINBOW[i % RAINBOW.length]; }
function rainbowLight(i){ return RAINBOW[i % RAINBOW.length] + '66'; }
const HEAD_GRADS = [['#be123c','#f97316'],['#c2410c','#f59e0b'],['#15803d','#84cc16'],['#0f766e','#06b6d4'],['#1d4ed8','#6366f1'],['#6d28d9','#d946ef'],['#be185d','#f43f5e']];
// Unique colour per subject: golden-angle hue steps never repeat a hue
function subjHue(i){ return Math.round((i*137.508 + 350) % 360); }
function headGrad(i){ const h = subjHue(i); return `linear-gradient(135deg,hsl(${h},78%,34%),hsl(${(h+28)%360},85%,48%))`; }
function subjAccent(i){ return `hsl(${subjHue(i)},80%,45%)`; }
const MEDIUM_NAMES = {S:'Sinhala', T:'Tamil', E:'English'};

function getData(){ return attemptFilter ? ALL.filter(s=>String(s.attempt)===attemptFilter) : ALL; }
function setAttemptFilter(val){
  attemptFilter = val;
  const active = document.querySelector('.page.active');
  if(active) showPage(active.id.replace('page-',''));
}
function attemptNote(){ return attemptFilter ? ' | Attempt ' + attemptFilter + ' only' : ''; }
function schoolLabel(){ return SCHOOL_NAME || 'පාසල'; }
function fileSafe(s){ return String(s||'School').replace(/[^a-zA-Z0-9\u0D80-\u0DFF]+/g,'_').slice(0,40); }

function setSchoolName(v){
  SCHOOL_NAME = String(v||'').trim();
  ['school-name-input','school-name-input2'].forEach(id=>{
    const el = document.getElementById(id);
    if(el && el.value.trim() !== SCHOOL_NAME) el.value = SCHOOL_NAME;
  });
  document.getElementById('school-badge').textContent = '🏫 ' + (SCHOOL_NAME || 'පාසල');
  document.getElementById('brand-school').textContent = SCHOOL_NAME || 'School Results Analyzer';
  try{ localStorage.setItem('al_school_name', SCHOOL_NAME); }catch(e){}
}
(function initSchoolName(){
  let saved = '';
  try{ saved = localStorage.getItem('al_school_name') || ''; }catch(e){}
  if(!saved) saved = 'MR/ Thelijjawila Central College';
  setSchoolName(saved);
})();

// ══════════════════════════════════════════════════════
// FILE LOADING & PARSING
// ══════════════════════════════════════════════════════
function loadFile(file){
  if(!file) return;
  document.getElementById('loading').classList.add('show');
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1, raw:true, defval:''});
      parseRows(rows);
      LAST_ROWS = rows; LAST_FILE = file.name;
      document.getElementById('loading').classList.remove('show');
      if(ALL.length===0){
        alert('සිසුන්ගේ දත්ත හමු නොවීය. A column එකේ නම, C column එකේ Index Number සහ P column එකේ Attempt (1 හෝ 2) තිබේදැයි පරීක්ෂා කරන්න.');
        return;
      }
      document.getElementById('load-status').textContent = '✅ ' + ALL.length + ' සිසුන් load විය (' + file.name + ')';
      showPage('dashboard');
    }catch(err){
      document.getElementById('loading').classList.remove('show');
      alert('File Read කිරීමේ දෝෂයක් සිදු විය: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

// Header-based detection, falling back to the standard column order:
// A Name | B Gender | C Index | D-F Subjects | G Pass counts | H Total | I Qualify | J Stream
// K Z-Score | L District Rank | M Island Rank | N General English | O CGT | P Attempt
const DEFAULT_COLS = {name:0, gender:1, index:2, subj1:3, subj2:4, subj3:5, passCounts:6, total:7, qualify:8,
  stream:9, zscore:10, districtRank:11, islandRank:12, genEnglish:13, cgt:14, attempt:15};
function detectColumns(headerRow){
  const H = (headerRow||[]).map(h=>String(h||'').trim().toUpperCase());
  const c = {};
  c.name = idxAny(H,'NAME OF THE CANDIDATE','CANDIDATE','NAME');
  c.gender = idxAny(H,'GENDER','SEX');
  c.index = idxAny(H,'INDEX');
  c.subj1 = idxAny(H,'SUBJECT 01','SUBJECT01');
  c.subj2 = idxAny(H,'SUBJECT 02','SUBJECT02');
  c.subj3 = idxAny(H,'SUBJECT 03','SUBJECT03');
  c.passCounts = idxAll(H,'SUBJECTS','PASSED'); if(c.passCounts===-1) c.passCounts = idxAny(H,'NO. OF SUBJECTS');
  c.total = H.indexOf('TOTAL');
  c.qualify = idxAny(H,'QUALIFY');
  c.stream = idxAny(H,'STREAM');
  c.zscore = idxAny(H,'Z-SCORE','ZSCORE','Z SCORE');
  c.districtRank = idxAll(H,'DISTRICT','RANK');
  c.islandRank = idxAll(H,'ISLAND','RANK');
  c.genEnglish = idxAny(H,'GENERAL ENGLISH');
  c.cgt = idxAny(H,'COMMON GENERAL TEST','GENERAL TEST MARKS');
  c.attempt = idxAny(H,'ATTEMPT');
  Object.keys(DEFAULT_COLS).forEach(k=>{ if(c[k]===-1 || c[k]===undefined) c[k] = DEFAULT_COLS[k]; });
  return c;
}
function hasHeader(row){
  const H = (row||[]).map(h=>String(h||'').toUpperCase()).join('|');
  return H.includes('INDEX') || H.includes('GENDER') || H.includes('SUBJECT');
}

function parseRows(rows){
  ALL = [];
  if(!rows || rows.length<1) { populateDropdowns(); return; }
  const header = hasHeader(rows[0]);
  const c = header ? detectColumns(rows[0]) : Object.assign({}, DEFAULT_COLS);
  for(let i = header ? 1 : 0; i<rows.length; i++){
    const r = rows[i];
    if(!r || r.length===0) continue;
    const name = String(r[c.name]||'').trim();
    const indexNo = String(r[c.index]||'').trim();
    if(!name && !indexNo) continue;

    const attempt = Number(r[c.attempt]);
    if(attempt!==1 && attempt!==2) continue; // only attempt 1 or 2 are counted

    const subjects = [parseSubjectCell(r[c.subj1]), parseSubjectCell(r[c.subj2]), parseSubjectCell(r[c.subj3])];
    const allAbsent = subjects.every(s=>s!==null && s.grade==='+');
    const genEnglish = parseSubjectCell(r[c.genEnglish]);

    const pc = String(r[c.passCounts]||'').trim().split(/\s+/).map(Number);
    const passA = pc[0]||0, passB = pc[1]||0, passC = pc[2]||0, passS = pc[3]||0;
    const counted = subjects.filter(s=>s && 'ABCS'.includes(s.grade)).length;
    const totalRaw = r[c.total];
    const totalPassed = (totalRaw!=='' && !isNaN(Number(totalRaw))) ? Number(totalRaw) : counted;

    const qualifyRaw = String(r[c.qualify]||'').trim().toUpperCase();
    const stream = String(r[c.stream]||'').trim() || 'UNKNOWN';
    const zscore = (typeof r[c.zscore]==='number') ? r[c.zscore] : (r[c.zscore]!=='' && !isNaN(Number(r[c.zscore])) ? Number(r[c.zscore]) : null);
    const districtRank = (typeof r[c.districtRank]==='number') ? r[c.districtRank] : null;
    const islandRank = (typeof r[c.islandRank]==='number') ? r[c.islandRank] : null;

    const cgtRaw = r[c.cgt];
    let cgtStatus = 'none', cgtMarks = null;
    if(typeof cgtRaw === 'number'){ cgtStatus = 'marks'; cgtMarks = cgtRaw; }
    else if(typeof cgtRaw === 'string' && cgtRaw.trim()!=='' && !isNaN(Number(cgtRaw))){ cgtStatus = 'marks'; cgtMarks = Number(cgtRaw); }
    else if(typeof cgtRaw === 'string' && cgtRaw.includes('+')){ cgtStatus = 'absent'; }

    const gender = String(r[c.gender]||'').trim().toUpperCase().charAt(0);

    ALL.push({
      name, indexNo, gender, subjects, genEnglish,
      passA, passB, passC, passS, totalPassed,
      qualifyRaw, stream, zscore, districtRank, islandRank,
      cgtStatus, cgtMarks, cgtPass: cgtStatus==='marks' && cgtMarks>=30, attempt,
      isAbsent: allAbsent,
      isQualified: !allAbsent && qualifyRaw==='Y'
    });
  }
  ALL.forEach((s,i)=>s.id=i);
  populateDropdowns();
}

// ══════════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════════
const PAGE_TITLES = {
  welcome:'Home', dashboard:'Dashboard', subjects:'Subject Analysis', subjcompare:'Subject Comparison',
  streams:'Stream Analysis', students:'Students', toprank:'Top Performers', gecgt:'General English & CGT',
  download:'Download / Reports', upload:'Upload', saved:'Website එකේ Save කළ ප්‍රතිඵල', insights:'Insights — ප්‍රධාන නිරීක්ෂණ', compare:'වසර අනුව සංසන්දනය'
};
function showPage(name){
  if(name!=='welcome' && name!=='upload' && name!=='saved' && name!=='compare' && ALL.length===0){
    alert('කරුණාකර පළමුව Excel file එකක් upload කරන්න.');
    name='welcome';
  }
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const navEl = document.getElementById('nav-'+name);
  if(navEl) navEl.classList.add('active');
  document.getElementById('page-title').textContent = PAGE_TITLES[name] || name;

  if(name==='dashboard') renderDashboard();
  if(name==='subjects') renderSubjectAnalysis();
  if(name==='subjcompare') renderSubjectCompare();
  if(name==='streams') renderStreams();
  if(name==='students') renderStudents();
  if(name==='toprank') renderTopPerformers();
  if(name==='gecgt') renderGeCgt();
  if(name==='saved' && window.alSavedShow) alSavedShow();
  if(name==='insights' && window.renderInsights) renderInsights();
  if(name==='compare' && window.renderCompare) renderCompare();
}

function allStreams(){ return [...new Set(ALL.map(s=>s.stream))].sort(); }
function allSubjectCodes(){
  const codes = new Set();
  ALL.forEach(rec=>rec.subjects.forEach(sub=>{ if(sub && sub.code) codes.add(sub.code); }));
  return [...codes].sort((a,b)=>{ const an=parseFloat(a), bn=parseFloat(b); return an===bn ? a.localeCompare(b) : an-bn; });
}
function populateDropdowns(){
  const streams = allStreams();
  const opts = streams.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  document.getElementById('stu-stream').innerHTML = '<option value="">Stream</option>' + opts;
  document.getElementById('tp-stream').innerHTML = '<option value="">සියලු Streams</option>' + opts;
  document.getElementById('st-stream').innerHTML = '<option value="">සියලු Streams (සාරාංශය)</option>' + opts;
  document.getElementById('subj-select').innerHTML = allSubjectCodes().map(c=>`<option value="${esc(c)}">${esc(subjectName(c))}</option>`).join('');
}

// ══════════════════════════════════════════════════════
// AGGREGATES
// ══════════════════════════════════════════════════════
function avg(arr){ return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null; }
function summarize(list){
  const total = list.length;
  const absent = list.filter(s=>s.isAbsent).length;
  const appeared = total - absent;
  const qualified = list.filter(s=>s.isQualified).length;
  const zArr = list.filter(s=>!s.isAbsent && s.zscore!==null).map(s=>s.zscore);
  const dR = list.filter(s=>s.districtRank!==null).map(s=>s.districtRank);
  const iR = list.filter(s=>s.islandRank!==null).map(s=>s.islandRank);
  const passBuckets = [0,0,0,0]; // index = number of subjects passed
  list.filter(s=>!s.isAbsent).forEach(s=>{ passBuckets[Math.max(0,Math.min(3,s.totalPassed))]++; });
  const cgtEligible = list.filter(s=>!s.isAbsent && s.cgtStatus==='marks');
  return {
    total, absent, appeared, qualified, notQualified: appeared-qualified, pr: pct(qualified, appeared),
    male: list.filter(s=>s.gender==='M').length, female: list.filter(s=>s.gender==='F').length,
    avgZ: avg(zArr), maxZ: zArr.length ? Math.max(...zArr) : null,
    bestDistrict: dR.length ? Math.min(...dR) : null, bestIsland: iR.length ? Math.min(...iR) : null,
    passBuckets, cgtEligible: cgtEligible.length, cgtPass: cgtEligible.filter(s=>s.cgtPass).length
  };
}
function fmtZ(z){ return (z===null||z===undefined) ? '—' : z.toFixed(4); }
function fmtRank(r){ return (r===null||r===undefined) ? '—' : r; }

// Stats for one subject code across a list of students
function subjectStats(code, list){
  list = list || getData();
  const st = {code, registered:0, present:0, absent:0, grades:{A:0,B:0,C:0,S:0,F:0}, comps:{'1':0,'2':0,'3':0,'4':0}, media:{S:0,T:0,E:0}, rows:[]};
  list.forEach(rec=>{
    if(rec.isAbsent) return;
    rec.subjects.forEach(sub=>{
      if(!sub || sub.code!==code) return;
      st.registered++;
      st.rows.push({rec, sub});
      if(sub.grade==='+'){ st.absent++; return; }
      st.present++;
      if(st.grades[sub.grade]!==undefined) st.grades[sub.grade]++;
      if(sub.comp && st.comps[sub.comp]!==undefined) st.comps[sub.comp]++;
      if(sub.medium && st.media[sub.medium]!==undefined) st.media[sub.medium]++;
    });
  });
  st.pass = st.grades.A+st.grades.B+st.grades.C+st.grades.S;
  st.pr = pct(st.pass, st.present);
  st.abPct = pct(st.grades.A+st.grades.B, st.present);
  return st;
}
function allSubjectStats(list){
  const codes = new Set();
  (list||getData()).forEach(rec=>rec.subjects.forEach(sub=>{ if(sub && sub.code) codes.add(sub.code); }));
  return [...codes].map(c=>subjectStats(c, list)).filter(s=>s.registered>0);
}
function streamSummaries(){
  const data = getData();
  return allStreams().map(st=>{
    const list = data.filter(s=>s.stream===st);
    return Object.assign({stream:st, list}, summarize(list));
  }).filter(s=>s.total>0).sort((a,b)=>b.appeared-a.appeared);
}
const GRADE_ORDER = {A:0,B:1,C:2,S:3,F:4,'+':5};
function studentSort(a,b){
  if(a.isAbsent!==b.isAbsent) return a.isAbsent?1:-1;
  const za = a.zscore===null ? -99 : a.zscore, zb = b.zscore===null ? -99 : b.zscore;
  if(zb!==za) return zb-za;
  return b.totalPassed - a.totalPassed || a.name.localeCompare(b.name);
}

// ══════════════════════════════════════════════════════
// SHARED RENDER HELPERS
// ══════════════════════════════════════════════════════
function subjectCellHtml(sub){
  if(!sub) return '—';
  const gradeClass = sub.grade==='+' ? 'grade-plus' : 'grade-'+sub.grade;
  const label = sub.grade==='+' ? 'Absent' : sub.grade;
  const title = sub.code ? subjectName(sub.code) : '';
  return `<span title="${esc(title)}">${sub.code?esc(sub.code):''}</span> <span class="badge ${gradeClass}">${label}</span>`;
}
function statusBadge(s){
  if(s.isAbsent) return '<span class="badge abs">Absent</span>';
  if(s.isQualified) return '<span class="badge pass">Qualified</span>';
  return '<span class="badge fail">Not Qualified</span>';
}
function statusText(s){ return s.isAbsent ? 'Absent' : (s.isQualified ? 'Qualified' : 'Not Qualified'); }
function genderBadge(g){ return g==='M' ? '<span class="badge male">Male ♂</span>' : (g==='F' ? '<span class="badge female">Female ♀</span>' : '—'); }
function gradeBadge(g){ return g==='+' ? '<span class="badge grade-plus">Absent</span>' : `<span class="badge grade-${g}">${g}</span>`; }
function shortLabel(s, n){ n = n||24; return s.length>n ? s.slice(0,n)+'…' : s; }
function subjShort(code){ return SUBJECT_NAMES[code] ? shortLabel(SUBJECT_NAMES[code], 26) : code; }
function gradeCountsTxt(st){ return GRADES.map(g=>g+':'+st.grades[g]).join('  '); }
function gradeMixText(sub){ return sub ? (sub.grade==='+' ? 'AB' : sub.grade) : '-'; }
function resultPattern(s){
  // e.g. "A B C" style, sorted best first — useful like the common "3A / 2B1C" shorthand
  const gs = s.subjects.filter(Boolean).map(x=>x.grade).filter(g=>g!=='+').sort((a,b)=>GRADE_ORDER[a]-GRADE_ORDER[b]);
  const counts = {}; gs.forEach(g=>counts[g]=(counts[g]||0)+1);
  return Object.keys(counts).sort((a,b)=>GRADE_ORDER[a]-GRADE_ORDER[b]).map(g=>counts[g]+g).join(' ') || '—';
}

// ══════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════
function renderDashboard(){
  const data = getData();
  const o = summarize(data);
  const cgtRate = pct(o.cgtPass, o.cgtEligible);
  document.getElementById('dash-stats').innerHTML = `
    <div class="stat-card blue"><div class="lbl">මුළු සිසුන්</div><div class="val">${o.total}</div><div class="sub">Total Candidates</div></div>
    <div class="stat-card purple"><div class="lbl">විභාගයට පෙනී සිටි</div><div class="val">${o.appeared}</div><div class="sub">Appeared</div></div>
    <div class="stat-card fail"><div class="lbl">නොපැමිණි</div><div class="val">${o.absent}</div><div class="sub">Absent (All 3 Subjects)</div></div>
    <div class="stat-card pass"><div class="lbl">සමත් (Qualified)</div><div class="val">${o.qualified}</div><div class="sub">Qualified for University</div></div>
    <div class="stat-card gold"><div class="lbl">සමත් අනුපාතය</div><div class="val">${fmtPct(o.pr)}</div><div class="sub">Pass Rate (of Appeared)</div></div>
    <div class="stat-card orange"><div class="lbl">ස්ත්‍රී/පුරුෂ</div><div class="val" style="font-size:20px">♂${o.male} / ♀${o.female}</div><div class="sub">Male / Female</div></div>
    <div class="stat-card pink"><div class="lbl">සාමාන්‍ය Z-Score</div><div class="val">${o.avgZ===null?'—':o.avgZ.toFixed(3)}</div><div class="sub">ඉහළම: ${fmtZ(o.maxZ)}</div></div>
    <div class="stat-card blue"><div class="lbl">ඉහළම District Rank</div><div class="val">${fmtRank(o.bestDistrict)}</div><div class="sub">Island Rank: ${fmtRank(o.bestIsland)}</div></div>
    <div class="stat-card teal"><div class="lbl">Common General Test සමත්</div><div class="val">${o.cgtPass}</div><div class="sub">${fmtPct(cgtRate)} (Marks ≥ 30)</div></div>
    <div class="stat-card purple"><div class="lbl">Attempt 1 / 2</div><div class="val" style="font-size:20px">${data.filter(s=>s.attempt===1).length} / ${data.filter(s=>s.attempt===2).length}</div><div class="sub">1st / 2nd Attempt</div></div>
    <div class="stat-card orange"><div class="lbl">Subject Streams</div><div class="val">${new Set(data.map(s=>s.stream)).size}</div><div class="sub">Streams in this school</div></div>
  `;
  const male = data.filter(s=>s.gender==='M'), female = data.filter(s=>s.gender==='F');
  mkChart('chart-gender','bar',{
    labels:['Male ♂','Female ♀'],
    datasets:[
      {label:'Appeared', data:[male.filter(s=>!s.isAbsent).length, female.filter(s=>!s.isAbsent).length], backgroundColor:['#60a5fa','#f472b6']},
      {label:'Qualified', data:[male.filter(s=>s.isQualified).length, female.filter(s=>s.isQualified).length], backgroundColor:['#6366f1','#d946ef']}
    ]
  },{plugins:{legend:{position:'bottom'}}});

  mkChart('chart-passcount','bar',{
    labels:['Qualified','විෂය 2ක්','විෂය 1ක්','කිසිවක් නැත'],
    datasets:[{label:'සිසුන් ගණන', data:[o.qualified,o.passBuckets[2],o.passBuckets[1],o.passBuckets[0]],
      backgroundColor:['#22c55e','#3b82f6','#f59e0b','#ef4444'],
      valueLabels:[o.qualified,o.passBuckets[2],o.passBuckets[1],o.passBuckets[0]].map(v=>v+' ('+fmtPct(pct(v,o.appeared))+')')}]
  },{plugins:{legend:{display:false}}});


  // ---- Stream section ----
  const ss = streamSummaries();
  const cs = cfgStreams(ss);
  mkChart('chart-dash-streams', cs.type, cs.data, cs.options);
  document.getElementById('dash-stream-tbl').innerHTML = streamTableHtml(ss, o);

  // ---- Subject section ----
  const subj = dashSubjects();
  const cj = cfgSubjects(subj);
  document.getElementById('dash-subj-wrap').style.height = subjChartHeight(subj.length)+'px';
  mkChart('chart-dash-subjects', cj.type, cj.data, cj.options);
  document.getElementById('dash-subj-tbl').innerHTML = subjectSummaryTableHtml(subj);

  // ---- One card per subject: A/B/C/S/F ----
  Object.keys(charts).filter(k=>k.startsWith('chart-dg-')).forEach(k=>{ charts[k].destroy(); delete charts[k]; });
  document.getElementById('dash-subj-details').innerHTML = subj.map((st,i)=>`
    <div class="card subj-detail-card" style="border-top:5px solid ${subjAccent(i)}">
      <div class="card-head subj-head" style="background:${headGrad(i)}"><div><h3>${esc(subjectName(st.code))}</h3><div class="subj-school">🏫 ${esc(schoolLabel())}</div></div>
        <span>පෙනී සිටි ${st.present} &nbsp;|&nbsp; සමත් ${st.pass} &nbsp;|&nbsp; ${fmtPct(st.pr)}</span></div>
      <div class="card-body subj-detail-body">
        <div class="chart-wrap" style="height:380px"><canvas id="chart-dg-${i}"></canvas></div>
        <div class="tbl-wrap big-tbl">${gradeTableHtml(st)}</div>
      </div>
    </div>`).join('');
  subj.forEach((st,i)=>{ const c = cfgGrades(st); mkChart('chart-dg-'+i, c.type, c.data, c.options); });
}

// Subjects shown on the dashboard, in subject-code order
function dashSubjects(){
  return allSubjectStats().sort((a,b)=>{ const an=parseFloat(a.code), bn=parseFloat(b.code); return an===bn ? a.code.localeCompare(b.code) : an-bn; });
}
function subjChartHeight(n){ return Math.max(320, n*46+80); }
function legendLightDark(){ return [
  {text:'පෙනී සිටි (Appeared)', fillStyle:'#cbd5e1', strokeStyle:'#64748b', lineWidth:2, datasetIndex:0},
  {text:'සමත් (Passed / Qualified)', fillStyle:'#6366f1', strokeStyle:'#6366f1', lineWidth:0, datasetIndex:1}]; }

// ---- Chart configs (shared by the screen and the PDF) ----
function cfgStreams(ss){
  return {type:'bar', data:{
    labels: ss.map(s=>s.stream),
    datasets:[
      {label:'පෙනී සිටි (Appeared)', data:ss.map(s=>s.appeared), backgroundColor:ss.map((_,i)=>rainbowLight(i)), borderColor:ss.map((_,i)=>rainbow(i)), borderWidth:2},
      {label:'සමත් (Qualified)', data:ss.map(s=>s.qualified), backgroundColor:ss.map((_,i)=>rainbow(i))}
    ]}, options:{plugins:{legend:{position:'bottom', labels:{generateLabels:legendLightDark, font:{size:13}}}}, scales:{y:{beginAtZero:true, ticks:{font:{size:13}}}, x:{ticks:{autoSkip:false, maxRotation:35, minRotation:0, font:{size:13, weight:'bold'}}}}}};
}
function cfgSubjects(list){
  return {type:'bar', data:{
    labels: list.map(s=>s.code+' - '+subjShort(s.code)),
    datasets:[
      {label:'පෙනී සිටි (Appeared)', data:list.map(s=>s.present), backgroundColor:list.map((_,i)=>rainbowLight(i)), borderColor:list.map((_,i)=>rainbow(i)), borderWidth:2},
      {label:'සමත් (Passed)', data:list.map(s=>s.pass), backgroundColor:list.map((_,i)=>rainbow(i)),
        valueLabels: list.map(s=>s.pass+' ('+fmtPct(s.pr)+')')}
    ]}, options:{indexAxis:'y', plugins:{legend:{position:'bottom', labels:{generateLabels:legendLightDark, font:{size:13}}}}, scales:{x:{beginAtZero:true, ticks:{font:{size:12}}}, y:{ticks:{autoSkip:false, font:{size:13, weight:'bold'}}}},
      layout:{padding:{top:10,right:90,bottom:4,left:4}}}};
}
function cfgGrades(st){
  return {type:'bar', data:{
    labels: GRADES,
    datasets:[{label:'සිසුන් ගණන', data:GRADES.map(g=>st.grades[g]), backgroundColor:GRADE_COLORS,
      valueLabels: GRADES.map(g=>st.grades[g]+' ('+fmtPct(pct(st.grades[g],st.present))+')')}]
  }, options:{plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true, ticks:{precision:0, font:{size:13}}}, x:{ticks:{font:{size:16, weight:'bold'}}}}}};
}

// ---- Dashboard tables ----
function streamTableHtml(ss, o){
  return `<table><thead><tr><th>Stream</th><th>මුළු</th><th>පෙනී සිටි</th><th>නොපැමිණි</th><th>සමත්</th><th>අසමත්</th>
    <th>සමත් අනුපාතය</th><th>සාමාන්‍ය Z-Score</th></tr></thead><tbody>
    ${ss.map(s=>`<tr style="background:${prRowBg(s.pr)}"><td><strong>${esc(s.stream)}</strong></td><td>${s.total}</td><td>${s.appeared}</td><td>${s.absent}</td>
      <td style="color:var(--pass);font-weight:700">${s.qualified}</td><td>${s.notQualified}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><div class="progress-bar" style="width:80px"><div class="progress-fill" style="width:${s.pr}%;background:${prColor(s.pr)}"></div></div><span style="font-weight:700;color:${prColor(s.pr)}">${fmtPct(s.pr)}</span></div></td>
      <td>${s.avgZ===null?'—':s.avgZ.toFixed(3)}</td></tr>`).join('')}
    <tr class="total-row"><td>මුළු එකතුව</td><td>${o.total}</td><td>${o.appeared}</td><td>${o.absent}</td><td>${o.qualified}</td><td>${o.notQualified}</td>
      <td>${fmtPct(o.pr)}</td><td>${o.avgZ===null?'—':o.avgZ.toFixed(3)}</td></tr>
  </tbody></table>`;
}
function subjectSummaryTableHtml(list){
  return `<table><thead><tr><th>#</th><th>විෂය</th><th>ලියාපදිංචි</th><th>පෙනී සිටි</th><th>නොපැමිණි</th><th>සමත්</th><th>අසමත් (F)</th><th>සමත් අනුපාතය</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr style="background:${prRowBg(s.pr)}" class="clickable" onclick="goSubject('${esc(s.code)}')"><td>${i+1}</td><td><strong>${esc(subjectName(s.code))}</strong></td>
      <td>${s.registered}</td><td>${s.present}</td><td>${s.absent}</td><td style="color:var(--pass);font-weight:700">${s.pass}</td><td>${s.grades.F}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><div class="progress-bar" style="width:80px"><div class="progress-fill" style="width:${s.pr}%;background:${prColor(s.pr)}"></div></div><span style="font-weight:700;color:${prColor(s.pr)}">${fmtPct(s.pr)}</span></div></td></tr>`).join('')}
  </tbody></table>`;
}
function gradeTableHtml(st){
  return `<table><thead><tr><th>Grade</th><th>සිසුන් ගණන</th><th>ප්‍රතිශතය</th></tr></thead><tbody>
    ${GRADES.map((g,gi)=>`<tr style="background:${GRADE_COLORS[gi]}1f"><td style="border-left:5px solid ${GRADE_COLORS[gi]}">${gradeBadge(g)}</td><td style="font-weight:700;color:${GRADE_COLORS[gi]}">${st.grades[g]}</td><td>${fmtPct(pct(st.grades[g],st.present))}</td></tr>`).join('')}
    <tr><td><span class="badge grade-plus">Absent</span></td><td>${st.absent}</td><td>—</td></tr>
    <tr class="total-row"><td>පෙනී සිටි</td><td>${st.present}</td><td>සමත් ${fmtPct(st.pr)}</td></tr>
  </tbody></table>`;
}

// ══════════════════════════════════════════════════════
// SUBJECT ANALYSIS
// ══════════════════════════════════════════════════════
function isOn(id){ const el = document.getElementById(id); return !el || el.checked; }
function cfgComp(st){
  return {type:'bar', data:{labels:['Level 1','Level 2','Level 3','Level 4'],
    datasets:[{label:'සිසුන් ගණන', data:['1','2','3','4'].map(k=>st.comps[k]), backgroundColor:['#22c55e','#06b6d4','#8b5cf6','#f97316']}]},
    options:{plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true, ticks:{precision:0}}}}};
}
// Results of one subject split by stream
function subjectByStream(code){
  const data = getData();
  return allStreams().map(stream=>({stream, st: subjectStats(code, data.filter(s=>s.stream===stream))}))
    .filter(x=>x.st.registered>0).sort((a,b)=>b.st.present-a.st.present);
}
function cfgSubjStream(rows){
  return {type:'bar', data:{labels: rows.map(r=>r.stream), datasets:[
    {label:'පෙනී සිටි (Appeared)', data:rows.map(r=>r.st.present), backgroundColor:rows.map((_,i)=>rainbowLight(i)), borderColor:rows.map((_,i)=>rainbow(i)), borderWidth:2},
    {label:'සමත් (Passed)', data:rows.map(r=>r.st.pass), backgroundColor:rows.map((_,i)=>rainbow(i)), valueLabels: rows.map(r=>r.st.pass+' ('+fmtPct(r.st.pr)+')')}
  ]}, options:{plugins:{legend:{position:'bottom', labels:{generateLabels:legendLightDark}}}, scales:{y:{beginAtZero:true, ticks:{precision:0}}, x:{ticks:{autoSkip:false, maxRotation:30, minRotation:0, font:{weight:'bold'}}}}}};
}
function cfgGradeStack(list){
  return {type:'bar', data:{labels: list.map(s=>s.code+' - '+subjShort(s.code)),
    datasets: GRADES.map((g,gi)=>({label:g, data:list.map(s=>+pct(s.grades[g],s.present).toFixed(1)), backgroundColor:GRADE_COLORS[gi], stackLabels:true,
      valueLabels:list.map(s=>String(s.grades[g]))}))},
    options:{indexAxis:'y', plugins:{legend:{position:'bottom'}}, scales:{x:{stacked:true, beginAtZero:true, max:100, ticks:{callback:v=>v+'%'}}, y:{stacked:true, ticks:{autoSkip:false, font:{weight:'bold'}}}},
      layout:{padding:{top:10,right:20,bottom:4,left:4}}}};
}
function cfgStatus(s){
  const vals = [s.qualified, s.notQualified, s.absent];
  return {type:'bar', data:{labels:['Qualified','Not Qualified','Absent'],
    datasets:[{label:'සිසුන් ගණන', data:vals, backgroundColor:['#22c55e','#f97316','#94a3b8'],
      valueLabels: vals.map((v,i)=>i<2 ? v+' ('+fmtPct(pct(v,s.appeared))+')' : String(v))}]},
    options:{plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true, ticks:{precision:0}}, x:{ticks:{font:{weight:'bold'}}}}}};
}
function gradeTotals(subjList){
  const t = {code:'ALL', grades:{A:0,B:0,C:0,S:0,F:0}, present:0};
  subjList.forEach(s=>{ GRADES.forEach(g=>t.grades[g]+=s.grades[g]); t.present+=s.present; });
  return t;
}
function cfgTopZ(list){
  return {type:'bar', data:{labels: list.map(s=>shortLabel(s.name, 30)),
    datasets:[{label:'Z-Score', data:list.map(s=>+s.zscore.toFixed(4)), backgroundColor:list.map((_,i)=>rainbow(i)), valueLabels:list.map(s=>s.zscore.toFixed(4))}]},
    options:{indexAxis:'y', plugins:{legend:{display:false}}, scales:{y:{ticks:{autoSkip:false, font:{size:11}}}}, layout:{padding:{top:10,right:70,bottom:4,left:4}}}};
}
function topZList(list, n){ return list.filter(s=>!s.isAbsent && s.zscore!==null).sort((a,b)=>b.zscore-a.zscore).slice(0, n||15); }
function subjStreamTableHtml(rows){
  return `<table><thead><tr><th>Stream</th><th>ලියාපදිංචි</th><th>පෙනී සිටි</th><th>A</th><th>B</th><th>C</th><th>S</th><th>F</th><th>සමත්</th><th>සමත් අනුපාතය</th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td style="border-left:5px solid ${rainbow(i)}"><strong>${esc(r.stream)}</strong></td><td>${r.st.registered}</td><td>${r.st.present}</td>
      ${GRADES.map((g,gi)=>`<td style="color:${GRADE_COLORS[gi]};font-weight:700">${r.st.grades[g]}</td>`).join('')}
      <td style="font-weight:700">${r.st.pass}</td><td style="font-weight:700;color:${prColor(r.st.pr)}">${fmtPct(r.st.pr)}</td></tr>`).join('')}
  </tbody></table>`;
}

function renderSubjectAnalysis(){
  const sel = document.getElementById('subj-select');
  if(!sel.value && sel.options.length) sel.selectedIndex = 0;
  const code = sel.value;
  if(!code) return;
  const st = subjectStats(code);
  const media = Object.keys(st.media).filter(k=>st.media[k]>0).map(k=>MEDIUM_NAMES[k]+' '+st.media[k]).join(', ') || '—';
  document.getElementById('subj-info').innerHTML =
    `<span><strong>${esc(subjectName(code))}</strong></span>` +
    `<span>ලියාපදිංචි: <strong>${st.registered}</strong></span>` +
    `<span>පෙනී සිටි: <strong>${st.present}</strong></span>` +
    `<span>නොපැමිණි: <strong>${st.absent}</strong></span>` +
    `<span>සමත්: <strong>${st.pass}</strong></span>` +
    `<span>සමත් අනුපාතය: <strong style="color:${prColor(st.pr)}">${fmtPct(st.pr)}</strong></span>` +
    `<span>මාධ්‍යය: <strong>${esc(media)}</strong></span>`;

  const cg = cfgGrades(st); mkChart('chart-subj-grade', cg.type, cg.data, cg.options);
  const bys = subjectByStream(code);
  const cs = cfgSubjStream(bys); mkChart('chart-subj-stream', cs.type, cs.data, cs.options);
  document.getElementById('subj-stream-tbl').innerHTML = subjStreamTableHtml(bys);
  const showStu = isOn('subj-show-stu');
  document.getElementById('subj-stu-section').style.display = showStu ? 'block' : 'none';

  document.getElementById('subj-tbl').innerHTML = `<table><thead><tr><th>Grade</th><th>සිසුන් ගණන</th><th>ප්‍රතිශතය (පෙනී සිටි අයගෙන්)</th></tr></thead><tbody>
    ${GRADES.map((g,i)=>{
      const n = st.grades[g], p = pct(n, st.present);
      return `<tr><td>${gradeBadge(g)}</td><td>${n}</td>
        <td><div style="display:flex;align-items:center;gap:8px"><div class="progress-bar" style="width:140px"><div class="progress-fill" style="width:${p}%;background:${GRADE_COLORS[i]}"></div></div><span>${fmtPct(p)}</span></div></td></tr>`;
    }).join('')}
    <tr><td><span class="badge grade-plus">Absent</span></td><td>${st.absent}</td><td>—</td></tr>
  </tbody></table>`;

  if(!showStu) return;
  const rows = st.rows.slice().sort((a,b)=>(GRADE_ORDER[a.sub.grade]-GRADE_ORDER[b.sub.grade]) || a.rec.name.localeCompare(b.rec.name));
  document.getElementById('subj-stu-tbl').innerHTML = `<table><thead><tr><th>#</th><th>සිසුවාගේ නම</th><th>Index No</th><th>Stream</th><th>මාධ්‍යය</th><th>Grade</th><th>Attempt</th></tr></thead><tbody>
    ${rows.map((x,i)=>`<tr class="clickable" onclick="openStudentModal(${x.rec.id})"><td>${i+1}</td><td><strong>${esc(x.rec.name)}</strong></td><td>${esc(x.rec.indexNo)}</td>
      <td>${esc(x.rec.stream)}</td><td>${MEDIUM_NAMES[x.sub.medium]||'—'}</td><td>${gradeBadge(x.sub.grade)}</td><td>${x.rec.attempt}</td></tr>`).join('')}
  </tbody></table>`;
}

// ══════════════════════════════════════════════════════
// SUBJECT COMPARISON
// ══════════════════════════════════════════════════════
const SC_LABELS = {pr:'සමත් අනුපාතය', present:'පෙනී සිටි ගණන'};
function getSubjectCompare(){
  const crit = document.getElementById('sc-sort').value || 'pr';
  const key = crit==='present' ? 'present' : 'pr';
  const list = allSubjectStats().filter(s=>s.present>0).sort((a,b)=>b[key]-a[key] || b.present-a.present);
  return {list, crit, key};
}
function renderSubjectCompare(){
  const {list, crit, key} = getSubjectCompare();
  const label = SC_LABELS[crit];
  document.getElementById('sc-chart-title').textContent = '🥇 ' + label + ' අනුව විෂය සංසන්දනය';
  const best = list[0];
  document.getElementById('sc-info').innerHTML =
    `<span>විෂය ගණන: <strong>${list.length}</strong></span>` +
    (best ? `<span>ඉහළම: <strong>${esc(subjectName(best.code))}</strong> (${crit==='present'?best.present:fmtPct(best[key])})</span>` : '');
  document.getElementById('sc-wrap').style.height = Math.max(260, list.length*30+40)+'px';
  mkChart('chart-subjcompare','bar',{
    labels: list.map(s=>s.code+' - '+subjShort(s.code)),
    datasets:[{label, data:list.map(s=>crit==='present'?s.present:+s[key].toFixed(1)),
      backgroundColor: list.map((s,i)=>rainbow(i)),
      valueLabels: list.map(s=>crit==='present'?String(s.present):fmtPct(s[key]))}]
  },{indexAxis:'y', plugins:{legend:{display:false}}, scales:{x: crit==='present'?{beginAtZero:true}:{max:100,beginAtZero:true}}});

  const byCode = list.slice();
  document.getElementById('sc-grade-wrap').style.height = Math.max(280, byCode.length*32+70)+'px';
  const gs = cfgGradeStack(byCode); mkChart('chart-sc-grades', gs.type, gs.data, gs.options);
  const showTbl = isOn('sc-show-tbl');
  document.getElementById('sc-tbl-section').style.display = showTbl ? 'block' : 'none';
  if(!showTbl) return;
  const medals=['🥇','🥈','🥉'];
  document.getElementById('sc-tbl').innerHTML = `<table><thead><tr><th>Rank</th><th>විෂය</th><th>පෙනී සිටි</th><th>නොපැමිණි</th>
    <th>A</th><th>B</th><th>C</th><th>S</th><th>F</th><th>සමත්</th><th>සමත් අනුපාතය</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr style="background:${prRowBg(s.pr)}" class="clickable" onclick="goSubject('${esc(s.code)}')">
      <td style="font-weight:${i<3?700:400}">${i<3?medals[i]+' ':''}${i+1}</td><td><strong>${esc(subjectName(s.code))}</strong></td>
      <td>${s.present}</td><td>${s.absent}</td>
      ${GRADES.map(g=>`<td>${s.grades[g]}</td>`).join('')}
      <td style="font-weight:700">${s.pass}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><div class="progress-bar" style="width:80px"><div class="progress-fill" style="width:${s.pr}%;background:${prColor(s.pr)}"></div></div><span style="font-weight:700;color:${prColor(s.pr)}">${fmtPct(s.pr)}</span></div></td></tr>`).join('')}
  </tbody></table>`;
}
function goSubject(code){
  showPage('subjects');
  document.getElementById('subj-select').value = code;
  renderSubjectAnalysis();
}

// ══════════════════════════════════════════════════════
// STREAM ANALYSIS
// ══════════════════════════════════════════════════════
function renderStreams(){
  const stream = document.getElementById('st-stream').value;
  const ss = streamSummaries();
  document.getElementById('st-summary').style.display = stream ? 'none' : 'block';
  document.getElementById('st-detail').style.display = stream ? 'block' : 'none';
  if(!stream){
    document.getElementById('st-info').innerHTML = `<span>Streams: <strong>${ss.length}</strong></span><span>Stream එකක් තෝරා එහි විෂය සහ සිසුන් බලන්න</span>`;
    mkChart('chart-streams','bar',{
      labels: ss.map(s=>s.stream),
      datasets:[
        {label:'පෙනී සිටි', data:ss.map(s=>s.appeared), backgroundColor:ss.map((_,i)=>rainbowLight(i)), borderColor:ss.map((_,i)=>rainbow(i)), borderWidth:2},
        {label:'සමත්', data:ss.map(s=>s.qualified), backgroundColor:ss.map((_,i)=>rainbow(i))}
      ]
    },{plugins:{legend:{position:'bottom'}}, scales:{x:{ticks:{autoSkip:false, maxRotation:40, minRotation:0}}}});
    document.getElementById('st-tbl').innerHTML = `<table><thead><tr><th>Stream</th><th>මුළු</th><th>පෙනී සිටි</th><th>නොපැමිණි</th><th>සමත්</th>
      <th>සමත් අනුපාතය</th><th>සාමාන්‍ය Z-Score</th><th>ඉහළම District Rank</th></tr></thead><tbody>
      ${ss.map(s=>`<tr class="clickable" style="background:${prRowBg(s.pr)}" onclick="pickStream('${esc(s.stream)}')"><td><strong>${esc(s.stream)}</strong></td>
        <td>${s.total}</td><td>${s.appeared}</td><td>${s.absent}</td><td style="color:var(--pass);font-weight:700">${s.qualified}</td>
        <td><span style="font-weight:700;color:${prColor(s.pr)}">${fmtPct(s.pr)}</span></td>
        <td>${s.avgZ===null?'—':s.avgZ.toFixed(3)}</td><td>${fmtRank(s.bestDistrict)}</td></tr>`).join('')}
    </tbody></table>`;
    return;
  }
  const s = ss.find(x=>x.stream===stream);
  if(!s){ document.getElementById('st-info').innerHTML = 'මෙම Attempt එකේ දත්ත නැත'; document.getElementById('st-stats').innerHTML=''; document.getElementById('st-subj-tbl').innerHTML=''; document.getElementById('st-stu-tbl').innerHTML=''; return; }
  document.getElementById('st-info').innerHTML = `<span><strong>${esc(stream)}</strong></span><span>මුළු: <strong>${s.total}</strong></span>`;
  document.getElementById('st-stats').innerHTML = `
    <div class="stat-card purple"><div class="lbl">පෙනී සිටි</div><div class="val">${s.appeared}</div><div class="sub">Absent ${s.absent}</div></div>
    <div class="stat-card pass"><div class="lbl">සමත්</div><div class="val">${s.qualified}</div><div class="sub">Qualified</div></div>
    <div class="stat-card gold"><div class="lbl">සමත් අනුපාතය</div><div class="val">${fmtPct(s.pr)}</div><div class="sub">Pass Rate</div></div>
    <div class="stat-card pink"><div class="lbl">සාමාන්‍ය Z-Score</div><div class="val">${s.avgZ===null?'—':s.avgZ.toFixed(3)}</div><div class="sub">Best District Rank: ${fmtRank(s.bestDistrict)}</div></div>`;
  const subj = allSubjectStats(s.list).filter(x=>x.present>0).sort((a,b)=>b.pr-a.pr);
  const c1 = cfgStatus(s); mkChart('chart-st-status', c1.type, c1.data, c1.options);
  const c2 = cfgGrades(gradeTotals(subj)); mkChart('chart-st-grade', c2.type, c2.data, c2.options);
  document.getElementById('st-subj-wrap').style.height = subjChartHeight(subj.length)+'px';
  const c3 = cfgSubjects(subj); mkChart('chart-st-subj', c3.type, c3.data, c3.options);
  document.getElementById('st-subj-tbl').innerHTML = `<table><thead><tr><th>විෂය</th><th>පෙනී සිටි</th><th>A</th><th>B</th><th>C</th><th>S</th><th>F</th><th>සමත් අනුපාතය</th></tr></thead><tbody>
    ${subj.map(x=>`<tr style="background:${prRowBg(x.pr)}"><td><strong>${esc(subjectName(x.code))}</strong></td><td>${x.present}</td>${GRADES.map(g=>`<td>${x.grades[g]}</td>`).join('')}
      <td style="font-weight:700;color:${prColor(x.pr)}">${fmtPct(x.pr)}</td></tr>`).join('')}
  </tbody></table>`;
  const showStu = isOn('st-show-stu');
  document.getElementById('st-stu-section').style.display = showStu ? 'block' : 'none';
  if(!showStu) return;
  const top = topZList(s.list, 15);
  document.getElementById('st-top-wrap').style.height = Math.max(220, top.length*28+50)+'px';
  const c4 = cfgTopZ(top); mkChart('chart-st-top', c4.type, c4.data, c4.options);
  document.getElementById('st-stu-tbl').innerHTML = studentTableHtml(s.list.slice().sort(studentSort), 0);
}
function pickStream(st){ document.getElementById('st-stream').value = st; renderStreams(); }

// ══════════════════════════════════════════════════════
// STUDENTS
// ══════════════════════════════════════════════════════
function getFilteredStudents(){
  const q = (document.getElementById('stu-search').value||'').toLowerCase().trim();
  const gender = document.getElementById('stu-gender').value;
  const stream = document.getElementById('stu-stream').value;
  const status = document.getElementById('stu-status').value;
  const passes = document.getElementById('stu-passes').value;
  return getData().filter(s=>{
    if(q && !(s.name.toLowerCase().includes(q) || s.indexNo.toLowerCase().includes(q))) return false;
    if(gender && s.gender!==gender) return false;
    if(stream && s.stream!==stream) return false;
    if(status==='qualified' && !s.isQualified) return false;
    if(status==='notqualified' && (s.isQualified || s.isAbsent)) return false;
    if(status==='absent' && !s.isAbsent) return false;
    if(passes!=='' && (s.isAbsent || s.totalPassed!==Number(passes))) return false;
    return true;
  });
}
function studentTableHtml(items, startIdx){
  if(!items.length) return '<p style="padding:20px;text-align:center;color:var(--muted)">සිසුන් හමු නොවීය</p>';
  return `<table><thead><tr>
    <th>#</th><th>සිසුවාගේ නම</th><th>Index No</th><th>ස්ත්‍රී/පුරුෂ</th><th>Subject 1</th><th>Subject 2</th><th>Subject 3</th>
    <th>Stream</th><th>Z-Score</th><th>District Rank</th><th>Island Rank</th><th>G. English</th><th>CGT</th><th>Attempt</th><th>තත්ත්වය</th></tr></thead><tbody>
    ${items.map((s,i)=>{
      const rowBg = s.isAbsent ? 'rgba(100,116,139,0.06)' : (s.isQualified ? 'rgba(22,163,74,0.05)' : 'transparent');
      return `<tr class="clickable" style="background:${rowBg}" onclick="openStudentModal(${s.id})">
        <td>${startIdx+i+1}</td><td class="name-cell"><strong>${esc(s.name)}</strong></td><td>${esc(s.indexNo)}</td><td>${genderBadge(s.gender)}</td>
        <td>${subjectCellHtml(s.subjects[0])}</td><td>${subjectCellHtml(s.subjects[1])}</td><td>${subjectCellHtml(s.subjects[2])}</td>
        <td>${esc(s.stream)}</td><td>${fmtZ(s.zscore)}</td><td>${fmtRank(s.districtRank)}</td><td>${fmtRank(s.islandRank)}</td>
        <td>${s.genEnglish?gradeBadge(s.genEnglish.grade):'—'}</td>
        <td>${s.cgtStatus==='marks'?s.cgtMarks:(s.cgtStatus==='absent'?'Absent':'—')}</td><td>${s.attempt}</td>
        <td>${statusBadge(s)}</td></tr>`;
    }).join('')}
  </tbody></table>`;
}
function renderStudents(){
  const list = getFilteredStudents().sort(studentSort);
  document.getElementById('stu-info').innerHTML =
    `<span><strong>${list.length}</strong> සිසුන් හමු විය</span>` +
    `<span>සමත්: <strong>${list.filter(s=>s.isQualified).length}</strong></span>` +
    `<span>නොපැමිණි: <strong>${list.filter(s=>s.isAbsent).length}</strong></span>` +
    `<span style="color:var(--muted)">සිසුවෙකු මත click කර සම්පූර්ණ ප්‍රතිඵල බලන්න</span>`;
  const totalPages = Math.max(1, Math.ceil(list.length / STU_PER_PAGE));
  if(stuPage>totalPages) stuPage = totalPages;
  const startIdx = (stuPage-1)*STU_PER_PAGE;
  document.getElementById('stu-tbl').innerHTML = studentTableHtml(list.slice(startIdx, startIdx+STU_PER_PAGE), startIdx);
  let pg = '';
  for(let p=1;p<=totalPages;p++){
    if(p===1||p===totalPages||Math.abs(p-stuPage)<=2) pg += `<button class="pg-btn ${p===stuPage?'active':''}" onclick="stuPage=${p};renderStudents()">${p}</button>`;
    else if(Math.abs(p-stuPage)===3) pg += `<span style="padding:6px 4px;color:var(--muted)">…</span>`;
  }
  document.getElementById('stu-pages').innerHTML = totalPages>1 ? pg : '';
}

// ══════════════════════════════════════════════════════
// STUDENT MODAL / RESULT SLIP
// ══════════════════════════════════════════════════════
function studentSubjectRows(s){
  return s.subjects.map((sub,i)=>{
    if(!sub) return `<tr><td>${i+1}</td><td colspan="4">—</td></tr>`;
    return `<tr><td>${i+1}</td><td>${esc(subjectName(sub.code))}</td><td>${MEDIUM_NAMES[sub.medium]||'—'}</td><td>${gradeBadge(sub.grade)}</td><td>${sub.comp||'—'}</td></tr>`;
  }).join('');
}
function openStudentModal(id){
  const s = ALL.find(x=>x.id===id);
  if(!s) return;
  document.getElementById('modal-title').textContent = '👤 ' + s.name;
  document.getElementById('modal-body').innerHTML = `
    <div class="filter-row" style="justify-content:flex-end;margin-bottom:14px">
      <span class="dl-label">⬇ ප්‍රතිඵල පත්‍රිකාව</span>
      <button class="dl-btn pdf" onclick="dlStudentSlipPDF(${s.id})">📄 PDF</button>
    </div>
    <div class="info-row">
      <span>Index No: <strong>${esc(s.indexNo)}</strong></span>
      <span>ස්ත්‍රී/පුරුෂ: <strong>${s.gender==='M'?'Male':(s.gender==='F'?'Female':'—')}</strong></span>
      <span>Stream: <strong>${esc(s.stream)}</strong></span>
      <span>Attempt: <strong>${s.attempt}</strong></span>
    </div>
    <div class="stat-grid" style="grid-template-columns:repeat(4,1fr)">
      <div class="stat-card ${s.isQualified?'pass':(s.isAbsent?'':'fail')}"><div class="lbl">තත්ත්වය</div><div class="val" style="font-size:17px">${statusText(s)}</div></div>
      <div class="stat-card pink"><div class="lbl">Z-Score</div><div class="val">${fmtZ(s.zscore)}</div></div>
      <div class="stat-card blue"><div class="lbl">District Rank</div><div class="val">${fmtRank(s.districtRank)}</div></div>
      <div class="stat-card purple"><div class="lbl">Island Rank</div><div class="val">${fmtRank(s.islandRank)}</div></div>
    </div>
    <div class="section-title">විෂය ප්‍රතිඵල</div>
    <div class="tbl-wrap"><table><thead><tr><th>#</th><th>විෂය</th><th>මාධ්‍යය</th><th>Grade</th><th>Competency</th></tr></thead><tbody>${studentSubjectRows(s)}</tbody></table></div>
    <div class="info-row" style="margin-top:14px">
      <span>සමත් විෂය: <strong>${s.isAbsent?'—':s.totalPassed}</strong> (${resultPattern(s)})</span>
      <span>General English: <strong>${s.genEnglish ? (s.genEnglish.grade==='+'?'Absent':s.genEnglish.grade) : '—'}</strong></span>
      <span>Common General Test: <strong>${s.cgtStatus==='marks'?s.cgtMarks:(s.cgtStatus==='absent'?'Absent':'—')}</strong></span>
    </div>`;
  document.getElementById('modal-overlay').classList.add('open');
}
function closeModal(){ document.getElementById('modal-overlay').classList.remove('open'); }
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeModal(); });

// ══════════════════════════════════════════════════════
// TOP PERFORMERS
// ══════════════════════════════════════════════════════
function getTopPerformersList(){
  const stream = document.getElementById('tp-stream').value;
  const gender = document.getElementById('tp-gender').value;
  return getData().filter(s=>!s.isAbsent && s.zscore!==null && (!stream || s.stream===stream) && (!gender || s.gender===gender))
    .sort((a,b)=>b.zscore-a.zscore);
}
function renderTopPerformers(){
  const stream = document.getElementById('tp-stream').value;
  const list = getTopPerformersList();
  document.getElementById('tp-info').innerHTML =
    `<span>${stream ? esc(stream) : 'සියලු Streams'}</span>` +
    `<span>Z-Score ඇති සිසුන්: <strong>${list.length}</strong></span>` +
    `<span>ඉහළම Z-Score: <strong>${list[0]?fmtZ(list[0].zscore):'-'}</strong></span>`;
  const medals=['🥇','🥈','🥉'];
  document.getElementById('tp-tbl').innerHTML = list.length ? `<table><thead><tr><th>Rank</th><th>සිසුවාගේ නම</th><th>Index No</th><th>Stream</th>
    <th>Subject 1</th><th>Subject 2</th><th>Subject 3</th><th>Z-Score</th><th>District Rank</th><th>Island Rank</th><th>තත්ත්වය</th></tr></thead><tbody>
    ${list.map((s,i)=>{
      const top = i<3;
      const style = top ? `background:linear-gradient(90deg,${['#fef9c3','#f1f5f9','#fef3e2'][i]},transparent)` : '';
      return `<tr class="clickable" style="${style}" onclick="openStudentModal(${s.id})"><td style="font-weight:${top?700:400}">${top?medals[i]+' ':''}${i+1}</td>
        <td><strong>${esc(s.name)}</strong></td><td>${esc(s.indexNo)}</td><td>${esc(s.stream)}</td>
        <td>${subjectCellHtml(s.subjects[0])}</td><td>${subjectCellHtml(s.subjects[1])}</td><td>${subjectCellHtml(s.subjects[2])}</td>
        <td style="font-weight:700;color:#7c3aed">${fmtZ(s.zscore)}</td><td>${fmtRank(s.districtRank)}</td><td>${fmtRank(s.islandRank)}</td><td>${statusBadge(s)}</td></tr>`;
    }).join('')}</tbody></table>` : '<p style="padding:20px;text-align:center;color:var(--muted)">දත්ත නොමැත</p>';
}

// ══════════════════════════════════════════════════════
// GENERAL ENGLISH & CGT
// ══════════════════════════════════════════════════════
const CGT_BANDS = [[0,29,'0-29'],[30,39,'30-39'],[40,49,'40-49'],[50,59,'50-59'],[60,69,'60-69'],[70,100,'70+']];
function geCgtStats(){
  const data = getData().filter(s=>!s.isAbsent);
  const ge = {A:0,B:0,C:0,S:0,F:0,'+':0};
  data.forEach(s=>{ if(s.genEnglish && ge[s.genEnglish.grade]!==undefined) ge[s.genEnglish.grade]++; });
  const gePresent = GRADES.reduce((a,g)=>a+ge[g],0);
  const gePass = ge.A+ge.B+ge.C+ge.S;
  const marks = data.filter(s=>s.cgtStatus==='marks').map(s=>s.cgtMarks);
  const bands = CGT_BANDS.map(b=>marks.filter(m=>m>=b[0] && m<=b[1]).length);
  return {ge, gePresent, gePass, geAbsent:ge['+'], marks, bands,
    cgtPass: marks.filter(m=>m>=30).length, cgtAbsent: data.filter(s=>s.cgtStatus==='absent').length,
    cgtAvg: avg(marks), cgtMax: marks.length?Math.max(...marks):null};
}
function renderGeCgt(){
  const g = geCgtStats();
  document.getElementById('ge-stats').innerHTML = `
    <div class="stat-card blue"><div class="lbl">G. English පෙනී සිටි</div><div class="val">${g.gePresent}</div><div class="sub">Absent ${g.geAbsent}</div></div>
    <div class="stat-card pass"><div class="lbl">G. English සමත්</div><div class="val">${g.gePass}</div><div class="sub">${fmtPct(pct(g.gePass,g.gePresent))} (A/B/C/S)</div></div>
    <div class="stat-card purple"><div class="lbl">CGT පෙනී සිටි</div><div class="val">${g.marks.length}</div><div class="sub">Absent ${g.cgtAbsent}</div></div>
    <div class="stat-card gold"><div class="lbl">CGT සමත් (≥30)</div><div class="val">${fmtPct(pct(g.cgtPass,g.marks.length))}</div><div class="sub">${g.cgtPass} students | Avg ${g.cgtAvg===null?'—':g.cgtAvg.toFixed(1)} | Max ${g.cgtMax===null?'—':g.cgtMax}</div></div>`;
  mkChart('chart-ge','bar',{labels:GRADES, datasets:[{label:'සිසුන් ගණන', data:GRADES.map(x=>g.ge[x]), backgroundColor:GRADE_COLORS}]},{plugins:{legend:{display:false}}});
  mkChart('chart-cgt','bar',{labels:CGT_BANDS.map(b=>b[2]), datasets:[{label:'සිසුන් ගණන', data:g.bands,
    backgroundColor:CGT_BANDS.map(b=>b[0]<30?'#dc2626':'#16a34a')}]},{plugins:{legend:{display:false}}});
  document.getElementById('ge-tbl').innerHTML = `<table><thead><tr><th>General English Grade</th><th>සිසුන්</th><th>%</th><th style="width:40px"></th><th>CGT ලකුණු පරාසය</th><th>සිසුන්</th><th>%</th></tr></thead><tbody>
    ${[0,1,2,3,4,5].map(i=>{
      const gr = GRADES[i];
      const left = gr ? `<td>${gradeBadge(gr)}</td><td>${g.ge[gr]}</td><td>${fmtPct(pct(g.ge[gr],g.gePresent))}</td>` : `<td>${gradeBadge('+')}</td><td>${g.geAbsent}</td><td>—</td>`;
      return `<tr>${left}<td></td><td>${CGT_BANDS[i][2]}</td><td>${g.bands[i]}</td><td>${fmtPct(pct(g.bands[i],g.marks.length))}</td></tr>`;
    }).join('')}
  </tbody></table>`;
}

// ══════════════════════════════════════════════════════
// DRAG & DROP
// ══════════════════════════════════════════════════════
(function initDrop(){
  const dz = document.getElementById('drop-zone');
  if(!dz) return;
  ['dragenter','dragover'].forEach(ev=>dz.addEventListener(ev, e=>{ e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave','drop'].forEach(ev=>dz.addEventListener(ev, e=>{ e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', e=>{ const f = e.dataTransfer.files && e.dataTransfer.files[0]; if(f) loadFile(f); });
})();


// ══════════════════════════════════════════════════════
// CSV DOWNLOADS
// ══════════════════════════════════════════════════════
function csvName(part){ return 'AL_' + part + '_' + fileSafe(SCHOOL_NAME) + (attemptFilter?'_Attempt'+attemptFilter:'') + '.csv'; }
function studentCsvRows(list){
  const rows = [['#','Name','Index No','Gender','Subject1','Subject2','Subject3','Subjects Passed','Result','Stream','Z-Score','District Rank','Island Rank','General English','CGT Marks','Attempt','Status']];
  list.forEach((s,i)=>rows.push([i+1, s.name, s.indexNo, s.gender, subjCsvLabel(s.subjects[0]), subjCsvLabel(s.subjects[1]), subjCsvLabel(s.subjects[2]),
    s.isAbsent?'':s.totalPassed, resultPattern(s), s.stream, s.zscore!==null?s.zscore.toFixed(4):'', fmtRankCsv(s.districtRank), fmtRankCsv(s.islandRank),
    subjCsvLabel(s.genEnglish), s.cgtStatus==='marks'?s.cgtMarks:(s.cgtStatus==='absent'?'ABS':''), s.attempt, statusText(s)]));
  return rows;
}
function fmtRankCsv(r){ return r===null||r===undefined ? '' : r; }
function dlStudentCSV(all){
  const list = (all ? getData().slice() : getFilteredStudents()).sort(studentSort);
  downloadCSV(csvName('Students'), [['School', SCHOOL_NAME],[]].concat(studentCsvRows(list)));
}
function dlDashboardCSV(){
  const o = summarize(getData());
  const rows = [['School', SCHOOL_NAME],['Attempt', attemptFilter||'1 & 2'],[],['Metric','Value'],
    ['Total Candidates', o.total],['Appeared', o.appeared],['Absent', o.absent],['Qualified', o.qualified],['Pass Rate %', o.pr.toFixed(1)],
    ['Passed 2 subjects', o.passBuckets[2]],['Passed 1 subject', o.passBuckets[1]],['Passed none', o.passBuckets[0]],
    ['Male', o.male],['Female', o.female],['Average Z-Score', o.avgZ===null?'':o.avgZ.toFixed(4)],['Highest Z-Score', o.maxZ===null?'':o.maxZ.toFixed(4)],
    ['Best District Rank', fmtRankCsv(o.bestDistrict)],['Best Island Rank', fmtRankCsv(o.bestIsland)],
    ['CGT Pass Count', o.cgtPass],['CGT Pass Rate %', pct(o.cgtPass,o.cgtEligible).toFixed(1)]];
  downloadCSV(csvName('Dashboard'), rows);
}
function dlSubjectCSV(){
  const code = document.getElementById('subj-select').value;
  if(!code) return;
  const st = subjectStats(code);
  const rows = [['School', SCHOOL_NAME],['Subject', subjectName(code)],['Registered', st.registered],['Present', st.present],['Absent', st.absent],
    ['Passed', st.pass],['Pass Rate %', st.pr.toFixed(1)],[],['Grade','Count','% of Present']];
  GRADES.forEach(g=>rows.push([g, st.grades[g], pct(st.grades[g],st.present).toFixed(1)]));
  rows.push([],['#','Name','Index No','Stream','Medium','Grade','Attempt']);
  st.rows.slice().sort((a,b)=>(GRADE_ORDER[a.sub.grade]-GRADE_ORDER[b.sub.grade]) || a.rec.name.localeCompare(b.rec.name))
    .forEach((x,i)=>rows.push([i+1, x.rec.name, x.rec.indexNo, x.rec.stream, MEDIUM_NAMES[x.sub.medium]||'', x.sub.grade==='+'?'ABS':x.sub.grade, x.rec.attempt]));
  downloadCSV(csvName('Subject_'+code), rows);
}
function dlSubjectCompareCSV(){
  const {list} = getSubjectCompare();
  const rows = [['School', SCHOOL_NAME],[],['Rank','Subject','Present','Absent','A','B','C','S','F','Passed','Pass Rate %']];
  list.forEach((s,i)=>rows.push([i+1, subjectName(s.code), s.present, s.absent, s.grades.A, s.grades.B, s.grades.C, s.grades.S, s.grades.F, s.pass, s.pr.toFixed(1)]));
  downloadCSV(csvName('Subjects'), rows);
}
function dlStreamSummaryCSV(){
  const rows = [['School', SCHOOL_NAME],[],['Stream','Total','Appeared','Absent','Qualified','Pass Rate %','Avg Z-Score','Best District Rank']];
  streamSummaries().forEach(s=>rows.push([s.stream, s.total, s.appeared, s.absent, s.qualified, s.pr.toFixed(1), s.avgZ===null?'':s.avgZ.toFixed(4), fmtRankCsv(s.bestDistrict)]));
  downloadCSV(csvName('Streams'), rows);
}
function dlStreamCSV(){
  const stream = document.getElementById('st-stream').value;
  if(!stream){ dlStreamSummaryCSV(); return; }
  const s = streamSummaries().find(x=>x.stream===stream);
  if(!s) return;
  const rows = [['School', SCHOOL_NAME],['Stream', stream],['Appeared', s.appeared],['Qualified', s.qualified],['Pass Rate %', s.pr.toFixed(1)],[],
    ['Subject','Present','A','B','C','S','F','Pass Rate %']];
  allSubjectStats(s.list).filter(x=>x.present>0).sort((a,b)=>b.pr-a.pr)
    .forEach(x=>rows.push([subjectName(x.code), x.present, x.grades.A, x.grades.B, x.grades.C, x.grades.S, x.grades.F, x.pr.toFixed(1)]));
  rows.push([]);
  downloadCSV(csvName('Stream_'+fileSafe(stream)), rows.concat(studentCsvRows(s.list.slice().sort(studentSort))));
}
function dlTopCSV(){
  const list = getTopPerformersList();
  const rows = [['School', SCHOOL_NAME],[],['Rank','Name','Index No','Stream','Subject1','Subject2','Subject3','Z-Score','District Rank','Island Rank','Status']];
  list.forEach((s,i)=>rows.push([i+1, s.name, s.indexNo, s.stream, subjCsvLabel(s.subjects[0]), subjCsvLabel(s.subjects[1]), subjCsvLabel(s.subjects[2]),
    s.zscore.toFixed(4), fmtRankCsv(s.districtRank), fmtRankCsv(s.islandRank), statusText(s)]));
  downloadCSV(csvName('TopPerformers'), rows);
}
function dlGeCgtCSV(){
  const g = geCgtStats();
  const rows = [['School', SCHOOL_NAME],[],['General English Grade','Count']];
  GRADES.forEach(x=>rows.push([x, g.ge[x]])); rows.push(['Absent', g.geAbsent],[],['CGT Marks Band','Count']);
  CGT_BANDS.forEach((b,i)=>rows.push([b[2], g.bands[i]])); rows.push(['Absent', g.cgtAbsent],['CGT Pass (>=30)', g.cgtPass]);
  downloadCSV(csvName('GeneralEnglish_CGT'), rows);
}

// ══════════════════════════════════════════════════════
// PDF (PRINT) DOWNLOADS
// ══════════════════════════════════════════════════════
const SLIP_CSS = `
  .slip{page-break-after:always;break-after:page}
  .slip:last-child{page-break-after:auto;break-after:auto}
  .slip-info{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;font-size:12px;margin:4px 0 14px}
  .slip-info div{padding:6px 0;border-bottom:1px dashed #e2e8f0}
  .slip-info b{color:#0d1b3e}
  .g{display:inline-block;min-width:26px;text-align:center;padding:2px 8px;border-radius:10px;font-weight:700;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .gA{background:#ede9fe;color:#6d28d9}.gB{background:#dbeafe;color:#1d4ed8}.gC{background:#dcfce7;color:#15803d}
  .gS{background:#fef3c7;color:#b45309}.gF{background:#fee2e2;color:#b91c1c}.gX{background:#f1f5f9;color:#64748b}
  .sign{display:flex;justify-content:space-between;margin-top:46px;font-size:11px;color:#475569}
  .sign div{border-top:1px dotted #94a3b8;padding-top:6px;width:200px;text-align:center}
  .page-break{page-break-before:always;break-before:page;height:0}
  .subj-page{page-break-before:always;break-before:page;page-break-inside:avoid;break-inside:avoid}
  .subj-page-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;background:linear-gradient(135deg,#0b1730 0%,#1a3a7a 100%);color:#fff;padding:18px 22px;border-radius:14px;margin-bottom:16px;border-bottom:4px solid #f0c040;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .subj-page-head h2{margin:0 0 6px;font-size:27px;line-height:1.25;color:#fff;font-weight:800}
  .subj-page-head .school{font-size:19px;font-weight:700;color:#fff;margin-bottom:4px}
  .subj-page-head .sub{font-size:12.5px;color:rgba(255,255,255,0.85)}
  .subj-page .stat-row{flex-wrap:nowrap}
  table.mid{font-size:12.5px}
  table.mid td{padding:7px 10px;white-space:nowrap}
  table.mid th{font-size:10px;padding:9px 10px}
  table.big{font-size:13.5px}
  table.big th{font-size:10.5px;padding:10px 12px}
  table.big td{padding:9px 12px}
  tr.gr td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .subj-page table.big{font-size:15px}
  .subj-page table.big td{padding:10px 14px}
  .subj-page .sbox{min-width:0;flex:1;padding:12px 6px}
  tr.tot td{font-weight:700;background:#eef2ff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
`;
function pdfHeaderHtml(title, subtitle){
  return `<div class="pdf-header">
    <div class="pdf-header-row">
      <div><h1>${title}</h1><div class="sub">${subtitle}</div><div class="sub">Generated: ${new Date().toLocaleString('si-LK')}</div></div>
      <div class="pdf-badge">🏫 ${esc(schoolLabel())}</div>
    </div>
  </div>`;
}
const PDF_FOOTER = `<div class="footer">MR/ Thelijjawila Central College | Analyzer created by ICT UNIT | Zonal Education Office - Kebithigollewa (කලාප අධ්‍යාපන කාර්යාලය - කැබිතිගොල්ලෑව)</div>`;
function openPrintWindow(title, innerHtml){
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(title)}</title>
  <style>${PDF_CSS}${SLIP_CSS}</style></head><body>${innerHtml}</body></html>`;
  const w = window.open('', '_blank');
  if(!w){ alert('Popup blocked. කරුණාකර popup allow කරන්න.'); return; }
  w.document.write(html); w.document.close();
  setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){} }, 500);
}
function printReport(title, subtitle, statBoxesHtml, bodyHtml){
  openPrintWindow(title, `${pdfHeaderHtml(title, subtitle)}
  <div class="pdf-body">
    ${statBoxesHtml ? `<div class="stat-row">${statBoxesHtml}</div>` : ''}
    ${bodyHtml}
  </div>${PDF_FOOTER}`);
}
function pdfGrade(g){ return g==='+' ? '<span class="g gX">AB</span>' : `<span class="g g${g}">${g}</span>`; }
function pdfSubj(sub){ return sub ? `${esc(sub.code||'')} ${pdfGrade(sub.grade)}` : '—'; }
function pdfH2(t){ return `<h2 style="font-size:13px;color:#0d1b3e;margin:18px 0 8px;page-break-after:avoid;break-after:avoid">${t}</h2>`; }
function pdfSubtitle(extra){ return esc(schoolLabel()) + (extra?' | '+extra:'') + attemptNote(); }

function dashboardStatBoxes(o){
  return sbox('blue',o.total,'Total') + sbox('purple',o.appeared,'Appeared') + sbox('fail',o.absent,'Absent')
    + sbox('pass',o.qualified,'Qualified') + sbox('gold',fmtPct(o.pr),'Pass Rate')
    + sbox('pink',o.avgZ===null?'—':o.avgZ.toFixed(3),'Avg Z-Score') + sbox('blue',fmtRank(o.bestDistrict),'Best District Rank');
}
function streamTablePdf(ss){
  return `<table><thead><tr><th>Stream</th><th>Total</th><th>Appeared</th><th>Absent</th><th>Qualified</th><th>Pass Rate</th><th>Avg Z</th><th>Best Dist. Rank</th></tr></thead><tbody>
    ${ss.map(s=>`<tr><td>${esc(s.stream)}</td><td>${s.total}</td><td>${s.appeared}</td><td>${s.absent}</td><td>${s.qualified}</td>
      <td style="color:${prColor(s.pr)};font-weight:700">${fmtPct(s.pr)}</td><td>${s.avgZ===null?'—':s.avgZ.toFixed(3)}</td><td>${fmtRank(s.bestDistrict)}</td></tr>`).join('')}
  </tbody></table>`;
}
function subjectTablePdf(list){
  return `<table><thead><tr><th>#</th><th>Subject</th><th>Present</th><th>Absent</th><th>A</th><th>B</th><th>C</th><th>S</th><th>F</th><th>Passed</th><th>Pass Rate</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(subjectName(s.code))}</td><td>${s.present}</td><td>${s.absent}</td>${GRADES.map(g=>`<td>${s.grades[g]}</td>`).join('')}
      <td>${s.pass}</td><td style="color:${prColor(s.pr)};font-weight:700">${fmtPct(s.pr)}</td></tr>`).join('')}
  </tbody></table>`;
}
function cfgImage(cfg, w, h){ return offscreenChartImage(cfg.type, cfg.data, cfg.options, w, h); }
function genderCfg(data){
  const male = data.filter(s=>s.gender==='M'), female = data.filter(s=>s.gender==='F');
  return {type:'bar', data:{labels:['Male','Female'], datasets:[
    {label:'Appeared', data:[male.filter(s=>!s.isAbsent).length, female.filter(s=>!s.isAbsent).length], backgroundColor:['#60a5fa','#f472b6']},
    {label:'Qualified', data:[male.filter(s=>s.isQualified).length, female.filter(s=>s.isQualified).length], backgroundColor:['#6366f1','#d946ef']}]},
    options:{plugins:{legend:{position:'bottom'}}}};
}
function passCountCfg(o){
  return {type:'bar', data:{labels:['Qualified','2 subjects','1 subject','None'], datasets:[{label:'Students',
    data:[o.qualified,o.passBuckets[2],o.passBuckets[1],o.passBuckets[0]], backgroundColor:['#22c55e','#3b82f6','#f59e0b','#ef4444'],
    valueLabels:[o.qualified,o.passBuckets[2],o.passBuckets[1],o.passBuckets[0]].map(v=>v+' ('+fmtPct(pct(v,o.appeared))+')')}]},
    options:{plugins:{legend:{display:false}}}};
}
function streamTablePdfFull(ss, o){
  return `<table><thead><tr><th>Stream</th><th>Total</th><th>Appeared</th><th>Absent</th><th>Qualified</th><th>Not Qual.</th><th>Pass Rate</th><th>Avg Z</th></tr></thead><tbody>
    ${ss.map(s=>`<tr><td>${esc(s.stream)}</td><td>${s.total}</td><td>${s.appeared}</td><td>${s.absent}</td><td>${s.qualified}</td><td>${s.notQualified}</td>
      <td style="color:${prColor(s.pr)};font-weight:700">${fmtPct(s.pr)}</td><td>${s.avgZ===null?'—':s.avgZ.toFixed(3)}</td></tr>`).join('')}
    <tr class="tot"><td>Total</td><td>${o.total}</td><td>${o.appeared}</td><td>${o.absent}</td><td>${o.qualified}</td><td>${o.notQualified}</td>
      <td>${fmtPct(o.pr)}</td><td>${o.avgZ===null?'—':o.avgZ.toFixed(3)}</td></tr>
  </tbody></table>`;
}
function subjectSummaryTablePdf(list){
  return `<table><thead><tr><th>#</th><th>Subject</th><th>Registered</th><th>Appeared</th><th>Absent</th><th>Passed</th><th>F</th><th>Pass Rate</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(subjectName(s.code))}</td><td>${s.registered}</td><td>${s.present}</td><td>${s.absent}</td>
      <td style="font-weight:700">${s.pass}</td><td>${s.grades.F}</td><td style="color:${prColor(s.pr)};font-weight:700">${fmtPct(s.pr)}</td></tr>`).join('')}
  </tbody></table>`;
}
// One subject = one A4 page
function subjectPageHtml(st, idx){
  const rows = GRADES.map((g,gi)=>`<tr class="gr" style="background:${GRADE_COLORS[gi]}22"><td style="border-left:6px solid ${GRADE_COLORS[gi]}">${pdfGrade(g)}</td><td style="font-weight:700;color:${GRADE_COLORS[gi]}">${st.grades[g]}</td><td>${fmtPct(pct(st.grades[g],st.present))}</td></tr>`).join('');
  const media = Object.keys(st.media).filter(k=>st.media[k]>0).map(k=>MEDIUM_NAMES[k]+' '+st.media[k]).join(', ') || '—';
  return `<div class="subj-page">
    <div class="subj-page-head" style="background:${headGrad(idx||0)}">
      <div><h2>${esc(subjectName(st.code))}</h2><div class="school">🏫 ${esc(schoolLabel())}</div><div class="sub">Subject-wise Grade Analysis${attemptNote()}</div></div>
    </div>
    <div class="stat-row">
      ${sbox('blue',st.registered,'Registered')}${sbox('purple',st.present,'Appeared')}${sbox('fail',st.absent,'Absent')}
      ${sbox('pass',st.pass,'Passed')}${sbox('gold',fmtPct(st.pr),'Pass Rate')}
    </div>
    ${pdfChartBlock('🎯 Grade Distribution (A, B, C, S, F)', cfgImage(cfgGrades(st), 720, 500))}
    <table class="big"><thead><tr><th>Grade</th><th>Students</th><th>% of Appeared</th></tr></thead><tbody>
      ${rows}
      <tr><td>${pdfGrade('+')}</td><td>${st.absent}</td><td>—</td></tr>
      <tr class="tot"><td>Appeared</td><td>${st.present}</td><td>Pass ${fmtPct(st.pr)}</td></tr>
    </tbody></table>
    <div style="font-size:11px;color:#64748b;margin-top:10px">Medium: ${esc(media)}</div>
  </div>`;
}
function dashboardReportBody(withTop){
  const data = getData();
  const o = summarize(data);
  const ss = streamSummaries();
  const subj = dashSubjects();
  let html = `${pdfChartBlock('⚥ Gender-wise — Appeared & Qualified', cfgImage(genderCfg(data), 720, 330))}
    ${pdfChartBlock('✅ Number of Subjects Passed', cfgImage(passCountCfg(o), 720, 330))}
    <div class="page-break"></div>
    ${pdfH2('🧭 Subject Stream — Appeared & Qualified')}
    ${pdfChartBlock('', cfgImage(cfgStreams(ss), 720, 520))}
    ${streamTablePdfFull(ss, o).replace('<table>','<table class="big">')}
    <div class="page-break"></div>
    ${pdfH2('📖 Subjects — Appeared & Passed')}
    ${pdfChartBlock('', cfgImage(cfgSubjects(subj), 720, Math.min(1000, subj.length*34+90)))}
    <div class="page-break"></div>
    ${subjectSummaryTablePdf(subj).replace('<table>','<table class="mid">')}`;
  if(withTop){
    const top = data.filter(s=>!s.isAbsent && s.zscore!==null).sort((a,b)=>b.zscore-a.zscore).slice(0,10);
    html += `<div class="page-break"></div>${pdfH2('🎓 Top 10 Students (Z-Score)')}${topTablePdf(top)}`;
  }
  html += subj.map((st,i)=>subjectPageHtml(st,i)).join('');
  return {o, html};
}
function dlDashboardPDF(){
  const {o, html} = dashboardReportBody(false);
  printReport('උසස් පෙළ (A/L) ප්‍රතිඵල විශ්ලේෂණය', pdfSubtitle('Dashboard'), dashboardStatBoxes(o), html);
}
function dlFullReportPDF(){
  const {o, html} = dashboardReportBody(true);
  printReport('උසස් පෙළ (A/L) ප්‍රතිඵල - පාසල් වාර්තාව', pdfSubtitle('Full School Report'), dashboardStatBoxes(o), html);
}
function subjStreamTablePdf(rows){
  return `<table class="big"><thead><tr><th>Stream</th><th>Registered</th><th>Appeared</th><th>A</th><th>B</th><th>C</th><th>S</th><th>F</th><th>Passed</th><th>Pass Rate</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td>${esc(r.stream)}</td><td>${r.st.registered}</td><td>${r.st.present}</td>${GRADES.map(g=>`<td>${r.st.grades[g]}</td>`).join('')}
      <td style="font-weight:700">${r.st.pass}</td><td style="color:${prColor(r.st.pr)};font-weight:700">${fmtPct(r.st.pr)}</td></tr>`).join('')}
  </tbody></table>`;
}
function dlSubjectPDF(){
  const code = document.getElementById('subj-select').value;
  if(!code) return;
  renderSubjectAnalysis();
  const st = subjectStats(code);
  const bys = subjectByStream(code);
  const gRows = GRADES.map((g,gi)=>`<tr class="gr" style="background:${GRADE_COLORS[gi]}22"><td style="border-left:6px solid ${GRADE_COLORS[gi]}">${pdfGrade(g)}</td><td style="font-weight:700;color:${GRADE_COLORS[gi]}">${st.grades[g]}</td><td>${fmtPct(pct(st.grades[g],st.present))}</td></tr>`).join('');
  const stat = sbox('blue',st.registered,'Registered') + sbox('purple',st.present,'Appeared') + sbox('fail',st.absent,'Absent')
    + sbox('pass',st.pass,'Passed') + sbox('gold',fmtPct(st.pr),'Pass Rate');
  let body = `${pdfChartBlock('🎯 Grade Distribution (A, B, C, S, F)', cfgImage(cfgGrades(st), 720, 330))}
    <table class="big"><thead><tr><th>Grade</th><th>Students</th><th>% of Appeared</th></tr></thead><tbody>${gRows}
      <tr><td>${pdfGrade('+')}</td><td>${st.absent}</td><td>—</td></tr></tbody></table>
    <div class="page-break"></div>
    ${pdfH2('🧭 Results by Stream')}
    ${pdfChartBlock('', cfgImage(cfgSubjStream(bys), 720, 340))}
    ${subjStreamTablePdf(bys)}`;
  if(isOn('subj-show-stu')){
    const sRows = st.rows.slice().sort((a,b)=>(GRADE_ORDER[a.sub.grade]-GRADE_ORDER[b.sub.grade]) || a.rec.name.localeCompare(b.rec.name))
      .map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.rec.name)}</td><td>${esc(x.rec.indexNo)}</td><td>${esc(x.rec.stream)}</td><td>${pdfGrade(x.sub.grade)}</td></tr>`).join('');
    body += `<div class="page-break"></div>${pdfH2('👤 Students')}
    <table><thead><tr><th>#</th><th>Name</th><th>Index No</th><th>Stream</th><th>Grade</th></tr></thead><tbody>${sRows}</tbody></table>`;
  }
  printReport('Subject Analysis — ' + esc(subjectName(code)), pdfSubtitle(), stat, body);
}
function dlSubjectComparePDF(){
  renderSubjectCompare();
  const {list, crit, key} = getSubjectCompare();
  const passCfg = {type:'bar', data:{labels: list.map(s=>s.code+' - '+subjShort(s.code)),
    datasets:[{label:SC_LABELS[crit], data:list.map(s=>crit==='present'?s.present:+s[key].toFixed(1)), backgroundColor:list.map((_,i)=>rainbow(i)),
      valueLabels:list.map(s=>crit==='present'?String(s.present):fmtPct(s[key]))}]},
    options:{indexAxis:'y', plugins:{legend:{display:false}}, scales:{x: crit==='present'?{beginAtZero:true}:{max:100,beginAtZero:true}, y:{ticks:{autoSkip:false}}}}};
  const h = Math.min(1000, list.length*32+80);
  const stat = sbox('blue',list.length,'Subjects') + (list[0]?sbox('gold',esc(subjShort(list[0].code)),'#1 Subject'):'');
  let body = pdfChartBlock('🥇 ' + SC_LABELS[crit], cfgImage(passCfg, 720, h))
    + '<div class="page-break"></div>' + pdfChartBlock('🎨 A, B, C, S, F by Subject', cfgImage(cfgGradeStack(list), 720, h));
  if(isOn('sc-show-tbl')) body += '<div class="page-break"></div>' + subjectTablePdf(list).replace('<table>','<table class="big">');
  printReport('Subject Comparison', pdfSubtitle('Ranked by '+SC_LABELS[crit]), stat, body);
}
function studentTablePdf(list){
  return `<table><thead><tr><th>#</th><th>Name</th><th>Index No</th><th>Stream</th><th>Sub 1</th><th>Sub 2</th><th>Sub 3</th><th>Z-Score</th><th>Dist. Rank</th><th>Status</th></tr></thead><tbody>
    ${list.map((s,i)=>{
      const color = s.isAbsent?'#64748b':(s.isQualified?'#15803d':'#b91c1c');
      return `<tr><td>${i+1}</td><td>${esc(s.name)}</td><td>${esc(s.indexNo)}</td><td>${esc(s.stream)}</td>
        <td>${pdfSubj(s.subjects[0])}</td><td>${pdfSubj(s.subjects[1])}</td><td>${pdfSubj(s.subjects[2])}</td>
        <td>${fmtZ(s.zscore)}</td><td>${fmtRank(s.districtRank)}</td><td style="color:${color};font-weight:700">${statusText(s)}</td></tr>`;
    }).join('')}
  </tbody></table>`;
}
function dlStreamPDF(){
  const stream = document.getElementById('st-stream').value;
  renderStreams();
  if(!stream){
    const ss = streamSummaries();
    printReport('Subject Stream Analysis', pdfSubtitle(), sbox('blue',ss.length,'Streams'),
      pdfChartBlock('🧭 Appeared vs Qualified by Stream', liveChartImage('chart-streams')) + streamTablePdf(ss));
    return;
  }
  const s = streamSummaries().find(x=>x.stream===stream);
  if(!s) return;
  const subj = allSubjectStats(s.list).filter(x=>x.present>0).sort((a,b)=>b.pr-a.pr);
  const stat = sbox('blue',s.total,'Total') + sbox('purple',s.appeared,'Appeared') + sbox('pass',s.qualified,'Qualified')
    + sbox('gold',fmtPct(s.pr),'Pass Rate') + sbox('pink',s.avgZ===null?'—':s.avgZ.toFixed(3),'Avg Z-Score');
  let body = `${pdfChartBlock('✅ Student Status', cfgImage(cfgStatus(s), 720, 300))}
    ${pdfChartBlock('🎯 Grade Distribution (all subjects)', cfgImage(cfgGrades(gradeTotals(subj)), 720, 300))}
    <div class="page-break"></div>
    ${pdfH2('📚 Subjects — Appeared & Passed')}
    ${pdfChartBlock('', cfgImage(cfgSubjects(subj), 720, Math.min(700, subj.length*40+90)))}
    ${subjectTablePdf(subj).replace('<table>','<table class="big">')}`;
  if(isOn('st-show-stu')){
    const top = topZList(s.list, 15);
    body += `<div class="page-break"></div>${pdfH2('🎓 Top Students (Z-Score)')}
      ${top.length ? pdfChartBlock('', cfgImage(cfgTopZ(top), 720, Math.max(220, top.length*28+50))) : ''}
      ${pdfH2('👤 Students')}${studentTablePdf(s.list.slice().sort(studentSort))}`;
  }
  printReport('Stream Analysis — ' + esc(stream), pdfSubtitle(), stat, body);
}
function dlStudentPDF(){
  const list = getFilteredStudents().sort(studentSort);
  const stat = sbox('blue',list.length,'Students') + sbox('pass',list.filter(s=>s.isQualified).length,'Qualified') + sbox('fail',list.filter(s=>s.isAbsent).length,'Absent');
  printReport('Student-wise A/L Report', pdfSubtitle(list.length+' students'), stat, studentTablePdf(list));
}
function topTablePdf(list){
  const medals=['🥇','🥈','🥉'];
  return `<table><thead><tr><th>Rank</th><th>Name</th><th>Index No</th><th>Stream</th><th>Sub 1</th><th>Sub 2</th><th>Sub 3</th><th>Z-Score</th><th>Dist. Rank</th><th>Island Rank</th></tr></thead><tbody>
    ${list.map((s,i)=>`<tr><td>${i<3?medals[i]+' ':''}${i+1}</td><td>${esc(s.name)}</td><td>${esc(s.indexNo)}</td><td>${esc(s.stream)}</td>
      <td>${pdfSubj(s.subjects[0])}</td><td>${pdfSubj(s.subjects[1])}</td><td>${pdfSubj(s.subjects[2])}</td>
      <td style="font-weight:700">${fmtZ(s.zscore)}</td><td>${fmtRank(s.districtRank)}</td><td>${fmtRank(s.islandRank)}</td></tr>`).join('')}
  </tbody></table>`;
}
function dlTopPDF(){
  const stream = document.getElementById('tp-stream').value;
  const list = getTopPerformersList();
  const top10 = list.slice(0,10);
  const chartImg = top10.length ? offscreenChartImage('bar',{
    labels: top10.map(s=>shortLabel(s.name, 28)),
    datasets:[{label:'Z-Score', data:top10.map(s=>+s.zscore.toFixed(4)), backgroundColor:top10.map((_,i)=>i<3?['#d4a017','#94a3b8','#b45309'][i]:'#7c3aed'),
      valueLabels: top10.map(s=>s.zscore.toFixed(4))}]
  },{indexAxis:'y', plugins:{legend:{display:false}}}, 720, 320) : null;
  const stat = sbox('blue',list.length,'Students') + sbox('gold',list[0]?fmtZ(list[0].zscore):'-','Top Z-Score');
  printReport('Top Performers' + (stream?' — '+esc(stream):''), pdfSubtitle('Ranked by Z-Score'), stat,
    pdfChartBlock('🏆 Top 10 by Z-Score', chartImg) + topTablePdf(list));
}
function dlGeCgtPDF(){
  renderGeCgt();
  const g = geCgtStats();
  const stat = sbox('blue',g.gePresent,'G.English Present') + sbox('pass',fmtPct(pct(g.gePass,g.gePresent)),'G.English Pass')
    + sbox('purple',g.marks.length,'CGT Present') + sbox('gold',fmtPct(pct(g.cgtPass,g.marks.length)),'CGT Pass (≥30)');
  const body = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
      ${pdfChartBlock('🔤 General English Grades', liveChartImage('chart-ge'))}
      ${pdfChartBlock('🧠 CGT Marks Bands', liveChartImage('chart-cgt'))}
    </div>
    <table><thead><tr><th>G. English Grade</th><th>Count</th><th>CGT Band</th><th>Count</th></tr></thead><tbody>
    ${CGT_BANDS.map((b,i)=>`<tr><td>${GRADES[i]?pdfGrade(GRADES[i]):pdfGrade('+')}</td><td>${GRADES[i]?g.ge[GRADES[i]]:g.geAbsent}</td><td>${b[2]}</td><td>${g.bands[i]}</td></tr>`).join('')}
    </tbody></table>`;
  printReport('General English & Common General Test', pdfSubtitle(), stat, body);
}

// Result slips — one page per student
function slipHtml(s){
  const subjRows = s.subjects.map((sub,i)=>sub ? `<tr><td>${i+1}</td><td>${esc(subjectName(sub.code))}</td><td>${MEDIUM_NAMES[sub.medium]||'—'}</td><td>${pdfGrade(sub.grade)}</td><td>${sub.comp||'—'}</td></tr>`
    : `<tr><td>${i+1}</td><td colspan="4">—</td></tr>`).join('');
  const color = s.isAbsent?'#64748b':(s.isQualified?'#15803d':'#b91c1c');
  return `<div class="slip">
    ${pdfHeaderHtml('උසස් පෙළ (A/L) ප්‍රතිඵල පත්‍රිකාව', esc(schoolLabel()) + ' | Student Result Sheet')}
    <div class="pdf-body">
      <div class="slip-info">
        <div>නම: <b>${esc(s.name)}</b></div><div>Index No: <b>${esc(s.indexNo)}</b></div>
        <div>Stream: <b>${esc(s.stream)}</b></div><div>Attempt: <b>${s.attempt}</b> &nbsp; | &nbsp; Gender: <b>${s.gender==='M'?'Male':(s.gender==='F'?'Female':'—')}</b></div>
      </div>
      <table><thead><tr><th>#</th><th>Subject</th><th>Medium</th><th>Grade</th><th>Competency</th></tr></thead><tbody>${subjRows}</tbody></table>
      <div class="stat-row" style="margin-top:18px">
        ${sbox('', `<span style="color:${color}">${statusText(s)}</span>`,'Status')}
        ${sbox('teal', s.isAbsent?'—':s.totalPassed+' ('+resultPattern(s)+')','Subjects Passed')}
        ${sbox('pink', fmtZ(s.zscore),'Z-Score')}
        ${sbox('blue', fmtRank(s.districtRank),'District Rank')}
        ${sbox('purple', fmtRank(s.islandRank),'Island Rank')}
      </div>
      <table><thead><tr><th>General English</th><th>Common General Test Marks</th></tr></thead><tbody>
        <tr><td>${s.genEnglish?pdfGrade(s.genEnglish.grade)+(s.genEnglish.comp?' &nbsp;Level '+s.genEnglish.comp:''):'—'}</td>
        <td>${s.cgtStatus==='marks'?s.cgtMarks:(s.cgtStatus==='absent'?'Absent':'—')}</td></tr></tbody></table>
      <div class="sign"><div>පන්ති භාර ගුරුවරයා</div><div>විදුහල්පති</div></div>
    </div>
    ${PDF_FOOTER}
  </div>`;
}
function dlStudentSlipPDF(id){
  const s = ALL.find(x=>x.id===id);
  if(s) openPrintWindow('Result Sheet - ' + s.indexNo, slipHtml(s));
}
function dlAllSlipsPDF(){
  const list = getData().slice().sort((a,b)=>a.stream.localeCompare(b.stream) || a.indexNo.localeCompare(b.indexNo));
  if(!list.length) return;
  if(list.length>150 && !confirm(list.length + ' pages print වේ. ඉදිරියට යන්නද?')) return;
  openPrintWindow('A/L Result Sheets', list.map(slipHtml).join(''));
}
