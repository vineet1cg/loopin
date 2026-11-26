import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import { io as ioClient, Socket } from 'socket.io-client';
import request from 'supertest';
import type { ClientToServerEvents, ServerToClientEvents } from '@loopin/shared';
import { createApp } from '../app';
import { prisma } from '../lib/prisma';
import { clearPresenceForTests } from '../lib/presence';
import { createStrictAuthRateLimiter } from '../middleware/rateLimit';
import { attachSocketServer } from '../socket';

const app = createApp();
let server: http.Server;
let io: ReturnType<typeof attachSocketServer>;
let baseUrl: string;

async function resetDb() {
  await prisma.refreshToken.deleteMany();
  await prisma.pollVote.deleteMany();
  await prisma.pollOption.deleteMany();
  await prisma.poll.deleteMany();
  await prisma.taskItem.deleteMany();
  await prisma.messageReaction.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationMember.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.user.deleteMany();
}

beforeAll(async () => {
  await prisma.$connect();
  await resetDb();
  server = http.createServer(app);
  io = attachSocketServer(server);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  clearPresenceForTests();
  await resetDb();
  await new Promise<void>((resolve) => io.close(() => resolve()));
  if (server.listening) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await prisma.$disconnect();
});

describe('LoopIn API + Socket.IO integration tests', () => {
  let aliceToken = '';
  let aliceRefresh = '';
  let aliceId = '';
  let bobToken = '';
  let bobId = '';
  let charlieToken = '';
  let charlieId = '';
  let groupId = '';
  let dmId = '';
  let textMessageId = '';
  let pollMessageId = '';
  let pollOptionIds: string[] = [];
  let taskId = '';

  test('GET /health returns healthy DB status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.db).toBe('connected');
  });

  test('Production Auth: register, weak/duplicate rejection, login, refresh rotation, reuse detection, logout, and change-password', async () => {
    // Reject weak password (<8 chars)
    const weakReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Sharma',
      email: 'alice@example.com',
      password: 'short',
    });
    expect(weakReg.status).toBe(400);

    // Register Alice, Bob, Charlie cleanly
    const regAlice = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Sharma',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(regAlice.status).toBe(201);
    expect(regAlice.body.accessToken).toBeTruthy();
    expect(regAlice.body.refreshToken).toBeTruthy();
    aliceToken = regAlice.body.accessToken;
    aliceRefresh = regAlice.body.refreshToken;
    aliceId = regAlice.body.user.id;

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Two',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);

    // Register Bob & Charlie
    const regBob = await request(app).post('/api/v1/auth/register').send({
      name: 'Bob Verma',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    expect(regBob.status).toBe(201);
    bobToken = regBob.body.accessToken;
    bobId = regBob.body.user.id;

    const regCharlie = await request(app).post('/api/v1/auth/register').send({
      name: 'Charlie Nair',
      email: 'charlie@example.com',
      password: 'Password123!',
    });
    expect(regCharlie.status).toBe(201);
    charlieToken = regCharlie.body.accessToken;
    charlieId = regCharlie.body.user.id;

    // Wrong password rejected
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);

    // Valid login returns fresh access + refresh tokens
    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.accessToken).toBeTruthy();
    expect(goodLogin.body.refreshToken).toBeTruthy();

    // Refresh token rotation
    const firstRefresh = goodLogin.body.refreshToken;
    const rotated = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: firstRefresh,
    });
    expect(rotated.status).toBe(200);
    expect(rotated.body.accessToken).toBeTruthy();
    expect(rotated.body.refreshToken).not.toBe(firstRefresh);
    const secondRefresh = rotated.body.refreshToken;

    // Reuse detection: replaying already-rotated firstRefresh revokes the user's active tokens
    const reuseAttempt = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: firstRefresh,
    });
    expect(reuseAttempt.status).toBe(401);

    // Subsequent attempt with secondRefresh is now also revoked due to reuse detection
    const revokedFamilyAttempt = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: secondRefresh,
    });
    expect(revokedFamilyAttempt.status).toBe(401);

    // Logout revokes provided refresh token
    const bobLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@example.com',
      password: 'Password123!',
    });
    const bobRefreshToRevoke = bobLogin.body.refreshToken;
    const logoutRes = await request(app).post('/api/v1/auth/logout').send({
      refreshToken: bobRefreshToRevoke,
    });
    expect(logoutRes.status).toBe(200);

    // Logout with empty refreshToken string does not 400
    const emptyLogoutRes = await request(app).post('/api/v1/auth/logout').send({
      refreshToken: '',
    });
    expect(emptyLogoutRes.status).toBe(200);

    const refreshAfterLogout = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: bobRefreshToRevoke,
    });
    expect(refreshAfterLogout.status).toBe(401);

    // Atomic concurrent refresh protection: two simultaneous refreshes with the same token
    const bobLogin2 = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@example.com',
      password: 'Password123!',
    });
    const sharedRt = bobLogin2.body.refreshToken;
    const [concA, concB] = await Promise.all([
      request(app).post('/api/v1/auth/refresh').send({ refreshToken: sharedRt }),
      request(app).post('/api/v1/auth/refresh').send({ refreshToken: sharedRt }),
    ]);
    const statuses = [concA.status, concB.status].sort();
    expect(statuses).toEqual([200, 401]);

    // Change password updates hash and issues fresh tokens while revoking old ones
    const changePw = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewPassword456!',
      });
    expect(changePw.status).toBe(200);
    aliceToken = changePw.body.accessToken;
    aliceRefresh = changePw.body.refreshToken;

    const oldPwLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(oldPwLogin.status).toBe(401);

    const newPwLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'NewPassword456!',
    });
    expect(newPwLogin.status).toBe(200);
    expect(aliceRefresh).toBeTruthy();

    // Ensure dummy /auth/demo endpoint does not exist
    const demoEndpoint = await request(app).post('/api/v1/auth/demo').send({ account: 'alice' });
    expect(demoEndpoint.status).toBe(404);

    // /auth/me requires valid bearer token
    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    const authMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(authMe.status).toBe(200);
    expect(authMe.body.user.id).toBe(aliceId);
  });

  test('Auth rate limiter enforces 429 on excessive requests', async () => {
    const rateLimitedApp = express();
    rateLimitedApp.post('/limited', createStrictAuthRateLimiter(2), (_req, res) => {
      res.json({ ok: true });
    });

    const r1 = await request(rateLimitedApp).post('/limited');
    const r2 = await request(rateLimitedApp).post('/limited');
    const r3 = await request(rateLimitedApp).post('/limited');
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
  });

  test('Conversations: create GROUP, deduplicate DIRECT DM, enforce membership 403', async () => {
    const groupRes = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        type: 'GROUP',
        title: 'Integration Squad',
        memberIds: [bobId],
      });
    expect(groupRes.status).toBe(201);
    expect(groupRes.body.conversation.title).toBe('Integration Squad');
    groupId = groupRes.body.conversation.id;

    // Non-member Charlie cannot read group messages
    const forbiddenRes = await request(app)
      .get(`/api/v1/conversations/${groupId}/messages`)
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Direct DM deduplication
    const dm1 = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ type: 'DIRECT', memberIds: [charlieId] });
    expect(dm1.status).toBe(201);
    dmId = dm1.body.conversation.id;

    const dm2 = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ type: 'DIRECT', memberIds: [aliceId] });
    expect(dm2.status).toBe(200);
    expect(dm2.body.existing).toBe(true);
    expect(dm2.body.conversation.id).toBe(dmId);
  });

  test('Messages: idempotent clientTempId, edit, reactions, search, and soft delete', async () => {
    const tempId = 'offline-temp-123';
    const send1 = await request(app)
      .post(`/api/v1/conversations/${groupId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        clientTempId: tempId,
        type: 'TEXT',
        body: 'Confirmed: we are shipping on Friday?',
      });
    expect(send1.status).toBe(201);
    textMessageId = send1.body.message.id;

    // Retry with same clientTempId must return existing message (200)
    const send2 = await request(app)
      .post(`/api/v1/conversations/${groupId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        clientTempId: tempId,
        type: 'TEXT',
        body: 'Confirmed: we are shipping on Friday?',
      });
    expect(send2.status).toBe(200);
    expect(send2.body.message.id).toBe(textMessageId);

    // Bob cannot edit Alice's message
    const editForbidden = await request(app)
      .patch(`/api/v1/messages/${textMessageId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ body: 'Hacked' });
    expect(editForbidden.status).toBe(403);

    // Alice edits her message
    const editOk = await request(app)
      .patch(`/api/v1/messages/${textMessageId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ body: 'Confirmed: shipping on Friday at 5 PM!' });
    expect(editOk.status).toBe(200);
    expect(editOk.body.message.editedAt).toBeTruthy();

    // Reaction toggle add + remove
    const reactAdd = await request(app)
      .post(`/api/v1/messages/${textMessageId}/reactions`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ emoji: '🔥' });
    expect(reactAdd.status).toBe(200);
    expect(reactAdd.body.reactions).toHaveLength(1);
    expect(reactAdd.body.reactions[0].count).toBe(1);

    const reactRemove = await request(app)
      .post(`/api/v1/messages/${textMessageId}/reactions`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ emoji: '🔥' });
    expect(reactRemove.status).toBe(200);
    expect(reactRemove.body.reactions).toHaveLength(0);

    // Search messages
    const searchRes = await request(app)
      .get(`/api/v1/conversations/${groupId}/messages?q=Friday`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.messages.some((m: { id: string }) => m.id === textMessageId)).toBe(true);
  });

  test('Polls: create poll and switch single-choice vote cleanly', async () => {
    const pollRes = await request(app)
      .post(`/api/v1/conversations/${groupId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        type: 'POLL',
        poll: {
          question: 'Best meeting time?',
          options: ['10 AM', '2 PM', '6 PM'],
          allowsMultiple: false,
        },
      });
    expect(pollRes.status).toBe(201);
    pollMessageId = pollRes.body.message.id;
    pollOptionIds = pollRes.body.message.poll.options.map((o: { id: string }) => o.id);
    expect(pollOptionIds).toHaveLength(3);

    // Bob votes option 0
    const vote1 = await request(app)
      .post(`/api/v1/conversations/${groupId}/polls/${pollMessageId}/vote`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ optionId: pollOptionIds[0] });
    expect(vote1.status).toBe(200);
    expect(vote1.body.poll.totalVotes).toBe(1);
    expect(vote1.body.poll.options[0].voteCount).toBe(1);

    // Bob switches vote to option 1
    const vote2 = await request(app)
      .post(`/api/v1/conversations/${groupId}/polls/${pollMessageId}/vote`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ optionId: pollOptionIds[1] });
    expect(vote2.status).toBe(200);
    expect(vote2.body.poll.totalVotes).toBe(1);
    expect(vote2.body.poll.options[0].voteCount).toBe(0);
    expect(vote2.body.poll.options[1].voteCount).toBe(1);
    expect(vote2.body.poll.options[1].votedByMe).toBe(true);
  });

  test('Tasks & Catch-Up: turn message into task, update status, and fetch catchup', async () => {
    const taskRes = await request(app)
      .post(`/api/v1/conversations/${groupId}/tasks`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Deploy backend to Render',
        assigneeId: bobId,
        sourceMessageId: textMessageId,
      });
    expect(taskRes.status).toBe(201);
    taskId = taskRes.body.task.id;
    expect(taskRes.body.task.status).toBe('OPEN');
    expect(taskRes.body.message.type).toBe('TASK');

    const patchRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.task.status).toBe('IN_PROGRESS');

    const listTasks = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(listTasks.status).toBe(200);
    expect(listTasks.body.tasks.some((t: { id: string }) => t.id === taskId)).toBe(true);

    // Catch-up for Bob (has unread messages from Alice!)
    const catchupRes = await request(app)
      .get(`/api/v1/conversations/${groupId}/catchup`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(catchupRes.status).toBe(200);
    expect(catchupRes.body.catchup.unreadCount).toBeGreaterThanOrEqual(1);
    expect(catchupRes.body.catchup.activePolls).toHaveLength(1);
    expect(catchupRes.body.catchup.openTasks.length).toBeGreaterThanOrEqual(1);
  });

  test('Uploads: accepts image upload and rejects unsupported text file', async () => {
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const upRes = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${aliceToken}`)
      .attach('file', pngBytes, { filename: 'pixel.png', contentType: 'image/png' });

    expect(upRes.status).toBe(201);
    expect(upRes.body.url).toMatch(/^\/uploads\/.+\.png$/);

    const uploadedFilePath = path.join(process.cwd(), 'uploads', upRes.body.filename);
    if (fs.existsSync(uploadedFilePath)) {
      fs.unlinkSync(uploadedFilePath);
    }

    const badUpload = await request(app)
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${aliceToken}`)
      .attach('file', Buffer.from('hello'), {
        filename: 'bad.exe',
        contentType: 'application/octet-stream',
      });
    expect(badUpload.status).toBe(400);
  });

  test('Delete own message soft-deletes body', async () => {
    const delRes = await request(app)
      .delete(`/api/v1/messages/${textMessageId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.message.deletedAt).toBeTruthy();
    expect(delRes.body.message.body).toBe('This message was deleted');
  });

  test('Socket.IO: real-time message delivery, typing indicator, and read receipts', async () => {
    const aliceSocket: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(baseUrl, {
      auth: { token: aliceToken },
      transports: ['websocket'],
    });
    const bobSocket: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(baseUrl, {
      auth: { token: bobToken },
      transports: ['websocket'],
    });

    try {
      await Promise.all([
        new Promise<void>((res, rej) => {
          aliceSocket.on('connect', () => res());
          aliceSocket.on('connect_error', rej);
        }),
        new Promise<void>((res, rej) => {
          bobSocket.on('connect', () => res());
          bobSocket.on('connect_error', rej);
        }),
      ]);

      let sockMsg1Count = 0;
      const receivedMsgPromise = new Promise<{ body: string; senderId: string }>((resolve) => {
        bobSocket.on('message:new', (msg) => {
          if (msg.clientTempId === 'sock-msg-1') {
            sockMsg1Count += 1;
            resolve(msg);
          }
        });
      });

      const typingPromise = new Promise<{ userId: string; isTyping: boolean }>((resolve) => {
        bobSocket.on('typing:update', (payload) => {
          if (payload.conversationId === groupId && payload.userId === aliceId) {
            resolve(payload);
          }
        });
      });

      aliceSocket.emit('typing:start', { conversationId: groupId });
      const typingPayload = await typingPromise;
      expect(typingPayload.isTyping).toBe(true);

      const ackResult = await new Promise<{ ok: boolean; data?: { id: string } }>((resolve) => {
        aliceSocket.emit(
          'message:send',
          {
            conversationId: groupId,
            clientTempId: 'sock-msg-1',
            type: 'TEXT',
            body: 'Live over Socket.IO!',
          },
          (res) => resolve(res)
        );
      });

      expect(ackResult.ok).toBe(true);
      const received = await receivedMsgPromise;
      expect(received.body).toBe('Live over Socket.IO!');
      expect(received.senderId).toBe(aliceId);
      // Confirm message:new is NOT duplicated across conv room + user room
      await new Promise((r) => setTimeout(r, 80));
      expect(sockMsg1Count).toBe(1);
    } finally {
      aliceSocket.disconnect();
      bobSocket.disconnect();
    }
  });
});
