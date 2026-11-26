import {
  ChangePasswordSchema,
  LoginSchema,
  LogoutSchema,
  RefreshTokenSchema,
  RegisterSchema,
  UpdateProfileSchema,
} from '@loopin/shared';
import { Router } from 'express';
import { config } from '../config';
import {
  generateOpaqueRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from '../lib/auth';
import { prisma } from '../lib/prisma';
import { serializeUser } from '../lib/serializers';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { authRateLimiter } from '../middleware/rateLimit';

const AVATAR_COLORS = ['#0071E3', '#0066CC', '#1D1D1F', '#34C759', '#5856D6', '#AF52DE'];

async function issueTokenPair(user: {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: Date;
}) {
  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  const rawRefresh = generateOpaqueRefreshToken();
  const expiresAt = new Date(
    Date.now() + config.refreshTokenDays * 24 * 60 * 60 * 1000
  );

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashRefreshToken(rawRefresh),
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    user: serializeUser(user),
  };
}

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const data = RegisterSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(data.password);
    const avatarColor = AVATAR_COLORS[data.name.length % AVATAR_COLORS.length];

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        avatarColor,
      },
    });

    const authResponse = await issueTokenPair(user);
    res.status(201).json(authResponse);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const data = LoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password');
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    });

    const authResponse = await issueTokenPair(updated);
    res.json(authResponse);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', authRateLimiter, async (req, res, next) => {
  try {
    const { refreshToken } = RefreshTokenSchema.parse(req.body);
    const tokenHash = hashRefreshToken(refreshToken);

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new AppError(401, 'Invalid refresh token');
    }

    // Token reuse detection: if an already-revoked token is presented, revoke all active tokens for this user
    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppError(401, 'Refresh token was already revoked. Please sign in again.');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new AppError(401, 'Refresh token expired. Please sign in again.');
    }

    // Rotate refresh token atomically to prevent concurrent double-spend races
    const now = new Date();
    const rotated = await prisma.$transaction(async (tx) => {
      const result = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: now },
      });
      if (result.count === 0) {
        await tx.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        return false;
      }
      return true;
    });

    if (!rotated) {
      throw new AppError(401, 'Refresh token was already revoked. Please sign in again.');
    }

    const authResponse = await issueTokenPair(stored.user);
    res.json(authResponse);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = LogoutSchema.parse(req.body || {});
    if (refreshToken && refreshToken.trim().length > 0) {
      const tokenHash = hashRefreshToken(refreshToken);
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout-all', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.refreshToken.updateMany({
      where: { userId: req.userId!, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = ChangePasswordSchema.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.userId! },
    });

    const valid = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Current password is incorrect');
    }

    const nextHash = await hashPassword(data.newPassword);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: nextHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    const authResponse = await issueTokenPair(user);
    res.json(authResponse);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.userId! },
    });
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = UpdateProfileSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      },
    });
    res.json({ user: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});
