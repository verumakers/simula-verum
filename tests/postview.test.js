// Página do post rodando contra um servidor de verdade: botão flutuante
// "Participar", lista de participantes, espaço extra no fim e histórico.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { usarBancoTemporario } from './helpers.js';

const banco = usarBancoTemporario('postview');

let dom;
let servidor;
let base;
let db;
let renderPost;
let store;
let token;

const esperar = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

before(async () => {
  db = await import('../server/db.js');
  const { startServer } = await import('../server/index.js');
  servidor = await startServer({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${servidor.address().port}`;

  dom = new JSDOM(
    '<!doctype html><html data-theme="branco"><body><div id="app"></div><div id="overlays"></div><div id="toasts"></div></body></html>',
    { url: `${base}/` },
  );
  const { window } = dom;
  global.window = window;
  global.document = window.document;
  global.location = window.location;
  global.localStorage = window.localStorage;
  global.Node = window.Node;
  global.HTMLElement = window.HTMLElement;
  global.WebSocket = class {
    constructor() {
      this.readyState = 0;
    }
    addEventListener() {}
    send() {}
    close() {}
  };

  // fetch nativo do Node, resolvendo os caminhos relativos usados pelo api.js.
  const fetchOriginal = globalThis.fetch;
  global.fetch = (url, opcoes) =>
    fetchOriginal(typeof url === 'string' && url.startsWith('/') ? `${base}${url}` : url, opcoes);

  ({ renderPost } = await import('../public/js/views/post.js'));
  ({ store } = await import('../public/js/store.js'));

  const login = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'senha-de-teste' }),
  });
  token = (await login.json()).token;
});

after(async () => {
  servidor.close();
  dom?.window.close();
  await db.flush();
  banco.limpar();
});

async function criarPost(corpo) {
  const resposta = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  });
  return resposta.json();
}

async function abrirPost(postId) {
  const app = document.getElementById('app');
  app.replaceChildren();
  const limpar = renderPost(app, { postId, navegar: () => {}, voltar: () => {} });
  await esperar(120);
  return { app, limpar };
}

/* --------------------------------------------------------- post texto --- */

test('post de texto mostra título, texto formatado e histórico — sem botão Participar', async () => {
  const post = await criarPost({
    type: 'texto',
    title: 'Aviso: leitura obrigatória',
    body: 'Leiam o *guia* antes da aula. Link: https://www.un.org',
  });

  const { app, limpar } = await abrirPost(post.id);

  assert.equal(app.querySelector('.post__title').textContent, 'Aviso: leitura obrigatória');
  assert.ok(app.querySelector('.richtext strong'), 'o negrito é aplicado');
  assert.ok(app.querySelector('.richtext a[href="https://www.un.org"]'), 'o link vira âncora');
  assert.equal(app.querySelector('.floating-action'), null, 'post de texto não tem botão Participar');
  assert.match(app.querySelector('.log li').textContent, /^Criado no dia \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/);
  limpar?.();
});

/* ----------------------------------------------------- post simulação --- */

test('simulação ativa: botão flutuante Participar e espaço extra no fim', async () => {
  store.setName('Ana Souza');
  const post = await criarPost({
    type: 'simulacao',
    title: 'Assembleia Geral da ONU',
    body: 'Guia da simulação.',
    simulation: { selectedCountryIds: ['c_br', 'c_us', 'c_fr'], priorityCountryIds: ['c_us'] },
  });

  const { app, limpar } = await abrirPost(post.id);

  const flutuante = app.querySelector('.floating-action .btn');
  assert.ok(flutuante, 'o botão flutuante existe');
  assert.equal(flutuante.textContent, 'Participar');
  assert.ok(flutuante.classList.contains('btn--success'), 'o botão é verde');
  assert.ok(app.querySelector('.floating-spacer'), 'há espaço vazio embaixo para o botão não cobrir nada');
  assert.ok(app.querySelector('.pulse'), 'a simulação ativa mostra a bola pulsando');
  limpar?.();
});

test('ao clicar em Participar o nome entra na lista e o botão trava', async () => {
  store.setName('Ana Souza');
  const post = await criarPost({
    type: 'simulacao',
    title: 'Comitê de Direitos Humanos',
    simulation: { selectedCountryIds: ['c_br', 'c_us'] },
  });

  const { app, limpar } = await abrirPost(post.id);
  app.querySelector('.floating-action .btn').click();
  await esperar(150);

  const nomes = [...app.querySelectorAll('.participant__name')].map((el) => el.textContent);
  assert.deepEqual(nomes, ['Ana Souza']);
  assert.match(app.querySelector('.floating-action .btn').textContent, /Você está participando/);
  assert.ok(app.querySelector('.floating-action .btn').disabled);
  limpar?.();
});

test('com a sessão ativa, nenhum país aparece na lista', async () => {
  store.setName('Bruno Lima');
  const post = await criarPost({
    type: 'simulacao',
    title: 'Conselho Econômico',
    simulation: { selectedCountryIds: ['c_br', 'c_us'] },
  });

  const { app, limpar } = await abrirPost(post.id);
  app.querySelector('.floating-action .btn').click();
  await esperar(150);

  assert.match(app.textContent, /aguardando sorteio/);
  assert.equal(app.querySelector('.participant__country:not(.participant__country--vazio)'), null);
  limpar?.();
});

test('encerrada a sessão: sem botão Participar, com países e "Você representa"', async () => {
  store.setName('Carla Dias');
  const post = await criarPost({
    type: 'simulacao',
    title: 'Cúpula do Clima',
    simulation: { selectedCountryIds: ['c_br', 'c_us'] },
  });

  const primeira = await abrirPost(post.id);
  primeira.app.querySelector('.floating-action .btn').click();
  await esperar(150);
  primeira.limpar?.();

  await fetch(`/api/posts/${post.id}/close`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  const { app, limpar } = await abrirPost(post.id);
  assert.equal(app.querySelector('.floating-action .btn'), null, 'o botão some quando a sessão encerra');
  assert.equal(app.querySelector('.pulse'), null, 'a bola vermelha some');
  assert.match(app.textContent, /Você representa/);
  assert.ok(
    app.querySelector('.participant__country:not(.participant__country--vazio)'),
    'o país sorteado aparece na lista',
  );
  assert.ok(
    [...app.querySelectorAll('.log li')].some((li) => /^Sorteio realizado no dia /.test(li.textContent)),
    'o sorteio entra no histórico com data e hora',
  );
  limpar?.();
});

test('o histórico registra edições com data e hora', async () => {
  const post = await criarPost({ type: 'texto', title: 'Antes', body: 'a' });
  await fetch(`/api/posts/${post.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title: 'Depois', body: 'b' }),
  });

  const { app, limpar } = await abrirPost(post.id);
  const linhas = [...app.querySelectorAll('.log li')].map((li) => li.textContent);
  assert.equal(linhas.length, 2);
  assert.match(linhas[0], /^Criado no dia /);
  assert.match(linhas[1], /^Editado \(título, texto\) no dia \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/);
  limpar?.();
});

test('o título do post aparece inteiro, sem corte', async () => {
  const titulo =
    'Conselho de Segurança das Nações Unidas — Crise Hídrica no Oriente Médio e seus desdobramentos regionais';
  const post = await criarPost({ type: 'simulacao', title: titulo, simulation: { selectedCountryIds: ['c_br'] } });
  const { app, limpar } = await abrirPost(post.id);
  assert.equal(app.querySelector('.post__title').textContent, titulo);
  limpar?.();
});
