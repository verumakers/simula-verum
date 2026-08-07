import { Router } from 'express';
import { login, logout, isValidToken, tokenFromRequest, requireAdmin, changePassword } from '../lib/auth.js';

const router = Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const session = login(username, password);
  res.json(session);
});

router.post('/logout', (req, res) => {
  logout(tokenFromRequest(req));
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ isAdmin: isValidToken(tokenFromRequest(req)) });
});

router.post('/password', requireAdmin, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  changePassword({ currentPassword, newPassword });
  res.json({ ok: true, message: 'Senha alterada. Faça login novamente.' });
});

export default router;
