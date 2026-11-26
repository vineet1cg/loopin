import http from 'http';
import { createApp } from './app';
import { config } from './config';
import { prisma } from './lib/prisma';
import { attachSocketServer } from './socket';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);
  attachSocketServer(httpServer);

  httpServer.listen(config.port, '0.0.0.0', () => {
    console.log(`LoopIn API listening on http://0.0.0.0:${config.port} (${config.nodeEnv})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start LoopIn API:', err);
  process.exit(1);
});
