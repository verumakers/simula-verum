// Upload de imagens anexadas aos posts.

import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import { UPLOADS_DIR, getDb, save } from '../db.js';
import { requireAdmin } from '../lib/auth.js';
import { AppError } from '../lib/posts.js';

const router = Router();

const TIPOS_ACEITOS = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10) || '.img';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter(req, file, cb) {
    if (!TIPOS_ACEITOS.has(file.mimetype)) {
      cb(new AppError('Formato não aceito. Envie imagens PNG, JPEG, WEBP, GIF ou AVIF.'));
      return;
    }
    cb(null, true);
  },
});

router.post('/', requireAdmin, upload.array('files', 10), (req, res) => {
  const attachments = (req.files || []).map((file) => ({
    id: `att_${path.parse(file.filename).name}`,
    url: `/uploads/${file.filename}`,
    name: file.originalname,
    mime: file.mimetype,
    size: file.size,
  }));
  res.status(201).json({ attachments });
});

/** Remove arquivos que não estão mais em nenhum post. */
router.post('/limpar', requireAdmin, (req, res) => {
  const emUso = new Set();
  for (const post of getDb().posts) {
    for (const attachment of post.attachments || []) {
      emUso.add(path.basename(attachment.url));
    }
  }
  let removidos = 0;
  for (const file of fs.readdirSync(UPLOADS_DIR)) {
    if (!emUso.has(file)) {
      fs.unlinkSync(path.join(UPLOADS_DIR, file));
      removidos += 1;
    }
  }
  save();
  res.json({ ok: true, removidos });
});

export default router;
