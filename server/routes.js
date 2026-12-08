const router = require('express').Router();
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { User, Project, Task, Comment, Notification, ActivityLog } = require('./models');
const { sign, auth } = require('./auth');
const U = require('./utils');

const ST = ['todo', 'inprogress', 'review', 'done'], PRI = ['low', 'medium', 'high'];
const STL = { todo: 'To Do', inprogress: 'In Progress', review: 'Review', done: 'Done' };
const COLORS = ['#6F4E37', '#A58BAF', '#49352B', '#8C6A4F', '#7B6B9A', '#B07D62'];
const TEMPLATES = {
  website: ['Website Launch', [['Gather requirements', 'done', 'high'], ['Create wireframes', 'inprogress', 'high'], ['Design homepage', 'todo', 'medium'], ['Develop frontend', 'todo', 'medium'], ['Content & SEO review', 'todo', 'low'], ['Launch & monitor', 'todo', 'high']]],
  event: ['College Event', [['Fix date & venue', 'inprogress', 'high'], ['Invite speakers', 'todo', 'high'], ['Design poster', 'todo', 'medium'], ['Open registrations', 'todo', 'medium'], ['Arrange volunteers', 'todo', 'low'], ['Collect feedback', 'todo', 'low']]],
  marketing: ['Marketing Campaign', [['Define target audience', 'done', 'high'], ['Plan content calendar', 'inprogress', 'medium'], ['Create creatives', 'todo', 'medium'], ['Schedule posts', 'todo', 'low'], ['Track analytics', 'todo', 'medium']]]
};

const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);
const bad = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
const isId = v => mongoose.isValidObjectId(v);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const parseDue = s => {
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T23:59:59.000Z') : new Date(s);
  if (isNaN(d)) throw bad('Invalid date');
  return d;
};
const pub = u => ({ id: u._id, name: u.name, email: u.email, theme: u.theme });
const isOwner = (p, u) => p.ownerId.equals(u._id);

async function loadProject(req, id) {
  if (!isId(id)) throw bad('Invalid id');
  const p = await Project.findById(id);
  if (!p || !p.memberIds.some(m => m.equals(req.user._id))) throw bad('Project not found', 404);
  return p;
}
async function loadTask(req, id) {
  if (!isId(id)) throw bad('Invalid id');
  const t = await Task.findById(id);
  if (!t) throw bad('Task not found', 404);
  return { t, p: await loadProject(req, t.projectId) };
}
const members = async p => (await User.find({ _id: { $in: p.memberIds } }, 'name email').lean())
  .map(u => ({ id: String(u._id), name: u.name, email: u.email }));

// Rule-based, transparent health indicator + per-member workload
function insights(tasks, mem) {
  const now = new Date(), soon = new Date(+now + 3 * 864e5);
  let done = 0, overdue = 0, dueSoon = 0;
  const w = {};
  mem.forEach(m => { w[m.id] = { id: m.id, name: m.name, assigned: 0, done: 0, open: 0, overdue: 0 }; });
  tasks.forEach(t => {
    const d = t.status === 'done';
    const od = !d && t.dueDate && t.dueDate < now;
    if (d) done++;
    if (od) overdue++;
    if (!d && t.dueDate && t.dueDate >= now && t.dueDate <= soon) dueSoon++;
    const a = t.assigneeId && w[String(t.assigneeId)];
    if (a) { a.assigned++; d ? a.done++ : a.open++; if (od) a.overdue++; }
  });
  const total = tasks.length, open = total - done, progress = total ? Math.round(done / total * 100) : 0;
  let level = 'ontrack'; const factors = [];
  if (!total) { level = 'empty'; factors.push('No tasks yet'); }
  else {
    if (overdue) factors.push(`${overdue} overdue task${overdue > 1 ? 's' : ''}`);
    if (dueSoon) factors.push(`${dueSoon} due within 3 days`);
    factors.push(`${progress}% complete (${done} of ${total})`);
    if (open && overdue / open >= 0.3) level = 'risk';
    else if (overdue || dueSoon >= 3) level = 'attention';
  }
  return { total, done, open, overdue, dueSoon, progress, level, factors, workload: Object.values(w) };
}

