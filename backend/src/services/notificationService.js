import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ADMIN_ROLES } from '../middleware/auth.js';

let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const emitToRoom = (room, event, payload) => {
  if (ioInstance) {
    ioInstance.to(room).emit(event, payload);
  }
};

export const emitToAdmins = (event, payload) => {
  for (const role of ADMIN_ROLES) {
    emitToRoom(`role:${role}`, event, payload);
  }
};

export const createAndEmitNotification = async ({
  recipientId,
  title,
  message,
  type = 'system',
  relatedIncidentId = null,
  relatedReportId = '',
  isDemo = false,
}) => {
  const notification = await Notification.create({
    recipientId,
    title,
    message,
    type,
    relatedIncidentId,
    relatedReportId,
    isDemo,
  });

  emitToRoom(`user:${recipientId.toString()}`, 'notification:new', {
    notification,
  });

  return notification;
};

export const notifyAllAdmins = async ({
  title,
  message,
  type = 'system',
  relatedIncidentId = null,
  relatedReportId = '',
  isDemo = false,
}) => {
  const admins = await User.find({
    $or: [
      { role: { $in: [...ADMIN_ROLES] } },
      { roles: { $in: [...ADMIN_ROLES] } },
    ],
    isActive: true,
  }).select('_id');
  if (!admins.length) return [];

  const docs = await Notification.insertMany(
    admins.map((admin) => ({
      recipientId: admin._id,
      title,
      message,
      type,
      relatedIncidentId,
      relatedReportId,
      isDemo,
    }))
  );

  for (const doc of docs) {
    emitToRoom(`user:${doc.recipientId.toString()}`, 'notification:new', {
      notification: doc,
    });
  }

  return docs;
};
