# TaskFlow – Project Management & Team Collaboration Platform
CodeAlpha Full Stack Development Internship – **Task 3** (Project Management Tool, Trello/Asana style).

## Features
- Register / login / logout (bcrypt hashing, JWT in httpOnly cookie, rate-limited auth routes)
- Group projects with owner + members, archive/restore, templates (Website Launch, College Event, Marketing Campaign)
- Kanban board (To Do, In Progress, Review, Done) with drag-and-drop persisted to MongoDB
- Task cards: assignee (must be a project member), priority, status, due date, edit/delete
- Task comments with @mentions
- Real-time (Socket.IO): live board updates, comments, notifications; re-sync on reconnect
- Notifications (assignment, status, comment/mention, invite) + deadline reminders (due in 24h / overdue, no duplicates)
- Dashboard, My Tasks, Calendar, Team workload, global search, board filters
- Rule-based project health indicator and per-member workload
- Activity timeline, light/dark theme, responsive layout

## Tech stack
HTML5, CSS3, vanilla JavaScript · Node.js, Express.js · MongoDB + Mongoose · Socket.IO · bcryptjs · JWT

## Run locally
1. Install Node.js 18+ and MongoDB (or a free MongoDB Atlas cluster).
2. `npm install`
3. Copy `.env.example` to `.env`; set `MONGODB_URI` and a long random `JWT_SECRET`.
4. `npm start` → http://localhost:3000
5. Register two accounts (second in a private window) to test collaboration.

## Environment variables
`PORT`, `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV`, `CLIENT_ORIGIN` (optional)

## API overview
`/api/auth/*` · `/api/projects` · `/api/projects/:id/(members|tasks|activity)` · `/api/tasks/:id` · `/api/tasks/:id/comments` · `/api/notifications` · `/api/dashboard` · `/api/team` · `/api/search`

## Database collections
users, projects, tasks, comments, notifications, activitylogs

## Known limitations
- Drag-and-drop is HTML5 (desktop). On touch devices change status from the task dialog.
- Members can only be added if they already have an account.

## Deployment
Render/Railway + MongoDB Atlas; set env variables and `NODE_ENV=production`.
