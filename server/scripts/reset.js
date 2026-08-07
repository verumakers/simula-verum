// Apaga o banco (posts, sessões, notificações) e recria o banco de países.
// Uso: npm run seed:reset -- --sim   (o --sim cria também posts de exemplo)

import fs from 'node:fs';
import { DB_FILE, load, getDb, save, flush } from '../db.js';
import { createPost, joinSimulation } from '../lib/posts.js';

if (fs.existsSync(DB_FILE)) fs.rmSync(DB_FILE);
load();

if (process.argv.includes('--sim')) {
  const db = getDb();
  const ids = ['c_br', 'c_us', 'c_fr', 'c_cn', 'c_ru', 'c_de', 'c_jp', 'c_in'].filter((id) =>
    db.countries.some((c) => c.id === id),
  );

  createPost({
    type: 'texto',
    title: 'Bem-vindos ao Simula Verum',
    body:
      'Este é um post de *Texto*: serve para **avisos**, notícias e materiais de apoio.\n\n' +
      'Formatação disponível: *negrito*, **itálico**, _sublinhado_ e links como https://www.un.org.',
  });

  const sim = createPost({
    type: 'simulacao',
    title: 'Conselho de Segurança da ONU — Crise Hídrica',
    body: 'Leia o guia antes da sessão. O sorteio dos países acontece no encerramento.',
    simulation: {
      assignmentMode: 'sorteio',
      selectedCountryIds: ids,
      priorityCountryIds: ids.slice(0, 2),
      autoAddCountry: true,
    },
  });

  for (const [i, name] of ['Ana Souza', 'Bruno Lima', 'Carla Dias'].entries()) {
    joinSimulation(sim.id, { name, clientId: `demo-${i}` });
  }
  save();
  console.log('Banco recriado com posts de exemplo.');
} else {
  console.log('Banco recriado (vazio, apenas o banco de países).');
}

await flush();