// ---------- Auth ----------
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again in a few minutes.' } });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/auth/register', limiter, wrap(async (req, res) => {
  const name = str(req.body.name, 60), email = str(req.body.email, 120).toLowerCase(), pw = req.body.password;
  if (!name) throw bad('Name is required');
  if (!EMAIL.test(email)) throw bad('Enter a valid email address');
  if (typeof pw !== 'string' || pw.length < 8) throw bad('Password must be at least 8 characters');
  if (await User.findOne({ email })) throw bad('An account with this email already exists', 409);
  const u = await User.create({ name, email, passwordHash: await bcrypt.hash(pw, 12) });
  sign(res, u); res.status(201).json({ user: pub(u) });
}));
router.post('/auth/login', limiter, wrap(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  const u = await User.findOne({ email });
  if (!u || typeof req.body.password !== 'string' || !(await bcrypt.compare(req.body.password, u.passwordHash)))
    throw bad('Incorrect email or password', 401);
  sign(res, u); res.json({ user: pub(u) });
}));
router.post('/auth/logout', (req, res) => { res.clearCookie('tf_token'); res.json({ ok: true }); });
router.get('/auth/me', auth, (req, res) => res.json({ user: pub(req.user) }));
router.patch('/auth/me', auth, wrap(async (req, res) => {
  if ('name' in req.body) { const n = str(req.body.name, 60); if (!n) throw bad('Name is required'); req.user.name = n; }
  if ('theme' in req.body && ['light', 'dark'].includes(req.body.theme)) req.user.theme = req.body.theme;
  await req.user.save(); res.json({ user: pub(req.user) });
}));
router.post('/auth/password', auth, limiter, wrap(async (req, res) => {
  const { current, next } = req.body;
  if (typeof next !== 'string' || next.length < 8) throw bad('New password must be at least 8 characters');
  if (typeof current !== 'string' || !(await bcrypt.compare(current, req.user.passwordHash))) throw bad('Current password is incorrect', 401);
  req.user.passwordHash = await bcrypt.hash(next, 12); await req.user.save(); res.json({ ok: true });
}));

// ---------- Projects ----------
router.get('/projects', auth, wrap(async (req, res) => {
  const ps = await Project.find({ memberIds: req.user._id }).populate('ownerId', 'name').sort('-updatedAt').lean();
  const agg = await Task.aggregate([{ $match: { projectId: { $in: ps.map(p => p._id) } } },
    { $group: { _id: '$projectId', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } } } }]);
  const m = Object.fromEntries(agg.map(a => [String(a._id), a]));
  res.json(ps.map(p => ({ ...p, owner: p.ownerId && p.ownerId.name, ownerId: p.ownerId && p.ownerId._id,
    total: m[p._id]?.total || 0, done: m[p._id]?.done || 0, memberCount: p.memberIds.length })));
}));
router.get('/templates', auth, (req, res) => res.json(Object.entries(TEMPLATES).map(([id, [name, t]]) => ({ id, name, tasks: t.length }))));

router.post('/projects', auth, wrap(async (req, res) => {
  const name = str(req.body.name, 80);
  if (!name) throw bad('Project name is required');
  const p = await Project.create({ name, description: str(req.body.description, 500), ownerId: req.user._id,
    memberIds: [req.user._id], startDate: new Date(), dueDate: parseDue(req.body.dueDate),
    color: COLORS[Math.floor(Math.random() * COLORS.length)] });
  const tpl = TEMPLATES[req.body.template];
  if (tpl) await Task.insertMany(tpl[1].map(([title, status, priority], i) => ({ projectId: p._id, title, status, priority,
    order: i, createdBy: req.user._id, completedAt: status === 'done' ? new Date() : null })));
  U.joinRoom(req.user._id, p._id);
  U.log(req.user._id, p._id, null, 'project.created', `created project "${p.name}"${tpl ? ` from the ${tpl[0]} template` : ''}`);
  res.status(201).json(p);
}));

