import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { serializeUser } from '../lib/serializers';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const users = await prisma.user.findMany({
      where: {
        id: { not: req.userId! },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 50,
    });

    res.json({ users: users.map(serializeUser) });
  } catch (err) {
    next(err);
  }
});
