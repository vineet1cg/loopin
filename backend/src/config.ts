import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = process.env.JWT_SECRET;
const DEFAULT_DEV_SECRET = 'loopin-dev-secret-change-in-production';

if (
  nodeEnv === 'production' &&
  (!rawJwtSecret || rawJwtSecret.length < 16 || rawJwtSecret === DEFAULT_DEV_SECRET)
) {
  throw new Error(
    'JWT_SECRET must be set to a strong secret (>= 16 characters) in production'
  );
}

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv,
  databaseUrl:
    process.env.DATABASE_URL || 'postgresql://postgres@localhost:5432/loopin?schema=public',
  jwtSecret: rawJwtSecret || DEFAULT_DEV_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  refreshTokenDays: parseInt(process.env.REFRESH_TOKEN_DAYS || '30', 10),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads')),
};