router.get('/projects/:id', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  const [mem, tasks] = await Promise.all([members(p), Task.find({ projectId: p._id }).sort('order createdAt').lean()]);
  res.json({ project: { ...p.toObject(), isOwner: isOwner(p, req.user) }, members: mem, tasks, insights: insights(tasks, mem) });
}));
router.patch('/projects/:id', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  if (!isOwner(p, req.user)) throw bad('Only the project owner can do this', 403);
  const b = req.body;
  if ('name' in b) { const n = str(b.name, 80); if (!n) throw bad('Project name is required'); p.name = n; }
  if ('description' in b) p.description = str(b.description, 500);
  if ('dueDate' in b) p.dueDate = parseDue(b.dueDate);
  if (['active', 'archived'].includes(b.status) && b.status !== p.status) {
    p.status = b.status; U.log(req.user._id, p._id, null, 'project.' + b.status, `${b.status === 'archived' ? 'archived' : 'restored'} the project`);
  }
  await p.save(); U.emit(p._id, 'project:changed'); res.json(p);
}));
router.post('/projects/:id/members', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  if (!isOwner(p, req.user)) throw bad('Only the project owner can add members', 403);
  const u = await User.findOne({ email: str(req.body.email, 120).toLowerCase() });
  if (!u) throw bad('No TaskFlow account found with that email. Ask them to sign up first.', 404);
  if (p.memberIds.some(m => m.equals(u._id))) throw bad('Already a member of this project', 409);
  p.memberIds.push(u._id); await p.save();
  U.joinRoom(u._id, p._id);
  U.log(req.user._id, p._id, null, 'member.added', `added ${u.name} to the project`);
  U.notify(u._id, p._id, null, 'invite', `${req.user.name} added you to "${p.name}"`, req.user._id);
  U.emit(p._id, 'project:changed'); res.status(201).json({ ok: true });
}));
router.delete('/projects/:id/members/:uid', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  if (!isOwner(p, req.user)) throw bad('Only the project owner can remove members', 403);
  if (!isId(req.params.uid) || p.ownerId.equals(req.params.uid)) throw bad('Cannot remove the owner');
  p.memberIds.pull(req.params.uid); await p.save();
  await Task.updateMany({ projectId: p._id, assigneeId: req.params.uid }, { assigneeId: null });
  U.leaveRoom(req.params.uid, p._id);
  U.log(req.user._id, p._id, null, 'member.removed', 'removed a member from the project');
  U.emit(p._id, 'project:changed'); res.json({ ok: true });
}));
router.get('/projects/:id/activity', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  const a = await ActivityLog.find({ projectId: p._id }).sort('-createdAt').limit(50).populate('actorId', 'name').lean();
  res.json(a.map(x => ({ _id: x._id, actor: x.actorId?.name || 'Someone', details: x.details, createdAt: x.createdAt })));
}));

