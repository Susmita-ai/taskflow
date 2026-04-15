/* ═══════════════════════════════════════════
   TASKFLOW.JS  —  Frontend connected to Django
═══════════════════════════════════════════ */

/* ── GLOBALS (injected by Django template) ──
   window.TF_TASKS   = [...] from server
   window.TF_URLS    = { create, update, delete, toggle, list }
   window.TF_CSRF    = "..."
   window.TF_USER    = { name, role, initials }
*/

let tasks      = window.TF_TASKS  || [];
let URLS       = window.TF_URLS   || {};
let CSRF       = window.TF_CSRF   || '';
let editId     = null;
let delId      = null;
let detailId   = null;
let filterMode = 'all';
let isDark     = true;

/* pomodoro */
let pomoSec     = 25 * 60;
let pomoRunning = false;
let pomoInt     = null;
let pomoSession = 1;
let pomoMinsTotal = 0;
const POMO_TOTAL  = 25 * 60;

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  renderAll();
  renderGantt();
  renderMiniBars();

  /* set user info */
  const u = window.TF_USER || {};
  if (u.initials) {
    document.getElementById('sb-av').textContent      = u.initials;
    if (document.getElementById('top-av')) document.getElementById('top-av').textContent = u.initials;
  }
  if (u.name)    document.getElementById('sb-uname').textContent  = u.name;
  if (u.role)    document.getElementById('sb-urole').textContent  = u.role;
  if (u.role)    document.getElementById('top-role-chip').textContent = (u.role.toLowerCase().includes('prof') ? '💼' : '🎓') + ' ' + u.role;

  /* overlay close on backdrop click */
  document.querySelectorAll('.ov').forEach(o =>
    o.addEventListener('click', e => { if (e.target === o) closeAll(); })
  );
});

/* ══════════════════════════════════════════
   THEME
══════════════════════════════════════════ */
function toggleTheme() {
  isDark = !isDark;
  document.documentElement.classList.toggle('light', !isDark);
  const lbl  = document.getElementById('theme-lbl');
  const icon = document.getElementById('theme-icon');
  if (lbl)  lbl.textContent  = isDark ? '🌙 Dark'  : '☀️ Light';
  if (icon) icon.textContent = isDark ? '🌙' : '☀️';
}

/* ══════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════ */
function setNav(el) {
  document.querySelectorAll('.sb-link').forEach(l => l.classList.remove('on'));
  el.classList.add('on');
}

/* ══════════════════════════════════════════
   RENDER
══════════════════════════════════════════ */
function renderAll() {
  renderTasks();
  renderStats();
  renderUpcoming();
}

function renderStats() {
  const done    = tasks.filter(t => t.done).length;
  const active  = tasks.filter(t => t.status === 'active').length;
  const high    = tasks.filter(t => t.priority === 'high' && !t.done).length;
  const pending = tasks.filter(t => t.status === 'pending').length;

  setText('stat-total',  tasks.length);
  setText('stat-done',   done);
  setText('stat-active', active);
  setText('stat-high',   high);

  setText('active-badge', active);
  setText('high-badge',   high);
  setText('dl-done',   done);
  setText('dl-active', active);
  setText('dl-pend',   pending);
  setText('dl-high',   high);

  /* donut arcs */
  const total = tasks.length || 1;
  const arc = (n) => (n / total) * 239;
  setAttr('donut-done',   'stroke-dasharray', `${arc(done)} ${239 - arc(done)}`);
  setAttr('donut-done',   'stroke-dashoffset', '0');
  setAttr('donut-active', 'stroke-dasharray', `${arc(active)} ${239 - arc(active)}`);
  setAttr('donut-active', 'stroke-dashoffset', '0');
  setText('donut-pct', Math.round((done / total) * 100) + '%');
}

