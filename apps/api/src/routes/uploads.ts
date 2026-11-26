import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { MAX_UPLOAD_BYTES } from '@loopin/shared';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED_MIME_PREFIXES = ['image/', 'audio/'];
const ALLOWED_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
  '.m4a',
  '.aac',
  '.mp3',
  '.wav',
  '.ogg',
  '.webm',
  '.3gp',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(config.uploadDir, { recursive: true });
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : '';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const mimeOk = ALLOWED_MIME_PREFIXES.some((prefix) =>
      file.mimetype.toLowerCase().startsWith(prefix)
    );
    const ext = path.extname(file.originalname || '').toLowerCase();
    const extOk = ALLOWED_EXTS.has(ext);
    if (mimeOk || extOk) {
      cb(null, true);
    } else {
      cb(new AppError(400, 'Only image and audio files are supported'));
    }
  },
});

export const uploadsRouter = Router();

uploadsRouter.post('/', requireAuth, upload.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, 'No file uploaded (expected field "file")');
    }

    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
    });
  } catch (err) {
    next(err);
  }
});