// ---------- Tasks ----------
router.get('/projects/:id/tasks', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  res.json(await Task.find({ projectId: p._id }).sort('order createdAt').lean());
}));
router.post('/projects/:id/tasks', auth, wrap(async (req, res) => {
  const p = await loadProject(req, req.params.id);
  if (p.status === 'archived') throw bad('This project is archived. Restore it to add tasks.');
  const b = req.body, title = str(b.title, 120);
  if (!title) throw bad('Task title is required');
  const status = ST.includes(b.status) ? b.status : 'todo', priority = PRI.includes(b.priority) ? b.priority : 'medium';
  let assigneeId = null;
  if (b.assigneeId) {
    if (!isId(b.assigneeId) || !p.memberIds.some(m => m.equals(b.assigneeId))) throw bad('Assignee must be a project member');
    assigneeId = b.assigneeId;
  }
  const last = await Task.findOne({ projectId: p._id, status }).sort('-order');
  const t = await Task.create({ projectId: p._id, title, description: str(b.description, 2000), assigneeId, createdBy: req.user._id,
    status, priority, dueDate: parseDue(b.dueDate), order: (last ? last.order : 0) + 1, completedAt: status === 'done' ? new Date() : null });
  U.log(req.user._id, p._id, t._id, 'task.created', `created task "${t.title}"`);
  if (assigneeId) U.notify(assigneeId, p._id, t._id, 'assigned', `${req.user.name} assigned you "${t.title}"`, req.user._id);
  U.emit(p._id, 'task:changed', { taskId: t._id });
  res.status(201).json(t);
}));
// all tasks across my active projects (My Tasks, Calendar)
router.get('/tasks', auth, wrap(async (req, res) => {
  const ps = await Project.find({ memberIds: req.user._id, status: 'active' }, 'name color').lean();
  const q = { projectId: { $in: ps.map(p => p._id) } };
  if (req.query.mine) q.assigneeId = req.user._id;
  const tasks = await Task.find(q).sort('dueDate').lean();
  const pm = Object.fromEntries(ps.map(p => [String(p._id), p]));
  res.json(tasks.map(t => ({ ...t, projectName: pm[t.projectId]?.name, projectColor: pm[t.projectId]?.color })));
}));
router.get('/tasks/:taskId', auth, wrap(async (req, res) => {
  const { t, p } = await loadTask(req, req.params.taskId);
  res.json({ task: t, members: await members(p), projectName: p.name, projectId: p._id, archived: p.status === 'archived' });
}));
router.patch('/tasks/:taskId', auth, wrap(async (req, res) => {
  const { t, p } = await loadTask(req, req.params.taskId);
  const b = req.body, oldStatus = t.status, oldAssignee = String(t.assigneeId || '');
  if ('title' in b) { const v = str(b.title, 120); if (!v) throw bad('Task title is required'); t.title = v; }
  if ('description' in b) t.description = str(b.description, 2000);
  if ('priority' in b) { if (!PRI.includes(b.priority)) throw bad('Invalid priority'); t.priority = b.priority; }
  if ('status' in b) { if (!ST.includes(b.status)) throw bad('Invalid status'); t.status = b.status; t.completedAt = b.status === 'done' ? new Date() : null; }
  if ('dueDate' in b) { t.dueDate = parseDue(b.dueDate); t.dueSoonSent = false; t.overdueSent = false; }
  if ('order' in b && Number.isFinite(+b.order)) t.order = +b.order;
  if ('assigneeId' in b) {
    if (b.assigneeId) {
      if (!isId(b.assigneeId) || !p.memberIds.some(m => m.equals(b.assigneeId))) throw bad('Assignee must be a project member');
      t.assigneeId = b.assigneeId;
    } else t.assigneeId = null;
  }
  await t.save();
  if (t.status !== oldStatus) {
    U.log(req.user._id, p._id, t._id, 'task.moved', `moved "${t.title}" from ${STL[oldStatus]} to ${STL[t.status]}`);
    if (t.assigneeId) U.notify(t.assigneeId, p._id, t._id, 'status', `"${t.title}" moved to ${STL[t.status]}`, req.user._id);
  }
  if (String(t.assigneeId || '') !== oldAssignee) {
    U.log(req.user._id, p._id, t._id, 'task.assigned', t.assigneeId ? `assigned "${t.title}"` : `unassigned "${t.title}"`);
    if (t.assigneeId) U.notify(t.assigneeId, p._id, t._id, 'assigned', `${req.user.name} assigned you "${t.title}"`, req.user._id);
  }
  U.emit(p._id, 'task:changed', { taskId: t._id });
  res.json(t);
}));
router.delete('/tasks/:taskId', auth, wrap(async (req, res) => {
  const { t, p } = await loadTask(req, req.params.taskId);
  if (!isOwner(p, req.user) && !(t.createdBy && t.createdBy.equals(req.user._id))) throw bad('Only the project owner or task creator can delete this task', 403);
  await Promise.all([t.deleteOne(), Comment.deleteMany({ taskId: t._id })]);
  U.log(req.user._id, p._id, null, 'task.deleted', `deleted task "${t.title}"`);
  U.emit(p._id, 'task:changed', { taskId: t._id, deleted: true }); res.json({ ok: true });
}));

// ---------- Comments ----------
const shapeC = c => ({ _id: c._id, body: c.body, createdAt: c.createdAt, author: c.authorId?.name || 'Former member', authorId: c.authorId?._id });
router.get('/tasks/:taskId/comments', auth, wrap(async (req, res) => {
  const { t } = await loadTask(req, req.params.taskId);
  res.json((await Comment.find({ taskId: t._id }).sort('createdAt').populate('authorId', 'name').lean()).map(shapeC));
}));
router.post('/tasks/:taskId/comments', auth, wrap(async (req, res) => {
  const { t, p } = await loadTask(req, req.params.taskId);
  const body = str(req.body.body, 1000);
  if (!body) throw bad('Comment cannot be empty');
  const c = await Comment.create({ taskId: t._id, projectId: p._id, authorId: req.user._id, body });
  const mem = await members(p), targets = new Set();
  [t.assigneeId, t.createdBy].forEach(x => x && targets.add(String(x)));
  (body.match(/@(\w+)/g) || []).forEach(m => mem.forEach(u => { if (u.name.split(' ')[0].toLowerCase() === m.slice(1).toLowerCase()) targets.add(u.id); }));
  targets.forEach(id => U.notify(id, p._id, t._id, 'comment', `${req.user.name} commented on "${t.title}"`, req.user._id));
  U.log(req.user._id, p._id, t._id, 'comment.added', `commented on "${t.title}"`);
  U.emit(p._id, 'comment:added', { taskId: t._id });
  res.status(201).json({ _id: c._id, body: c.body, createdAt: c.createdAt, author: req.user.name, authorId: req.user._id });
}));

