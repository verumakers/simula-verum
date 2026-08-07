// Rotas de apoio: QR code da página inicial e notificações do administrador.

import { Router } from 'express';
import QRCode from 'qrcode';
import { getDb, save } from '../db.js';
import { requireAdmin } from '../lib/auth.js';

const router = Router();

/** SVG do QR code com o link completo do site. */
router.get('/qrcode', async (req, res, next) => {
  try {
    const fallback = `${req.protocol}://${req.get('host')}/`;
    const text = String(req.query.text || fallback).slice(0, 512);
    const svg = await QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#ffffff' },
    });
    res.type('image/svg+xml').set('Cache-Control', 'no-store').send(svg);
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', requireAdmin, (req, res) => {
  res.json(getDb().notifications);
});

router.post('/notifications/read', requireAdmin, (req, res) => {
  const db = getDb();
  const ids = Array.isArray(req.body?.ids) ? new Set(req.body.ids) : null;
  for (const notification of db.notifications) {
    if (!ids || ids.has(notification.id)) notification.read = true;
  }
  save();
  res.json({ ok: true });
});

router.delete('/notifications', requireAdmin, (req, res) => {
  const db = getDb();
  db.notifications = [];
  save();
  res.json({ ok: true });
});

router.get('/health', (req, res) => {
  const db = getDb();
  res.json({ ok: true, posts: db.posts.length, countries: db.countries.length });
});

export default router;
