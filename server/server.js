require('dotenv').config();
const path = require('path'), http = require('http');
const express = require('express'), helmet = require('helmet'), cookieParser = require('cookie-parser'), cors = require('cors');
const mongoose = require('mongoose'), jwt = require('jsonwebtoken'), { Server } = require('socket.io');
const { JWT_SECRET } = require('./auth');
const { User, Project, Task } = require('./models');
const U = require('./utils');

const app = express(), server = http.createServer(app);
const ORIGIN = process.env.CLIENT_ORIGIN;
const io = new Server(server, ORIGIN ? { cors: { origin: ORIGIN, credentials: true } } : {});
U.setIO(io);

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  fontSrc: ['https://fonts.gstatic.com'], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'", 'ws:', 'wss:'], upgradeInsecureRequests: null } } }));
if (ORIGIN) app.use(cors({ origin: ORIGIN, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', require('./routes'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use(express.static(path.join(__dirname, '../client')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '../client/index.html')));
app.use((err, req, res, next) => {
  if (!err.status || err.status >= 500) console.error(err);
  res.status(err.status || 500).json({ error: err.status && err.status < 500 ? err.message : 'Something went wrong on our side' });
});

// Socket.IO: authenticate with the same httpOnly cookie, join only rooms the user is a member of
io.use(async (socket, next) => {
  try {
    const c = Object.fromEntries((socket.handshake.headers.cookie || '').split(';').map(s => { const i = s.indexOf('='); return [s.slice(0, i).trim(), decodeURIComponent(s.slice(i + 1))]; }));
    const { id } = jwt.verify(c.tf_token, JWT_SECRET);
    if (!(await User.exists({ _id: id }))) throw new Error('no user');
    socket.userId = id; next();
  } catch { next(new Error('unauthorized')); }
});
io.on('connection', async socket => {
  socket.join('user:' + socket.userId);
  (await Project.find({ memberIds: socket.userId }, '_id')).forEach(p => socket.join('project:' + p._id));
});

// Deadline reminders (one notification per task per state; flags prevent duplicates)
async function reminders() {
  try {
    const now = new Date(), soon = new Date(+now + 864e5);
    const tasks = await Task.find({ status: { $ne: 'done' }, assigneeId: { $ne: null }, dueDate: { $ne: null, $lte: soon } });
    for (const t of tasks) {
      if (t.dueDate < now && !t.overdueSent) {
        t.overdueSent = true; await t.save();
        await U.notify(t.assigneeId, t.projectId, t._id, 'overdue', `Overdue: "${t.title}"`);
      } else if (t.dueDate >= now && !t.dueSoonSent) {
        t.dueSoonSent = true; await t.save();
        await U.notify(t.assigneeId, t.projectId, t._id, 'due', `Due within 24 hours: "${t.title}"`);
      }
    }
  } catch (e) { console.error('reminder job failed:', e.message); }
}

const PORT = process.env.PORT || 3000;
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/taskflow')
  .then(() => {
    server.listen(PORT, () => console.log(`TaskFlow running on http://localhost:${PORT}`));
    reminders(); setInterval(reminders, 10 * 60 * 1000);
  })
  .catch(e => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
