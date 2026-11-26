import type { ClientToServerEvents, ServerToClientEvents } from '@loopin/shared';
import { SendMessageSchema } from '@loopin/shared';
import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { config } from '../config';
import { verifyAccessToken } from '../lib/auth';
import { addUserSocket, removeUserSocket } from '../lib/presence';
import { prisma } from '../lib/prisma';
import { markConversationRead, sendConversationMessage } from '../services/messageService';
import { conversationRoom, setSocketServer, userRoom } from './hub';

export function attachSocketServer(httpServer: HttpServer) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(','),
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  setSocketServer(io);

  io.use(async (socket, next) => {
    try {
      const token =
        (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token) ||
        (typeof socket.handshake.headers.authorization === 'string' &&
          socket.handshake.headers.authorization.replace(/^Bearer\s+/i, ''));

      if (!token) {
        next(new Error('Authentication required'));
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          name: true,
          memberships: { select: { conversationId: true } },
        },
      });

      if (!user) {
        next(new Error('User not found'));
        return;
      }

      socket.data.userId = user.id;
      socket.data.userName = user.name;
      socket.data.conversationIds = user.memberships.map((m) => m.conversationId);
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userId: string = socket.data.userId;
    const userName: string = socket.data.userName;
    const conversationIds: string[] = socket.data.conversationIds || [];

    socket.join(userRoom(userId));
    for (const conversationId of conversationIds) {
      socket.join(conversationRoom(conversationId));
    }

    const becameOnline = addUserSocket(userId, socket.id);
    const now = new Date();

    if (becameOnline) {
      void prisma.user
        .update({
          where: { id: userId },
          data: { lastSeenAt: now },
        })
        .catch(() => {});

      io.emit('presence:update', {
        userId,
        isOnline: true,
        lastSeenAt: now.toISOString(),
      });
    }

    socket.on('conversation:join', async ({ conversationId }, ack) => {
      try {
        const member = await prisma.conversationMember.findUnique({
          where: { conversationId_userId: { conversationId, userId } },
        });
        if (!member) {
          ack?.({ ok: false, error: 'Not a member of this conversation' });
          return;
        }
        await socket.join(conversationRoom(conversationId));
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to join' });
      }
    });

    socket.on('conversation:leave', ({ conversationId }) => {
      socket.leave(conversationRoom(conversationId));
    });

    socket.on('message:send', async (payload, ack) => {
      try {
        const { conversationId, ...rest } = payload;
        const parsed = SendMessageSchema.parse(rest);
        const result = await sendConversationMessage({
          conversationId,
          senderId: userId,
          input: parsed,
        });
        ack?.({ ok: true, data: result.message });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to send message',
        });
      }
    });

    socket.on('message:read', async ({ conversationId }, ack) => {
      try {
        const lastReadAt = await markConversationRead({ conversationId, userId });
        ack?.({ ok: true, data: { lastReadAt } });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to mark read',
        });
      }
    });

    socket.on('typing:start', ({ conversationId }) => {
      if (!socket.rooms.has(conversationRoom(conversationId))) return;
      socket.to(conversationRoom(conversationId)).emit('typing:update', {
        conversationId,
        userId,
        userName,
        isTyping: true,
      });
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (!socket.rooms.has(conversationRoom(conversationId))) return;
      socket.to(conversationRoom(conversationId)).emit('typing:update', {
        conversationId,
        userId,
        userName,
        isTyping: false,
      });
    });

    socket.on('disconnect', async () => {
      const becameOffline = removeUserSocket(userId, socket.id);
      if (becameOffline) {
        const seenAt = new Date();
        await prisma.user
          .update({
            where: { id: userId },
            data: { lastSeenAt: seenAt },
          })
          .catch(() => {});

        io.emit('presence:update', {
          userId,
          isOnline: false,
          lastSeenAt: seenAt.toISOString(),
        });
      }
    });
  });

  return io;
}