function renderTasks() {
  let data = [...tasks];
  if (filterMode === 'active') data = tasks.filter(t => t.status === 'active');
  else if (filterMode === 'done')   data = tasks.filter(t => t.done);
  else if (filterMode === 'high')   data = tasks.filter(t => t.priority === 'high');

  const pCol = { high: 'var(--rose)', medium: 'var(--amber)', low: 'var(--emerald)' };

  const tbody = document.getElementById('task-tbody');
  if (!tbody) return;

  tbody.innerHTML = data.map(t => `
    <tr>
      <td><input type="checkbox" class="tchk" ${t.done ? 'checked' : ''} onchange="toggleDone(${t.id})"></td>
      <td>
        <div class="t-name ${t.done ? 'done' : ''}" onclick="openDetail(${t.id})">${esc(t.title)}</div>
        ${t.tag ? `<div class="t-sub">#${esc(t.tag)}</div>` : ''}
      </td>
      <td><span class="mono" style="font-size:11px;color:var(--text2)">${fmtDate(t.deadline)}</span></td>
      <td><span class="chip ${t.priority}">${cap(t.priority)}</span></td>
      <td><span class="chip ${t.status === 'done' ? 'done' : t.status === 'active' ? 'active' : 'pending'}">${cap(t.status)}</span></td>
      <td style="min-width:80px">
        <div class="pbar-wrap"><div class="pbar" style="width:${t.prog || 0}%;background:${pCol[t.priority]}"></div></div>
        <div style="font-size:9px;color:var(--text3);margin-top:3px">${t.prog || 0}%</div>
      </td>
      <td>
        <button class="ia vw" title="View"   onclick="openDetail(${t.id})"><i class="bi bi-eye"></i></button>
        <button class="ia ed" title="Edit"   onclick="openEdit(${t.id})"><i class="bi bi-pencil"></i></button>
        <button class="ia dl" title="Delete" onclick="openDel(${t.id})"><i class="bi bi-trash3"></i></button>
      </td>
    </tr>
  `).join('');
}

function renderUpcoming() {
  const dotC = { high: 'var(--rose)', medium: 'var(--amber)', low: 'var(--emerald)' };
  const sorted = [...tasks]
    .filter(t => !t.done)
    .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
    .slice(0, 5);

  const el = document.getElementById('upcoming-list');
  if (!el) return;
  el.innerHTML = sorted.map(t => `
    <div class="upc-item">
      <div class="upc-dot" style="background:${dotC[t.priority]}"></div>
      <div class="upc-info">
        <div class="upc-title">${esc(t.title)}</div>
        <div class="upc-date">${fmtDate(t.deadline)}</div>
      </div>
      <span class="chip ${t.priority}">${cap(t.priority)}</span>
    </div>
  `).join('');
}

function renderGantt() {
  const ganttData = [
    { label: 'Capstone: Tech Review',   s: 5,  w: 42, c: 'linear-gradient(90deg,#38bdf8,#818cf8)' },
    { label: 'Client Proposal',         s: 18, w: 34, c: 'linear-gradient(90deg,#f97316,#fbbf24)' },
    { label: 'Microeconomics Study',    s: 10, w: 48, c: 'linear-gradient(90deg,#34d399,#14b8a6)' },
    { label: 'Firebase Hosting',        s: 30, w: 22, c: 'linear-gradient(90deg,#f87171,#fb923c)' },
    { label: 'Housing Planning',        s: 0,  w: 68, c: 'linear-gradient(90deg,#a78bfa,#f472b6)' },
  ];
  const el = document.getElementById('gantt-rows');
  if (!el) return;
  el.innerHTML = ganttData.map(g => `
    <div class="gantt-row">
      <div class="gantt-lbl">${g.label}</div>
      <div class="gantt-track">
        <div class="gantt-fill" style="left:${g.s}%;width:${g.w}%;background:${g.c}">
          ${g.w > 18 ? g.label.split(':')[0] : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function renderMiniBars() {
  const el = document.getElementById('mini-bars');
  if (!el) return;
  const heights = [38, 55, 48, 72, 85, 60, 95];
  const colors  = ['rgba(56,189,248,.35)','rgba(56,189,248,.4)','rgba(56,189,248,.45)','rgba(56,189,248,.6)','rgba(56,189,248,.7)','rgba(56,189,248,.55)','#38bdf8'];
  el.innerHTML = heights.map((h, i) =>
    `<div class="mb" style="height:${h}%;background:${colors[i]};flex:1;border-radius:3px 3px 0 0;min-width:8px"></div>`
  ).join('');
}

/* ══════════════════════════════════════════
   FILTER
══════════════════════════════════════════ */
function filt(f, btn) {
  filterMode = f;
  document.querySelectorAll('.fpill').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  renderTasks();
}

/* ══════════════════════════════════════════
   TOGGLE DONE  (API)
══════════════════════════════════════════ */
async function toggleDone(id) {
  try {
    const res  = await api(URLS.toggle.replace('0', id));
    const data = await res.json();
    if (data.ok) {
      const t = tasks.find(t => t.id === id);
      if (t) { t.done = data.task.done; t.status = data.task.status; t.prog = data.task.prog; }
      renderAll();
    }
  } catch (e) { console.error(e); }
}

/* ══════════════════════════════════════════
   QUICK ADD
══════════════════════════════════════════ */
async function quickAdd() {
  const title = (document.getElementById('qa-title')?.value || '').trim();
  if (!title) return;
  const payload = {
    title,
    priority: document.getElementById('qa-priority')?.value || 'medium',
    deadline: document.getElementById('qa-deadline')?.value || '',
    status: 'active', desc: '', tag: '', resource: '', progress: 0,
  };
  await createTask(payload);
  if (document.getElementById('qa-title')) document.getElementById('qa-title').value = '';
  if (document.getElementById('qa-deadline')) document.getElementById('qa-deadline').value = '';
}

/* ══════════════════════════════════════════
   CREATE MODAL
══════════════════════════════════════════ */
function openCreate() {
  editId = null;
  setText('m-mode', 'Create Task');
  clearForm();
  openOv('ov-create');
}

function openEdit(id) {
  editId = id;
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  setText('m-mode', 'Edit Task');
  setVal('m-title',    t.title);
  setVal('m-desc',     t.desc);
  setVal('m-deadline', t.deadline);
  setVal('m-priority', t.priority);
  setVal('m-tag',      t.tag);
  setVal('m-status',   t.status);
  setVal('m-resource', t.resource);
  openOv('ov-create');
}

async function saveTask() {
  const title = (getVal('m-title') || '').trim();
  if (!title) {
    document.getElementById('m-title').style.borderColor = 'var(--rose)';
    return;
  }
  document.getElementById('m-title').style.borderColor = '';

  const payload = {
    title,
    desc:     getVal('m-desc'),
    deadline: getVal('m-deadline'),
    priority: getVal('m-priority'),
    tag:      getVal('m-tag'),
    status:   getVal('m-status'),
    resource: getVal('m-resource'),
    progress: 0,
  };

  if (editId) {
    await updateTask(editId, payload);
  } else {
    await createTask(payload);
  }
  closeAll();
}

function clearForm() {
  ['m-title','m-desc','m-tag','m-resource'].forEach(id => setVal(id, ''));
  setVal('m-deadline', '');
  setVal('m-priority', 'medium');
  setVal('m-status',   'active');
  const t = document.getElementById('m-title');
  if (t) t.style.borderColor = '';
}

/* ══════════════════════════════════════════
   DELETE MODAL
══════════════════════════════════════════ */
function openDel(id) {
  delId = id;
  const t = tasks.find(t => t.id === id);
  if (t) setText('del-name', `'${t.title}'`);
  openOv('ov-delete');
}

async function confirmDel() {
  try {
    const res  = await api(URLS.delete.replace('0', delId));
    const data = await res.json();
    if (data.ok) {
      tasks = tasks.filter(t => t.id !== delId);
      renderAll();
    }
  } catch (e) { console.error(e); }
  closeAll();
}

/* ══════════════════════════════════════════
   DETAIL MODAL
══════════════════════════════════════════ */
function openDetail(id) {
  detailId = id;
  const t = tasks.find(t => t.id === id);
  if (!t) return;

  setText('d-title', t.title);
  setText('d-desc',  t.desc || 'No description provided.');
  setText('d-deadline', fmtDate(t.deadline));
  setText('d-priority', cap(t.priority));
  setText('d-tag',      t.tag || '—');
  setText('d-status',   cap(t.status));
  setText('d-pct',      (t.prog || 0) + '%');

  const pbar = document.getElementById('d-pbar');
  if (pbar) pbar.style.width = (t.prog || 0) + '%';

  const sPill = document.getElementById('d-status-chip');
  if (sPill) { sPill.className = `chip ${t.status === 'done' ? 'done' : t.status === 'active' ? 'active' : 'pending'}`; sPill.textContent = cap(t.status); }

  const pPill = document.getElementById('d-priority-chip');
  if (pPill) { pPill.className = `chip ${t.priority}`; pPill.textContent = cap(t.priority); }

  const editBtn = document.getElementById('d-edit-btn');
  if (editBtn) editBtn.onclick = () => { closeAll(); openEdit(id); };

  openOv('ov-detail');
}

/* ══════════════════════════════════════════
   API HELPERS
══════════════════════════════════════════ */
function api(url, body = null) {
  return fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': CSRF },
    body:    body ? JSON.stringify(body) : '{}',
  });
}

async function createTask(payload) {
  try {
    const res  = await api(URLS.create, payload);
    const data = await res.json();
    if (data.ok) { tasks.unshift(data.task); renderAll(); }
    else showToast(data.error || 'Error creating task', 'error');
  } catch (e) { console.error(e); }
}

async function updateTask(id, payload) {
  try {
    const res  = await api(URLS.update.replace('0', id), payload);
    const data = await res.json();
    if (data.ok) {
      const idx = tasks.findIndex(t => t.id === id);
      if (idx !== -1) tasks[idx] = data.task;
      renderAll();
    } else showToast(data.error || 'Error updating task', 'error');
  } catch (e) { console.error(e); }
}

/* ══════════════════════════════════════════
   OVERLAY HELPERS
══════════════════════════════════════════ */
function openOv(id)  { document.getElementById(id)?.classList.add('open'); }
function closeAll()  { document.querySelectorAll('.ov').forEach(o => o.classList.remove('open')); }

/* ══════════════════════════════════════════
   POMODORO
══════════════════════════════════════════ */
function togglePomo() {
  if (pomoRunning) {
    clearInterval(pomoInt);
    pomoRunning = false;
    setText('pomo-btn', '▶ Focus');
    setGlow('pomo-alive', false);
  } else {
    pomoRunning = true;
    setText('pomo-btn', '⏸ Pause');
    setGlow('pomo-alive', true);
    pomoInt = setInterval(() => {
      pomoSec--;
      if (pomoSec < 0) {
        pomoSec = POMO_TOTAL;
        pomoMinsTotal += 25;
        pomoSession = Math.min(pomoSession + 1, 4);
        setText('pomo-snum', pomoSession);
        const h = Math.floor(pomoMinsTotal / 60), m = pomoMinsTotal % 60;
        setText('stat-pomo', (h ? h + 'h ' : '') + m + 'm');
        setText('stat-sessions', pomoSession);
        for (let i = 1; i <= 4; i++) {
          const d = document.getElementById('pd' + i);
          if (d) d.className = 'pd' + (i < pomoSession ? ' done' : i === pomoSession ? ' pulse' : '');
        }
        clearInterval(pomoInt); pomoRunning = false;
        setText('pomo-btn', '▶ Focus');
        setGlow('pomo-alive', false);
      }
      const m = String(Math.floor(pomoSec / 60)).padStart(2, '0');
      const s = String(pomoSec % 60).padStart(2, '0');
      setText('pomo-disp', `${m}:${s}`);
      const pct = 1 - (pomoSec / POMO_TOTAL);
      const ring = document.getElementById('pomo-ring');
      if (ring) ring.setAttribute('stroke-dashoffset', 326.7 * (1 - pct));
    }, 1000);
  }
}

function resetPomo() {
  clearInterval(pomoInt); pomoRunning = false; pomoSec = POMO_TOTAL;
  setText('pomo-disp', '25:00');
  setText('pomo-btn', '▶ Focus');
  const ring = document.getElementById('pomo-ring');
  if (ring) ring.setAttribute('stroke-dashoffset', '0');
  setGlow('pomo-alive', false);
}

function setGlow(id, on) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.background   = on ? 'var(--emerald)' : 'rgba(255,255,255,0.12)';
  el.style.boxShadow    = on ? '0 0 8px var(--emerald)' : 'none';
}

/* ══════════════════════════════════════════
   TOAST
══════════════════════════════════════════ */
function showToast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = type === 'error' ? 'alert-error' : 'alert-success';
  el.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;min-width:260px;animation:fadeSlide .3s ease';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* ══════════════════════════════════════════
   UTILS
══════════════════════════════════════════ */
function fmtDate(s) {
  if (!s) return '—';
  return new Date(s + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
function cap(s)       { return s ? s[0].toUpperCase() + s.slice(1) : ''; }
function esc(s)       { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function setText(id, v) { const e = document.getElementById(id); if (e) e.textContent = v; }
function setAttr(id, a, v) { const e = document.getElementById(id); if (e) e.setAttribute(a, v); }
function getVal(id)   { return document.getElementById(id)?.value || ''; }
function setVal(id, v){ const e = document.getElementById(id); if (e) e.value = v || ''; }
