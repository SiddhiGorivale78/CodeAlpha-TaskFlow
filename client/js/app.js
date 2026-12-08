(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ST = [['todo', 'To Do'], ['inprogress', 'In Progress'], ['review', 'Review'], ['done', 'Done']];
const STL = Object.fromEntries(ST), PRI = { low: 'Low', medium: 'Medium', high: 'High' };
const I = {
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  check: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  set: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const logo = `<span class="logo"><i><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></i>TaskFlow</span>`;
const S = { user: null, socket: null, unread: 0, B: null, openTask: null, cal: new Date(), tab: 'board', f: { q: '', pri: '', as: '', due: '' } };
const root = $('#root');

async function api(path, o = {}) {
  const r = await fetch('/api' + path, { method: o.method || 'GET', credentials: 'same-origin',
    headers: o.body ? { 'Content-Type': 'application/json' } : {}, body: o.body ? JSON.stringify(o.body) : undefined });
  let d = {}; try { d = await r.json(); } catch (e) {}
  if (!r.ok) { const e = new Error(d.error || 'Something went wrong. Please try again.'); e.status = r.status; throw e; }
  return d;
}
const fmt = d => d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
const ymd = d => d ? new Date(d).toISOString().slice(0, 10) : '';
const od = t => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date();
const ago = d => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const av = (n, sz = '') => `<span class="av ${sz}" style="--h:${[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 360}" title="${esc(n)}">${esc(n.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
const byOrder = (a, b) => a.order - b.order;
function toast(m, t = 'ok') { const e = document.createElement('div'); e.className = 'toast ' + t; e.textContent = m; $('#toasts').append(e); setTimeout(() => e.classList.add('out'), 3800); setTimeout(() => e.remove(), 4300); }
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('tf_theme', t); } catch (e) {} const b = $('#themeBtn'); if (b) b.innerHTML = ico(t === 'dark' ? 'sun' : 'moon'); }
function openModal(html, narrow) { const m = $('#modal'); m.innerHTML = `<div class="mbox ${narrow ? 'narrow' : ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const f = $('input,textarea', m); f && f.focus(); }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; S.openTask = null; }
const mh = t => `<div class="mh"><h2>${t}</h2><button class="x" data-act="closeModal" aria-label="Close">${ico('x')}</button></div>`;
function countUp(r) { $$('[data-count]', r).forEach(el => { const n = +el.dataset.count; if (!n || matchMedia('(prefers-reduced-motion:reduce)').matches) { el.textContent = n; return; } const t0 = performance.now(); (function f(t) { const p = Math.min(1, (t - t0) / 800); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0); }); }
function observe() { const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }), { threshold: .12 }); $$('.reveal').forEach(el => o.observe(el)); }

