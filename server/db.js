// Persistência simples em arquivo JSON.
//
// O escopo do projeto é uma turma por vez (dezenas de usuários), então um único
// arquivo JSON lido na memória e gravado de forma atômica é suficiente e evita
// depender de um banco externo. Todas as escritas passam por `save()`, que
// serializa as gravações para não corromper o arquivo.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { seedCountries } from './seed/countries.js';

const DATA_DIR = process.env.SIMULA_DATA_DIR
  ? path.resolve(process.env.SIMULA_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

/** Estrutura de um banco recém-criado. */
function emptyDb() {
  return {
    version: 1,
    admin: null, // { username, salt, hash }
    sessions: {}, // token -> { username, createdAt }
    posts: [],
    countries: seedCountries(),
    notifications: [], // avisos para o administrador
  };
}

let db = null;
let writeChain = Promise.resolve();

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/** Deriva o hash de uma senha com scrypt. */
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

/** Compara uma senha em texto puro com o par salt/hash guardado. */
export function verifyPassword(password, salt, hash) {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

/** Carrega o banco do disco (ou cria um novo já com o administrador padrão). */
export function load() {
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (err) {
      // Nunca sobrescreve silenciosamente: guarda o arquivo quebrado ao lado.
      const backup = `${DB_FILE}.corrompido-${Date.now()}`;
      fs.renameSync(DB_FILE, backup);
      console.error(`[db] db.json inválido (${err.message}). Backup em ${backup}. Criando banco novo.`);
      db = emptyDb();
    }
  } else {
    db = emptyDb();
  }

  // Migrações defensivas: garante que todas as chaves existem.
  const base = emptyDb();
  for (const key of Object.keys(base)) {
    if (db[key] === undefined) db[key] = base[key];
  }

  if (!db.admin) {
    const username = process.env.ADMIN_USER || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'simulaverum';
    db.admin = { username, ...hashPassword(password) };
    console.log(`[db] Administrador criado -> usuário: "${username}", senha: "${password}"`);
    console.log('[db] Troque a senha em Administrador -> Configurações, ou use ADMIN_USER/ADMIN_PASSWORD.');
  }

  saveSync();
  return db;
}

/** Retorna o banco em memória, carregando na primeira chamada. */
export function getDb() {
  if (!db) load();
  return db;
}

function saveSync() {
  ensureDirs();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

/** Grava o banco no disco de forma atômica e serializada. */
export function save() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain
    .then(async () => {
      ensureDirs();
      const tmp = `${DB_FILE}.tmp`;
      await fsp.writeFile(tmp, snapshot);
      await fsp.rename(tmp, DB_FILE);
    })
    .catch((err) => console.error('[db] falha ao gravar:', err));
  return writeChain;
}

/** Espera todas as gravações pendentes terminarem (usado em testes/shutdown). */
export function flush() {
  return writeChain;
}

/** Identificador curto e único. */
export function newId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export { DATA_DIR, DB_FILE };
