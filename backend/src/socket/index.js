import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { setSocketIO } from '../services/notificationService.js';

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URLS,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH'],
    },
  });

  // Authenticate every Socket.IO connection with JWT so notifications go ONLY to authorised users
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace('Bearer ', '').trim();

      if (!token) {
        return next(new Error('Authentication required for real-time updates.'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.sub).select('_id name role roles isActive');
      if (!user || !user.isActive) {
        return next(new Error('Authorised user not found.'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid real-time authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    const roles =
      typeof socket.user.getNormalizedRoles === 'function'
        ? socket.user.getNormalizedRoles()
        : [socket.user.role];

    socket.join(`user:${userId}`);
    for (const r of roles) {
      socket.join(`role:${r}`);
    }

    socket.emit('connected', {
      userId,
      role: socket.user.role,
      roles,
      timestamp: new Date().toISOString(),
    });

    socket.on('disconnect', () => {
      // Rooms cleaned up automatically
    });
  });

  setSocketIO(io);
  return io;
};
