// Banco de países / estados / organizações — editável pelo administrador.

import { Router } from 'express';
import { getDb, save, newId } from '../db.js';
import { requireAdmin } from '../lib/auth.js';
import { AppError } from '../lib/posts.js';
import { COUNTRY_TYPES } from '../seed/countries.js';
import { broadcast } from '../lib/realtime.js';

const router = Router();

const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR');

router.get('/', (req, res) => {
  res.json([...getDb().countries].sort(byName));
});

router.post('/', requireAdmin, (req, res) => {
  const db = getDb();
  const name = String(req.body?.name || '').trim();
  if (!name) throw new AppError('O nome é obrigatório.');
  if (db.countries.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new AppError('Já existe uma entrada com esse nome.', 409);
  }
  const type = COUNTRY_TYPES.includes(req.body?.type) ? req.body.type : 'pais';
  const country = {
    id: newId('c'),
    name,
    code: String(req.body?.code || '').trim().toUpperCase().slice(0, 12) || null,
    flag: String(req.body?.flag || '').trim().slice(0, 8) || '🏳️',
    type,
  };
  db.countries.push(country);
  save();
  broadcast({ type: 'countries:changed' });
  res.status(201).json(country);
});

router.patch('/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const country = db.countries.find((c) => c.id === req.params.id);
  if (!country) throw new AppError('Entrada não encontrada.', 404);

  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) throw new AppError('O nome é obrigatório.');
    const clash = db.countries.some(
      (c) => c.id !== country.id && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) throw new AppError('Já existe uma entrada com esse nome.', 409);
    country.name = name;
  }
  if (req.body?.code !== undefined) {
    country.code = String(req.body.code).trim().toUpperCase().slice(0, 12) || null;
  }
  if (req.body?.flag !== undefined) country.flag = String(req.body.flag).trim().slice(0, 8) || '🏳️';
  if (req.body?.type !== undefined && COUNTRY_TYPES.includes(req.body.type)) {
    country.type = req.body.type;
  }
  save();
  broadcast({ type: 'countries:changed' });
  res.json(country);
});

router.delete('/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const index = db.countries.findIndex((c) => c.id === req.params.id);
  if (index === -1) throw new AppError('Entrada não encontrada.', 404);

  const emUso = db.posts.filter(
    (p) => p.type === 'simulacao' && p.simulation.selectedCountryIds.includes(req.params.id),
  );
  if (emUso.length) {
    throw new AppError(
      `Não é possível excluir: usado em ${emUso.length} simulação(ões) ("${emUso[0].title}").`,
      409,
    );
  }

  db.countries.splice(index, 1);
  save();
  broadcast({ type: 'countries:changed' });
  res.json({ ok: true });
});

export default router;
