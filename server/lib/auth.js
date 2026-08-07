// Autenticação do administrador.
//
// Alunos não têm conta: o nome fica só no navegador. O único login com senha é
// o do administrador, guardado no db.json com scrypt + salt.

import crypto from 'node:crypto';
import { getDb, save, hashPassword, verifyPassword } from '../db.js';
import { AppError } from './posts.js';

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 horas

function purgeExpired(db) {
  const limit = Date.now() - SESSION_TTL_MS;
  let changed = false;
  for (const [token, session] of Object.entries(db.sessions)) {
    if (new Date(session.createdAt).getTime() < limit) {
      delete db.sessions[token];
      changed = true;
    }
  }
  return changed;
}

/** Confere usuário e senha e devolve um token de sessão. */
export function login(username, password) {
  const db = getDb();
  const admin = db.admin;
  const userOk =
    typeof username === 'string' &&
    username.trim().toLowerCase() === admin.username.toLowerCase();
  const passOk = userOk && verifyPassword(String(password || ''), admin.salt, admin.hash);
  if (!passOk) throw new AppError('Usuário ou senha incorretos.', 401);

  purgeExpired(db);
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { username: admin.username, createdAt: new Date().toISOString() };
  save();
  return { token, username: admin.username };
}

export function logout(token) {
  const db = getDb();
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    save();
  }
}

/** Token válido? */
export function isValidToken(token) {
  if (!token) return false;
  const db = getDb();
  const session = db.sessions[token];
  if (!session) return false;
  if (Date.now() - new Date(session.createdAt).getTime() > SESSION_TTL_MS) {
    delete db.sessions[token];
    save();
    return false;
  }
  return true;
}

export function tokenFromRequest(req) {
  const header = req.get('authorization') || '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return req.get('x-admin-token') || null;
}

/** Middleware: bloqueia rotas de administrador. */
export function requireAdmin(req, res, next) {
  const token = tokenFromRequest(req);
  if (!isValidToken(token)) {
    return res.status(401).json({ error: 'Acesso restrito ao administrador.' });
  }
  req.adminToken = token;
  return next();
}

/** Troca a senha do administrador (exige a senha atual). */
export function changePassword({ currentPassword, newPassword }) {
  const db = getDb();
  if (!verifyPassword(String(currentPassword || ''), db.admin.salt, db.admin.hash)) {
    throw new AppError('Senha atual incorreta.', 401);
  }
  if (String(newPassword || '').length < 6) {
    throw new AppError('A nova senha precisa ter pelo menos 6 caracteres.');
  }
  Object.assign(db.admin, hashPassword(String(newPassword)));
  // Invalida todas as sessões abertas.
  db.sessions = {};
  save();
}
