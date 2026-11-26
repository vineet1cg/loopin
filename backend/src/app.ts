import fs from 'fs';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config';
import { prisma } from './lib/prisma';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth';
import { conversationsRouter } from './routes/conversations';
import { messagesRouter } from './routes/messages';
import { tasksRouter } from './routes/tasks';
import { uploadsRouter } from './routes/uploads';
import { usersRouter } from './routes/users';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(','),
    })
  );
  app.use(express.json({ limit: '2mb' }));

  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Ensure upload dir exists and serve uploaded images/audio
  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadDir));

  app.get('/', (_req, res) => {
    res.json({
      name: 'LoopIn API',
      version: '1.0.0',
      health: '/health',
      apiPrefix: '/api/v1',
    });
  });

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        ok: true,
        status: 'healthy',
        db: 'connected',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        status: 'unhealthy',
        db: 'disconnected',
        error: err instanceof Error ? err.message : 'Database check failed',
      });
    }
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/conversations', conversationsRouter);
  app.use('/api/v1/messages', messagesRouter);
  app.use('/api/v1/tasks', tasksRouter);
  app.use('/api/v1/uploads', uploadsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
