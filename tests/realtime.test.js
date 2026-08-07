// Tempo real: a lista de participantes precisa chegar nas outras abas sem
// recarregar, e as notificações precisam ir só para quem é o destinatário.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { usarBancoTemporario } from './helpers.js';

const banco = usarBancoTemporario('realtime');

let servidor;
let base;
let db;
let token;

before(async () => {
  db = await import('../server/db.js');
  const { startServer } = await import('../server/index.js');
  servidor = await startServer({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${servidor.address().port}`;

  const resposta = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'senha-de-teste' }),
  });
  token = (await resposta.json()).token;
});

after(async () => {
  servidor.close();
  await db.flush();
  banco.limpar();
});

/** Abre uma conexão já apresentada ao servidor. */
function conectar({ clientId = null, adminToken = null } = {}) {
  return new Promise((resolve) => {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/ws`);
    const recebidas = [];
    socket.on('message', (raw) => recebidas.push(JSON.parse(raw.toString())));
    socket.on('open', () => {
      socket.send(JSON.stringify({ type: 'hello', clientId, adminToken }));
      setTimeout(() => resolve({ socket, recebidas }), 40);
    });
  });
}

const esperar = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

async function criarSimulacao(corpo) {
  const resposta = await fetch(`${base}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  });
  return resposta.json();
}

test('a entrada de um aluno avisa as outras abas', async () => {
  const aba = await conectar({ clientId: 'observador' });
  const post = await criarSimulacao({
    type: 'simulacao',
    title: 'Sessão ao vivo',
    simulation: { selectedCountryIds: ['c_br', 'c_us'] },
  });

  await fetch(`${base}/api/posts/${post.id}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ana Souza', clientId: 'aluno-1' }),
  });
  await esperar();

  assert.ok(
    aba.recebidas.some((evento) => evento.type === 'post:updated' && evento.postId === post.id),
    'a aba recebe o aviso de atualização do post',
  );
  aba.socket.close();
});

test('a notificação de país extra vai para o aluno certo e para o administrador', async () => {
  const abaAdmin = await conectar({ clientId: 'admin-tab', adminToken: token });
  const abaAluno = await conectar({ clientId: 'aluno-2' });
  const abaOutro = await conectar({ clientId: 'aluno-3' });

  const post = await criarSimulacao({
    type: 'simulacao',
    title: 'Sala apertada',
    simulation: { selectedCountryIds: ['c_pt'], autoAddCountry: true },
  });

  await fetch(`${base}/api/posts/${post.id}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ana', clientId: 'aluno-3' }),
  });
  await fetch(`${base}/api/posts/${post.id}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Bruno', clientId: 'aluno-2' }),
  });
  await esperar();

  const notificacoes = (aba) => aba.recebidas.filter((evento) => evento.type === 'notification');
  assert.equal(notificacoes(abaAdmin).length, 1, 'o administrador recebe uma notificação');
  assert.match(notificacoes(abaAdmin)[0].message, /adicionado/);
  assert.equal(notificacoes(abaAluno).length, 1, 'quem causou a adição é avisado');
  assert.equal(notificacoes(abaOutro).length, 0, 'os outros alunos não recebem nada');

  for (const aba of [abaAdmin, abaAluno, abaOutro]) aba.socket.close();
});

test('uma aba sem token não é tratada como administrador', async () => {
  const aba = await conectar({ clientId: 'curioso', adminToken: 'token-inventado' });

  const post = await criarSimulacao({
    type: 'simulacao',
    title: 'Outra sala apertada',
    simulation: { selectedCountryIds: ['c_es'], autoAddCountry: true },
  });
  for (const [indice, nome] of ['Ana', 'Bruno'].entries()) {
    await fetch(`${base}/api/posts/${post.id}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, clientId: `x-${indice}` }),
    });
  }
  await esperar();

  assert.equal(
    aba.recebidas.filter((evento) => evento.type === 'notification').length,
    0,
    'sem token válido, nada de notificação de administrador',
  );
  aba.socket.close();
});