// ---------- Dashboard / Team / Search ----------
router.get('/dashboard', auth, wrap(async (req, res) => {
  const ps = await Project.find({ memberIds: req.user._id, status: 'active' }, 'name').lean();
  const pids = ps.map(p => p._id), pm = Object.fromEntries(ps.map(p => [String(p._id), p.name]));
  const all = await Task.find({ projectId: { $in: pids } }).lean(), now = new Date();
  const mine = all.filter(t => t.assigneeId && t.assigneeId.equals(req.user._id));
  const upcoming = mine.filter(t => t.status !== 'done' && t.dueDate).sort((a, b) => a.dueDate - b.dueDate).slice(0, 6)
    .map(t => ({ ...t, projectName: pm[t.projectId] }));
  const act = await ActivityLog.find({ projectId: { $in: pids } }).sort('-createdAt').limit(10).populate('actorId', 'name').lean();
  res.json({
    stats: { projects: ps.length, open: mine.filter(t => t.status !== 'done').length, done: mine.filter(t => t.status === 'done').length,
      overdue: mine.filter(t => t.status !== 'done' && t.dueDate && t.dueDate < now).length },
    byStatus: Object.fromEntries(ST.map(s => [s, all.filter(t => t.status === s).length])),
    upcoming, activity: act.map(x => ({ _id: x._id, actor: x.actorId?.name || 'Someone', details: x.details, project: pm[x.projectId], createdAt: x.createdAt }))
  });
}));
router.get('/team', auth, wrap(async (req, res) => {
  const ps = await Project.find({ memberIds: req.user._id, status: 'active' }).lean();
  const tasks = await Task.find({ projectId: { $in: ps.map(p => p._id) } }).lean(), now = new Date();
  const ids = [...new Set(ps.flatMap(p => p.memberIds.map(String)))];
  const users = await User.find({ _id: { $in: ids } }, 'name email').lean();
  res.json(users.map(u => {
    const mt = tasks.filter(t => t.assigneeId && String(t.assigneeId) === String(u._id));
    return { id: u._id, name: u.name, email: u.email, projects: ps.filter(p => p.memberIds.some(m => m.equals(u._id))).map(p => p.name),
      assigned: mt.length, done: mt.filter(t => t.status === 'done').length, open: mt.filter(t => t.status !== 'done').length,
      overdue: mt.filter(t => t.status !== 'done' && t.dueDate && t.dueDate < now).length };
  }));
}));
router.get('/search', auth, wrap(async (req, res) => {
  const q = str(req.query.q, 60);
  if (q.length < 2) return res.json({ projects: [], tasks: [] });
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const ps = await Project.find({ memberIds: req.user._id }, 'name description status').lean();
  const tasks = await Task.find({ projectId: { $in: ps.map(p => p._id) }, title: rx }).limit(30).lean();
  const pm = Object.fromEntries(ps.map(p => [String(p._id), p.name]));
  res.json({ projects: ps.filter(p => rx.test(p.name)), tasks: tasks.map(t => ({ ...t, projectName: pm[t.projectId] })) });
}));

// ---------- Notifications ----------
router.get('/notifications', auth, wrap(async (req, res) => {
  const items = await Notification.find({ recipientId: req.user._id }).sort('-createdAt').limit(50).lean();
  res.json({ items, unread: await Notification.countDocuments({ recipientId: req.user._id, readAt: null }) });
}));
router.post('/notifications/read-all', auth, wrap(async (req, res) => {
  await Notification.updateMany({ recipientId: req.user._id, readAt: null }, { readAt: new Date() }); res.json({ ok: true });
}));
router.patch('/notifications/:id/read', auth, wrap(async (req, res) => {
  if (!isId(req.params.id)) throw bad('Invalid id');
  await Notification.updateOne({ _id: req.params.id, recipientId: req.user._id }, { readAt: new Date() }); res.json({ ok: true });
}));

module.exports = router;
