const { Notification, ActivityLog } = require('./models');
let io = null;
exports.setIO = x => { io = x; };
exports.log = (actorId, projectId, taskId, action, details) =>
  ActivityLog.create({ actorId, projectId, taskId, action, details }).catch(() => {});
// Persist first, then broadcast the saved record.
exports.notify = async (recipientId, projectId, taskId, type, message, actorId) => {
  if (actorId && String(actorId) === String(recipientId)) return;
  const n = await Notification.create({ recipientId, projectId, taskId, type, message });
  if (io) io.to('user:' + recipientId).emit('notification', n);
  return n;
};
exports.emit = (projectId, event, payload = {}) =>
  io && io.to('project:' + projectId).emit(event, { projectId: String(projectId), ...payload });
exports.joinRoom = (userId, projectId) => io && io.in('user:' + userId).socketsJoin('project:' + projectId);
exports.leaveRoom = (userId, projectId) => io && io.in('user:' + userId).socketsLeave('project:' + projectId);