/* ---------- Shell ---------- */
const NAV = [['dashboard', 'Dashboard', 'grid'], ['projects', 'My Projects', 'folder'], ['tasks', 'My Tasks', 'check'], ['calendar', 'Calendar', 'cal'], ['team', 'Team', 'users'], ['notifications', 'Notifications', 'bell'], ['settings', 'Settings', 'set']];
function shell() {
  if ($('#app')) return;
  root.innerHTML = `<div class="app" id="app"><aside class="side">${logo}
  <nav class="nav">${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${ico(i)}${l}${k === 'notifications' ? '<span class="bd" id="navBd" hidden></span>' : ''}</a>`).join('')}</nav>
  <div class="me">${av(S.user.name)}<div><b>${esc(S.user.name)}</b><small>${esc(S.user.email)}</small></div><button data-act="logout" aria-label="Log out" title="Log out">${ico('out')}</button></div></aside>
  <div class="main"><header class="top"><button class="ib menu" data-act="navToggle" aria-label="Menu">${ico('menu')}</button>
  <form data-form="search" role="search">${ico('search')}<input id="q" type="search" placeholder="Search projects and tasks" aria-label="Search"></form><span class="sp"></span>
  <span class="live" id="live" title="Real-time connection"><i></i><span>Offline</span></span>
  <button class="ib" id="themeBtn" data-act="theme" aria-label="Toggle theme"></button>
  <a class="ib" href="#/notifications" aria-label="Notifications">${ico('bell')}<span class="dot" id="dot" hidden></span></a></header>
  <main id="view" class="view"></main></div></div><div class="scrim" data-act="navToggle"></div>`;
  setTheme(document.documentElement.dataset.theme); badge(); refreshUnread();
}
function badge() { const d = $('#dot'), b = $('#navBd'); if (!d) return; [d, b].forEach(e => { e.hidden = !S.unread; e.textContent = S.unread > 9 ? '9+' : S.unread; }); }
async function refreshUnread() { try { S.unread = (await api('/notifications')).unread; badge(); } catch (e) {} }

/* ---------- Router ---------- */
const routes = [[/^#\/?$/, landing, 'pub'], [/^#\/login$/, loginV, 'pub'], [/^#\/register$/, regV, 'pub'], [/^#\/dashboard$/, dash, 'dashboard'], [/^#\/projects$/, projectsV, 'projects'],
  [/^#\/project\/(\w+)$/, board, 'projects'], [/^#\/tasks$/, myTasks, 'tasks'], [/^#\/calendar$/, calV, 'calendar'], [/^#\/team$/, teamV, 'team'],
  [/^#\/notifications$/, notifV, 'notifications'], [/^#\/settings$/, settingsV, 'settings'], [/^#\/search\/(.+)$/, searchV, '']];
async function route() {
  closeModal(); const h = location.hash || '#/'; let hit = null;
  for (const r of routes) { const m = h.match(r[0]); if (m) { hit = [r, m]; break; } }
  if (!hit) { location.hash = S.user ? '#/dashboard' : '#/'; return; }
  const [[, fn, nav], m] = hit; S.B = null;
  if (nav === 'pub') { if (S.user) { location.hash = '#/dashboard'; return; } fn(root); observe(); window.scrollTo(0, 0); return; }
  if (!S.user) { location.hash = '#/login'; return; }
  shell(); $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nav)); $('#app').classList.remove('nav-open');
  const v = $('#view'); v.innerHTML = '<div class="loader"></div>';
  try { await fn(v, ...m.slice(1).map(decodeURIComponent)); }
  catch (e) { if (e.status === 401) { S.user = null; location.hash = '#/login'; return; } v.innerHTML = `<div class="card empty"><h3>${esc(e.message)}</h3><a class="btn" href="#/dashboard">Back to dashboard</a></div>`; }
}

/* ---------- Public pages ---------- */
function landing(r) {
  const F = [['Boards that move', 'Drag tasks across To Do, In Progress, Review and Done. Every move is saved.', 'grid'], ['Assign with clarity', 'Give every task an owner, a priority and a due date.', 'check'], ['Talk inside the task', 'Keep decisions with the work. Comment, mention teammates and stay in context.', 'users'],
    ['Live by default', 'Teammates see changes and notifications the moment they happen.', 'bell'], ['Know project health', 'A plain-language health check explains what needs attention and why.', 'cal'], ['Start from templates', 'Launch a website, event or campaign with a ready task list.', 'folder']];
  r.innerHTML = `<header class="nb">${logo}<nav><a href="#/login" style="color:#fff">Log in</a><a class="btn" href="#/register" style="background:var(--lav);color:var(--deep)">Get started</a></nav></header>
  <section class="hero"><div><h1>Plan together. Ship together.</h1><p>TaskFlow gives your team one calm place to create projects, assign tasks, talk inside each task and watch progress update live.</p>
  <div class="acts"><a class="btn lg" href="#/register">Create a free account</a><a class="btn lg ghost" href="#/login">Log in</a></div></div>
  <div class="mock" aria-hidden="true"><div class="mc"><small>To Do</small><div class="mk">Design homepage<i><b style="width:20%"></b></i></div><div class="mk">Write copy<i><b style="width:0"></b></i></div></div>
  <div class="mc"><small>In Progress</small><div class="mk mv">Build login flow<i><b style="width:60%"></b></i></div><div class="mk">API endpoints<i><b style="width:45%"></b></i></div></div>
  <div class="mc"><small>Done</small><div class="mk">Project setup<i><b style="width:100%"></b></i></div></div></div></section>
  <section class="lsec"><h2 class="reveal">Everything a team needs to stay in step</h2><p class="reveal">Built around the way small teams really work: clear owners, visible progress and conversations that stay attached to the task.</p>
  <div class="fg">${F.map(([t, d, i], k) => `<div class="card reveal" style="transition-delay:${k * 60}ms"><div class="si">${ico(i)}</div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></section>
  <section class="cta reveal"><h2>Your next project starts here</h2><p style="margin-bottom:22px">Create an account, invite your team and add your first task in under a minute.</p><a class="btn lg" href="#/register">Create your workspace</a></section>
  <footer class="ft">TaskFlow · Built for the CodeAlpha Full Stack Development internship</footer>`;
}
const authShell = (title, sub, body, alt) => `<div class="auth"><div class="l">${logo}<div><h2>Work moves faster when everyone can see it.</h2><p>Boards, assignments, comments and live updates in one workspace.</p></div><small style="color:#a8998c;position:relative">© TaskFlow</small></div>
<div class="r"><form data-form="${title === 'Log in' ? 'login' : 'register'}" novalidate><h1>${title}</h1><p class="muted" style="margin-bottom:22px">${sub}</p>${body}<div class="err" id="err" role="alert"></div><button class="btn" style="width:100%" id="sub">${title === 'Log in' ? 'Log in' : 'Create account'}</button><p class="muted" style="margin-top:18px;text-align:center;font-size:.9rem">${alt}</p></form></div></div>`;
const pwField = (ac) => `<div class="fld"><label for="password">Password</label><div class="pw"><input id="password" name="password" type="password" autocomplete="${ac}" required minlength="8"><button type="button" data-act="togglePw">Show</button></div></div>`;
function loginV(r) { r.innerHTML = authShell('Log in', 'Welcome back. Pick up where you left off.', `<div class="fld"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>${pwField('current-password')}`, 'New to TaskFlow? <a href="#/register" style="color:var(--primary);font-weight:700">Create an account</a>'); }
function regV(r) { r.innerHTML = authShell('Create your account', 'Free to use. Takes less than a minute.', `<div class="fld"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" required maxlength="60"></div><div class="fld"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>${pwField('new-password')}`, 'Already have an account? <a href="#/login" style="color:var(--primary);font-weight:700">Log in</a>'); }

/* ---------- Dashboard ---------- */
async function dash(v) {
  const d = await api('/dashboard'), tot = Object.values(d.byStatus).reduce((a, b) => a + b, 0);
  v.innerHTML = `<div class="ph"><div><h1>Hello, ${esc(S.user.name.split(' ')[0])}</h1><p class="muted">Here is where your work stands today.</p></div><button class="btn" data-act="newProject">${ico('plus')} New project</button></div>
  <div class="stats">${[['Active projects', d.stats.projects, 'folder'], ['My open tasks', d.stats.open, 'check'], ['Completed by me', d.stats.done, 'grid'], ['Overdue', d.stats.overdue, 'bell']].map(([l, n, i], k) => `<div class="card stat" style="--i:${k}"><div class="si">${ico(i)}</div><div><div class="num" data-count="${n}">0</div><div class="muted">${l}</div></div></div>`).join('')}</div>
  <div class="grid2"><section class="card"><h3>Upcoming deadlines</h3>${d.upcoming.length ? d.upcoming.map(t => `<div class="li" data-act="openTask" data-id="${t._id}"><div><div class="lt">${esc(t.title)}</div><div class="ls">${esc(t.projectName)}</div></div><span class="sp"></span><span class="due ${od(t) ? 'bad' : ''}">${od(t) ? 'Overdue · ' : ''}${fmt(t.dueDate)}</span></div>`).join('') : '<div class="empty"><p>No upcoming deadlines assigned to you.</p></div>'}</section>
  <section class="card"><h3>Tasks by status</h3>${ST.map(([k, l]) => `<div class="sb"><span>${l}</span><div class="bar"><i style="width:${tot ? d.byStatus[k] / tot * 100 : 0}%"></i></div><b>${d.byStatus[k]}</b></div>`).join('')}${tot ? '' : '<p class="muted">Create a task to see progress here.</p>'}</section></div>
  <section class="card"><h3>Recent activity</h3>${d.activity.length ? d.activity.map(a => `<div class="li" style="cursor:default">${av(a.actor, 'sm')}<div><div class="lt" style="font-weight:500"><b>${esc(a.actor)}</b> ${esc(a.details)}</div><div class="ls">${esc(a.project || '')} · ${ago(a.createdAt)}</div></div></div>`).join('') : '<div class="empty"><p>Activity will appear here as your team works.</p></div>'}</section>`;
  countUp(v);
}

/* ---------- Projects ---------- */
const pCard = p => `<a class="card pc ${p.status === 'archived' ? 'arch' : ''}" href="#/project/${p._id}" style="--c:${esc(p.color)}"><h3>${esc(p.name)}</h3><p>${esc(p.description) || 'No description'}</p>
  <div class="bar"><i style="width:${p.total ? p.done / p.total * 100 : 0}%"></i></div><div class="mt"><span>${p.done}/${p.total} tasks done</span><span>${p.memberCount} member${p.memberCount > 1 ? 's' : ''}${p.dueDate ? ' · due ' + fmt(p.dueDate) : ''}</span></div></a>`;
async function projectsV(v) {
  const ps = await api('/projects'), act = ps.filter(p => p.status === 'active'), arc = ps.filter(p => p.status === 'archived');
  v.innerHTML = `<div class="ph"><div><h1>My projects</h1><p class="muted">Projects you own or collaborate on.</p></div><button class="btn" data-act="newProject">${ico('plus')} New project</button></div>
  ${act.length ? `<div class="pgrid">${act.map(pCard).join('')}</div>` : '<div class="card empty"><h3>No projects yet</h3><p>Create your first project, or start from a template.</p><button class="btn" data-act="newProject">Create a project</button></div>'}
  ${arc.length ? `<h2 class="sec">Archived</h2><div class="pgrid">${arc.map(pCard).join('')}</div>` : ''}`;
}
async function newProject() {
  const t = await api('/templates');
  openModal(`${mh('New project')}<form data-form="newProject"><div class="fld"><label for="pn">Project name</label><input id="pn" name="name" required maxlength="80"></div>
  <div class="fld"><label for="pd">Description</label><textarea id="pd" name="description" maxlength="500"></textarea></div>
  <div class="row"><div class="fld"><label for="pdue">Due date</label><input id="pdue" name="dueDate" type="date"></div><div class="fld"><label for="ptp">Start from</label><select id="ptp" name="template"><option value="">Blank project</option>${t.map(x => `<option value="${x.id}">${esc(x.name)} (${x.tasks} tasks)</option>`).join('')}</select></div></div>
  <div class="err" id="err"></div><button class="btn">Create project</button></form>`, true);
}

/* ---------- Board ---------- */
async function loadBoard(id) { const d = await api('/projects/' + id); S.B = { id, ...d }; }
async function board(v, id) { S.tab = 'board'; S.f = { q: '', pri: '', as: '', due: '' }; await loadBoard(id); renderBoard(); }
function renderBoard() {
  const v = $('#view'); if (!v || !S.B) return; const { project: p, members: mem, insights: h } = S.B;
  v.innerHTML = `<div class="ph"><div><h1>${esc(p.name)}</h1><p class="muted">${esc(p.description) || 'No description'}${p.status === 'archived' ? ' · <b>Archived</b>' : ''}</p></div>
  <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="avs">${mem.slice(0, 5).map(m => av(m.name)).join('')}</div><button class="btn ghost sm" data-act="members">${ico('users')} Members (${mem.length})</button>
  ${p.isOwner ? `<button class="btn ghost sm" data-act="archive">${p.status === 'archived' ? 'Restore' : 'Archive'}</button>` : ''}${p.status === 'active' ? `<button class="btn sm" data-act="newTask" data-status="todo">${ico('plus')} Add task</button>` : ''}</div></div>
  <div class="tabs">${[['board', 'Board'], ['insights', 'Insights'], ['activity', 'Activity']].map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}</div><div id="tabBody"></div>`;
  tabBody();
}
function tabBody() {
  const b = $('#tabBody'); if (!b) return; const { members: mem, insights: h } = S.B;
  if (S.tab === 'insights') {
    const lv = { ontrack: 'On track', attention: 'Needs attention', risk: 'At risk', empty: 'Not started' }[h.level];
    b.innerHTML = `<section class="card health"><div class="ring" style="--p:${h.progress}"><span>${h.progress}%</span></div><div><span class="lv ${h.level}">${lv}</span><ul style="margin:12px 0 0 18px;color:var(--muted)">${h.factors.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div></section>
    <h2 class="sec">Team workload</h2><section class="card" style="overflow-x:auto"><table><tr><th>Member</th><th>Assigned</th><th>Open</th><th>Done</th><th>Overdue</th><th style="width:30%">Progress</th></tr>${h.workload.map(w => `<tr><td><span style="display:flex;gap:8px;align-items:center">${av(w.name, 'sm')}${esc(w.name)}</span></td><td>${w.assigned}</td><td>${w.open}</td><td>${w.done}</td><td>${w.overdue ? `<b style="color:var(--bad)">${w.overdue}</b>` : 0}</td><td><div class="bar"><i style="width:${w.assigned ? w.done / w.assigned * 100 : 0}%"></i></div></td></tr>`).join('')}</table></section>`;
    return;
  }
  if (S.tab === 'activity') { b.innerHTML = '<div class="loader"></div>'; api(`/projects/${S.B.id}/activity`).then(a => { if (S.tab !== 'activity' || !$('#tabBody')) return; $('#tabBody').innerHTML = `<section class="card">${a.length ? a.map(x => `<div class="li" style="cursor:default">${av(x.actor, 'sm')}<div><div class="lt" style="font-weight:500"><b>${esc(x.actor)}</b> ${esc(x.details)}</div><div class="ls">${ago(x.createdAt)}</div></div></div>`).join('') : '<div class="empty"><p>No activity yet.</p></div>'}</section>`; }); return; }
  const f = S.f, q = f.q.toLowerCase(), list = S.B.tasks.filter(t => (!q || t.title.toLowerCase().includes(q)) && (!f.pri || t.priority === f.pri) && (!f.as || (f.as === 'none' ? !t.assigneeId : t.assigneeId === f.as)) && (!f.due || (f.due === 'overdue' ? od(t) : t.status !== 'done' && t.dueDate && new Date(t.dueDate) - Date.now() < 7 * 864e5)));
  const card = t => { const a = mem.find(m => m.id === t.assigneeId); return `<article class="tc ${od(t) ? 'od' : ''}" draggable="true" data-act="openTask" data-id="${t._id}"><div class="tt">${esc(t.title)}</div><div class="tm"><span class="pill p-${t.priority}">${PRI[t.priority]}</span>${t.dueDate ? `<span class="due ${od(t) ? 'bad' : ''}">${ico('cal')} ${fmt(t.dueDate)}</span>` : ''}<span class="sp"></span>${a ? av(a.name, 'sm') : ''}</div></article>`; };
  b.innerHTML = `<div class="filters"><input id="fq" placeholder="Filter tasks" value="${esc(f.q)}" aria-label="Filter tasks"><select id="fpri" aria-label="Priority"><option value="">All priorities</option>${Object.entries(PRI).map(([k, l]) => `<option value="${k}" ${f.pri === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <select id="fas" aria-label="Assignee"><option value="">All assignees</option><option value="none" ${f.as === 'none' ? 'selected' : ''}>Unassigned</option>${mem.map(m => `<option value="${m.id}" ${f.as === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
  <select id="fdue" aria-label="Due"><option value="">Any due date</option><option value="overdue" ${f.due === 'overdue' ? 'selected' : ''}>Overdue</option><option value="week" ${f.due === 'week' ? 'selected' : ''}>Due this week</option></select></div>
  <div class="board">${ST.map(([k, l]) => { const c = list.filter(t => t.status === k).sort(byOrder); return `<section class="col" data-s="${k}"><header><b>${l}</b><span class="count">${c.length}</span></header><div class="drop" data-status="${k}">${c.map(card).join('') || '<div class="empty-s">No tasks</div>'}</div>${S.B.project.status === 'active' ? `<button class="addt" data-act="newTask" data-status="${k}">+ Add task</button>` : ''}</section>`; }).join('')}</div>`;
}
async function moveTask(id, status, order) {
  const t = S.B.tasks.find(x => x._id === id); if (!t) return; Object.assign(t, { status, order });
  tabBody();
  try { await api('/tasks/' + id, { method: 'PATCH', body: { status, order } }); } catch (e) { toast(e.message, 'err'); await loadBoard(S.B.id); tabBody(); }
}
let dragId = null;
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.tc'); if (!c) return; dragId = c.dataset.id; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
document.addEventListener('dragend', () => { dragId = null; $$('.drag,.over').forEach(x => x.classList.remove('drag', 'over')); });
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('.drop'); if (!d || !dragId) return; e.preventDefault(); $$('.over').forEach(x => x !== d && x.classList.remove('over')); d.classList.add('over'); });
document.addEventListener('drop', e => {
  const d = e.target.closest && e.target.closest('.drop'); if (!d || !dragId || !S.B) return; e.preventDefault(); d.classList.remove('over');
  const status = d.dataset.status, id = dragId;
  const after = $$('.tc:not(.drag)', d).find(c => e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
  const sib = S.B.tasks.filter(t => t.status === status && t._id !== id).sort(byOrder); let order;
  if (after) { const i = sib.findIndex(t => t._id === after.dataset.id); order = i > 0 ? (sib[i - 1].order + sib[i].order) / 2 : sib[i].order - 1; } else order = sib.length ? sib[sib.length - 1].order + 1 : 1;
  moveTask(id, status, order);
});

/* ---------- Task modal ---------- */
function taskForm(o) {
  const t = o.task || {}, mem = o.members;
  return `${mh(o.isNew ? 'New task' : 'Task details')}<form data-form="saveTask" data-id="${t._id || ''}" data-project="${o.projectId}">
  <div class="fld"><label for="tt">Title</label><input id="tt" name="title" required maxlength="120" value="${esc(t.title)}"></div>
  <div class="fld"><label for="td">Description</label><textarea id="td" name="description" maxlength="2000">${esc(t.description)}</textarea></div>
  <div class="row"><div class="fld"><label for="ta">Assignee</label><select id="ta" name="assigneeId"><option value="">Unassigned</option>${mem.map(m => `<option value="${m.id}" ${String(t.assigneeId) === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>
  <div class="fld"><label for="ts">Status</label><select id="ts" name="status">${ST.map(([k, l]) => `<option value="${k}" ${(t.status || o.status) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="row"><div class="fld"><label for="tp">Priority</label><select id="tp" name="priority">${Object.entries(PRI).map(([k, l]) => `<option value="${k}" ${(t.priority || 'medium') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="fld"><label for="tdue">Due date</label><input id="tdue" name="dueDate" type="date" value="${ymd(t.dueDate)}"></div></div>
  <div class="err" id="err"></div><div style="display:flex;gap:10px"><button class="btn">${o.isNew ? 'Create task' : 'Save changes'}</button>${o.isNew ? '' : '<button type="button" class="btn danger" data-act="delTask">Delete</button>'}</div></form>
  ${o.isNew ? '' : `<h3 style="margin:26px 0 12px">Comments</h3><div id="cms"><div class="loader" style="margin:20px auto"></div></div><form data-form="comment" style="display:flex;gap:8px;margin-top:8px"><input name="body" placeholder="Write a comment. Use @name to notify someone" maxlength="1000" required aria-label="Comment"><button class="btn">Post</button></form>`}`;
}
async function openTask(id) {
  const d = await api('/tasks/' + id); S.openTask = id;
  openModal(taskForm({ task: d.task, members: d.members, projectId: d.projectId })); loadComments();
}
async function loadComments() {
  const box = $('#cms'); if (!box || !S.openTask) return;
  try { const c = await api(`/tasks/${S.openTask}/comments`); box.innerHTML = c.length ? c.map(x => `<div class="cm">${av(x.author, 'sm')}<div><b>${esc(x.author)}</b><small>${ago(x.createdAt)}</small><p>${esc(x.body)}</p></div></div>`).join('') : '<p class="muted" style="margin-bottom:12px">No comments yet. Start the conversation.</p>'; box.scrollTop = box.scrollHeight; } catch (e) { box.textContent = e.message; }
}

/* ---------- My tasks / Calendar / Team / Notifications / Settings / Search ---------- */
const trow = t => `<div class="li" data-act="openTask" data-id="${t._id}"><div><div class="lt">${esc(t.title)}</div><div class="ls">${esc(t.projectName || '')}</div></div><span class="sp"></span><span class="pill p-${t.priority}">${PRI[t.priority]}</span><span class="pill">${STL[t.status]}</span><span class="due ${od(t) ? 'bad' : ''}" style="min-width:90px;justify-content:flex-end">${t.dueDate ? fmt(t.dueDate) : ''}</span></div>`;
async function myTasks(v) {
  const t = await api('/tasks?mine=1'), open = t.filter(x => x.status !== 'done'), grp = [['Overdue', open.filter(od)], ['Upcoming', open.filter(x => !od(x) && x.dueDate)], ['No due date', open.filter(x => !x.dueDate)], ['Completed', t.filter(x => x.status === 'done')]];
  v.innerHTML = `<div class="ph"><div><h1>My tasks</h1><p class="muted">Everything assigned to you across active projects.</p></div></div>${t.length ? grp.filter(g => g[1].length).map(([l, a]) => `<h2 class="sec">${l} (${a.length})</h2><section class="card">${a.map(trow).join('')}</section>`).join('') : '<div class="card empty"><h3>Nothing assigned to you</h3><p>Tasks assigned to you will show up here.</p><a class="btn" href="#/projects">Browse projects</a></div>'}`;
}
async function calV(v) {
  const t = await api('/tasks'), y = S.cal.getFullYear(), m = S.cal.getMonth(), first = new Date(Date.UTC(y, m, 1)), start = new Date(Date.UTC(y, m, 1 - first.getUTCDay()));
  const today = new Date().toISOString().slice(0, 10), cells = [];
  for (let i = 0; i < 42; i++) { const d = new Date(+start + i * 864e5), k = d.toISOString().slice(0, 10); cells.push({ d, k, tasks: t.filter(x => x.dueDate && ymd(x.dueDate) === k) }); }
  v.innerHTML = `<div class="ph"><div><h1>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h1><p class="muted">Task deadlines from all your active projects.</p></div><div style="display:flex;gap:8px"><button class="btn ghost sm" data-act="calNav" data-d="-1" aria-label="Previous month">‹</button><button class="btn ghost sm" data-act="calNav" data-d="0">Today</button><button class="btn ghost sm" data-act="calNav" data-d="1" aria-label="Next month">›</button></div></div>
  <div style="overflow-x:auto"><div class="cal" style="min-width:640px">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="h">${d}</div>`).join('')}${cells.map(c => `<div class="d ${c.d.getUTCMonth() !== m ? 'o' : ''} ${c.k === today ? 'today' : ''}"><b>${c.d.getUTCDate()}</b>${c.tasks.slice(0, 3).map(x => `<button class="chip ${x.priority === 'high' ? 'high' : ''} ${x.status === 'done' ? 'done' : ''}" data-act="openTask" data-id="${x._id}" title="${esc(x.title)}">${esc(x.title)}</button>`).join('')}${c.tasks.length > 3 ? `<small class="muted">+${c.tasks.length - 3} more</small>` : ''}</div>`).join('')}</div></div>`;
}
async function teamV(v) {
  const t = await api('/team');
  v.innerHTML = `<div class="ph"><div><h1>Team</h1><p class="muted">People you work with and their current workload.</p></div></div>${t.length ? `<div class="tgrid">${t.map(m => `<div class="card"><div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">${av(m.name, 'lg')}<div><b>${esc(m.name)}</b><div class="ls">${esc(m.email)}</div></div></div><div class="bar"><i style="width:${m.assigned ? m.done / m.assigned * 100 : 0}%"></i></div><div class="ls" style="margin:8px 0 12px">${m.assigned} assigned · ${m.open} open · ${m.done} done${m.overdue ? ` · <b style="color:var(--bad)">${m.overdue} overdue</b>` : ''}</div><div class="ls">${m.projects.map(esc).join(', ')}</div></div>`).join('')}</div>` : '<div class="card empty"><h3>No teammates yet</h3><p>Open a project and add members by email.</p></div>'}`;
}
async function notifV(v) {
  const d = await api('/notifications'); S.unread = d.unread; badge();
  v.innerHTML = `<div class="ph"><div><h1>Notifications</h1><p class="muted">${d.unread} unread</p></div>${d.unread ? '<button class="btn ghost" data-act="readAll">Mark all as read</button>' : ''}</div>${d.items.length ? `<section class="card">${d.items.map(n => `<div class="li" data-act="openNotif" data-id="${n._id}" data-p="${n.projectId || ''}" style="${n.readAt ? 'opacity:.6' : ''}"><span class="si" style="width:38px;height:38px">${ico('bell')}</span><div><div class="lt">${esc(n.message)}</div><div class="ls">${ago(n.createdAt)}</div></div>${n.readAt ? '' : '<span class="sp"></span><span class="pill" style="background:var(--lav)">New</span>'}</div>`).join('')}</section>` : '<div class="card empty"><h3>You are all caught up</h3><p>Assignments, comments and deadline reminders will appear here.</p></div>'}`;
}
function settingsV(v) {
  const dk = document.documentElement.dataset.theme === 'dark';
  v.innerHTML = `<div class="ph"><h1>Settings</h1></div><div class="grid2" style="grid-template-columns:1fr 1fr">
  <section class="card"><h3>Profile</h3><form data-form="profile"><div class="fld"><label for="sn">Name</label><input id="sn" name="name" value="${esc(S.user.name)}" required maxlength="60"></div><div class="fld"><label>Email</label><input value="${esc(S.user.email)}" disabled></div><button class="btn">Save profile</button></form>
  <h3 style="margin-top:26px">Appearance</h3><div class="tgl"><label><input type="radio" name="th" value="light" ${dk ? '' : 'checked'}> Light</label><label><input type="radio" name="th" value="dark" ${dk ? 'checked' : ''}> Dark</label></div></section>
  <section class="card"><h3>Change password</h3><form data-form="password"><div class="fld"><label for="cp">Current password</label><input id="cp" name="current" type="password" autocomplete="current-password" required></div><div class="fld"><label for="np">New password</label><input id="np" name="next" type="password" autocomplete="new-password" minlength="8" required></div><div class="err" id="err"></div><button class="btn">Update password</button></form></section></div>`;
}
async function searchV(v, q) {
  const d = await api('/search?q=' + encodeURIComponent(q));
  v.innerHTML = `<div class="ph"><div><h1>Search results</h1><p class="muted">For “${esc(q)}”</p></div></div>${d.projects.length ? `<h2 class="sec">Projects</h2><div class="pgrid">${d.projects.map(p => `<a class="card pc" href="#/project/${p._id}" style="--c:var(--primary)"><h3>${esc(p.name)}</h3><p>${esc(p.description) || ''}</p></a>`).join('')}</div>` : ''}${d.tasks.length ? `<h2 class="sec">Tasks</h2><section class="card">${d.tasks.map(trow).join('')}</section>` : ''}${d.projects.length || d.tasks.length ? '' : '<div class="card empty"><h3>No matches</h3><p>Try a different word or check the spelling.</p></div>'}`;
}

/* ---------- Actions ---------- */
const reload = () => route();
const A = {
  closeModal, newProject: () => newProject().catch(e => toast(e.message, 'err')),
  navToggle: () => $('#app').classList.toggle('nav-open'),
  theme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(t); api('/auth/me', { method: 'PATCH', body: { theme: t } }).catch(() => {}); },
  async logout() { await api('/auth/logout', { method: 'POST' }).catch(() => {}); if (S.socket) { S.socket.disconnect(); S.socket = null; } S.user = null; location.hash = '#/'; },
  togglePw(el) { const i = $('#password'); i.type = i.type === 'password' ? 'text' : 'password'; el.textContent = i.type === 'password' ? 'Show' : 'Hide'; },
  openTask: el => openTask(el.dataset.id).catch(e => toast(e.message, 'err')),
  newTask(el) { openModal(taskForm({ isNew: true, members: S.B.members, projectId: S.B.id, status: el.dataset.status })); },
  tab(el) { S.tab = el.dataset.tab; $$('.tabs button').forEach(b => b.classList.toggle('on', b === el)); tabBody(); },
  async archive() { const p = S.B.project; try { await api('/projects/' + p._id, { method: 'PATCH', body: { status: p.status === 'active' ? 'archived' : 'active' } }); toast(p.status === 'active' ? 'Project archived' : 'Project restored'); await loadBoard(S.B.id); renderBoard(); } catch (e) { toast(e.message, 'err'); } },
  members() {
    const { project: p, members: mem } = S.B;
    openModal(`${mh('Project members')}${mem.map(m => `<div class="li" style="cursor:default">${av(m.name)}<div><div class="lt">${esc(m.name)}${m.id === String(p.ownerId) ? ' <span class="pill" style="background:var(--lav)">Owner</span>' : ''}</div><div class="ls">${esc(m.email)}</div></div>${p.isOwner && m.id !== String(p.ownerId) ? `<span class="sp"></span><button class="btn ghost sm" data-act="rmMember" data-id="${m.id}">Remove</button>` : ''}</div>`).join('')}
    ${p.isOwner ? `<form data-form="addMember" style="margin-top:18px"><label for="me">Add a member by email</label><div style="display:flex;gap:8px"><input id="me" name="email" type="email" placeholder="teammate@example.com" required><button class="btn">Add</button></div><div class="err" id="err" style="margin-top:8px"></div></form>` : '<p class="muted" style="margin-top:14px">Only the owner can add or remove members.</p>'}`, true);
  },
  async rmMember(el) { try { await api(`/projects/${S.B.id}/members/${el.dataset.id}`, { method: 'DELETE' }); await loadBoard(S.B.id); renderBoard(); A.members(); } catch (e) { toast(e.message, 'err'); } },
  async delTask() { const id = $('[data-form=saveTask]').dataset.id; if (!confirm('Delete this task and its comments?')) return; try { await api('/tasks/' + id, { method: 'DELETE' }); closeModal(); toast('Task deleted'); reload(); } catch (e) { toast(e.message, 'err'); } },
  calNav(el) { const d = +el.dataset.d; S.cal = d ? new Date(S.cal.getFullYear(), S.cal.getMonth() + d, 1) : new Date(); reload(); },
  async readAll() { await api('/notifications/read-all', { method: 'POST' }); reload(); },
  async openNotif(el) { await api(`/notifications/${el.dataset.id}/read`, { method: 'PATCH' }).catch(() => {}); refreshUnread(); if (el.dataset.p) location.hash = '#/project/' + el.dataset.p; else reload(); }
};
document.addEventListener('click', e => {
  if (e.target.id === 'modal') return closeModal();
  const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) A[el.dataset.act](el, e);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
document.addEventListener('input', e => {
  if (!S.B || !$('#fq')) return; const m = { fq: 'q' }[e.target.id]; if (!m) return; S.f.q = e.target.value; tabBody(); const i = $('#fq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
});
document.addEventListener('change', e => {
  const m = { fpri: 'pri', fas: 'as', fdue: 'due' }[e.target.id]; if (m && S.B) { S.f[m] = e.target.value; tabBody(); }
  if (e.target.name === 'th') { setTheme(e.target.value); api('/auth/me', { method: 'PATCH', body: { theme: e.target.value } }).catch(() => {}); }
});

/* ---------- Forms ---------- */
const data = f => Object.fromEntries(new FormData(f));
const fail = (f, e) => { const x = $('#err', f) || $('#err'); if (x) x.textContent = e.message; else toast(e.message, 'err'); };
const busy = (f, on) => { const b = $('button:not([type=button]):not([data-act])', f); if (b) b.disabled = on; };
const F = {
  async login(f) { const d = data(f); if (!d.email || !d.password) return fail(f, new Error('Enter your email and password')); busy(f, true); try { S.user = (await api('/auth/login', { method: 'POST', body: d })).user; setTheme(S.user.theme); connect(); location.hash = '#/dashboard'; } catch (e) { fail(f, e); busy(f, false); } },
  async register(f) { const d = data(f); if (!d.name.trim()) return fail(f, new Error('Enter your name')); if (d.password.length < 8) return fail(f, new Error('Password must be at least 8 characters')); busy(f, true); try { S.user = (await api('/auth/register', { method: 'POST', body: d })).user; connect(); location.hash = '#/dashboard'; toast('Welcome to TaskFlow'); } catch (e) { fail(f, e); busy(f, false); } },
  search(f) { const q = $('#q').value.trim(); if (q.length >= 2) location.hash = '#/search/' + encodeURIComponent(q); },
  async newProject(f) { busy(f, true); try { const p = await api('/projects', { method: 'POST', body: data(f) }); closeModal(); toast('Project created'); location.hash = '#/project/' + p._id; } catch (e) { fail(f, e); busy(f, false); } },
  async saveTask(f) {
    const d = data(f), id = f.dataset.id; busy(f, true);
    try { id ? await api('/tasks/' + id, { method: 'PATCH', body: d }) : await api(`/projects/${f.dataset.project}/tasks`, { method: 'POST', body: d });
      closeModal(); toast(id ? 'Task saved' : 'Task created'); S.B ? (await loadBoard(S.B.id), renderBoard()) : reload(); } catch (e) { fail(f, e); busy(f, false); }
  },
  async comment(f) { const i = f.elements.body; try { await api(`/tasks/${S.openTask}/comments`, { method: 'POST', body: { body: i.value } }); i.value = ''; loadComments(); } catch (e) { toast(e.message, 'err'); } },
  async addMember(f) { try { await api(`/projects/${S.B.id}/members`, { method: 'POST', body: data(f) }); toast('Member added'); await loadBoard(S.B.id); renderBoard(); A.members(); } catch (e) { fail(f, e); } },
  async profile(f) { try { S.user = (await api('/auth/me', { method: 'PATCH', body: data(f) })).user; toast('Profile saved'); $('.me b').textContent = S.user.name; } catch (e) { toast(e.message, 'err'); } },
  async password(f) { try { await api('/auth/password', { method: 'POST', body: data(f) }); f.reset(); $('#err', f).textContent = ''; toast('Password updated'); } catch (e) { fail(f, e); } }
};
document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); F[f.dataset.form] && F[f.dataset.form](f); });

/* ---------- Real-time ---------- */
let rt = null, first = true;
function connect() {
  if (S.socket || !window.io) return; const s = S.socket = io(), live = on => { const l = $('#live'); if (l) { l.classList.toggle('on', on); $('span', l).textContent = on ? 'Live' : 'Offline'; } };
  s.on('connect', () => { live(true); if (!first) { refreshUnread(); if (S.B) { loadBoard(S.B.id).then(tabBody); } } first = false; });
  s.on('disconnect', () => live(false));
  s.on('task:changed', d => { if (S.B && S.B.id === d.projectId) { clearTimeout(rt); rt = setTimeout(async () => { try { await loadBoard(d.projectId); if (S.tab === 'board') tabBody(); else if (S.tab === 'insights') tabBody(); } catch (e) {} }, 250); } });
  s.on('project:changed', d => { if (S.B && S.B.id === d.projectId) loadBoard(d.projectId).then(() => $('#modal').hidden && renderBoard()).catch(() => {}); else if (location.hash === '#/projects') reload(); });
  s.on('comment:added', d => { if (S.openTask === d.taskId) loadComments(); });
  s.on('notification', n => { S.unread++; badge(); toast(n.message, 'info'); if (location.hash === '#/notifications') reload(); });
}
$('#modal').addEventListener('submit', () => {});

/* ---------- Init ---------- */
(async () => {
  try { S.user = (await api('/auth/me')).user; setTheme(S.user.theme); connect(); } catch (e) {}
  addEventListener('hashchange', route); route();
})();
})();
