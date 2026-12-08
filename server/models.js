const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const OID = Schema.Types.ObjectId;
const opt = { timestamps: true };

const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  theme: { type: String, enum: ['light', 'dark'], default: 'light' }
}, opt));

const Project = model('Project', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, default: '', maxlength: 500 },
  ownerId: { type: OID, ref: 'User', required: true },
  memberIds: [{ type: OID, ref: 'User', index: true }],
  startDate: Date, dueDate: Date,
  status: { type: String, enum: ['active', 'archived'], default: 'active' },
  color: { type: String, default: '#6F4E37' }
}, opt));

const Task = model('Task', new Schema({
  projectId: { type: OID, ref: 'Project', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 2000 },
  assigneeId: { type: OID, ref: 'User', default: null, index: true },
  createdBy: { type: OID, ref: 'User' },
  status: { type: String, enum: ['todo', 'inprogress', 'review', 'done'], default: 'todo', index: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: Date, default: null, index: true },
  order: { type: Number, default: 0 },
  completedAt: Date,
  dueSoonSent: { type: Boolean, default: false },
  overdueSent: { type: Boolean, default: false }
}, opt));

const Comment = model('Comment', new Schema({
  taskId: { type: OID, ref: 'Task', required: true, index: true },
  projectId: { type: OID, ref: 'Project', required: true },
  authorId: { type: OID, ref: 'User', required: true },
  body: { type: String, required: true, maxlength: 1000 }
}, opt));

const Notification = model('Notification', new Schema({
  recipientId: { type: OID, ref: 'User', required: true, index: true },
  projectId: { type: OID, ref: 'Project' },
  taskId: { type: OID, ref: 'Task' },
  type: { type: String, default: 'info' },
  message: { type: String, required: true },
  readAt: Date
}, opt));

const ActivityLog = model('ActivityLog', new Schema({
  actorId: { type: OID, ref: 'User' },
  projectId: { type: OID, ref: 'Project', index: true },
  taskId: { type: OID, ref: 'Task' },
  action: String, details: String
}, opt));

module.exports = { User, Project, Task, Comment, Notification, ActivityLog };
