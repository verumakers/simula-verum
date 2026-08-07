// Telas do administrador contra um servidor de verdade: lista de posts,
// criação, edição, gestão de participantes e banco de países.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { usarBancoTemporario } from './helpers.js';

const banco = usarBancoTemporario('admin');

let dom;
let servidor;
let base;
let db;
let store;
let renderAdminList;
let renderAdminPost;
let renderAdminCreate;
let renderAdminCountries;

const esperar = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

/** Busca o post como administrador — a visão pública esconde os países
 *  enquanto a sessão está ativa no modo sorteio. */
const buscarPost = async (id) =>
  (await fetch(`/api/posts/${id}`, { headers: { Authorization: `Bearer ${store.adminToken}` } })).json();
const app = () => document.getElementById('app');
const textoDe = (elemento) => elemento.textContent.replace(/\s+/g, ' ');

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
  const fetchOriginal = globalThis.fetch;
  global.fetch = (url, opcoes) =>
    fetchOriginal(typeof url === 'string' && url.startsWith('/') ? `${base}${url}` : url, opcoes);

  ({ store } = await import('../public/js/store.js'));
  ({ renderAdminList } = await import('../public/js/views/adminList.js'));
  ({ renderAdminPost } = await import('../public/js/views/adminPost.js'));
  ({ renderAdminCreate } = await import('../public/js/views/adminCreate.js'));
  ({ renderAdminCountries } = await import('../public/js/views/adminCountries.js'));

  const resposta = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'senha-de-teste' }),
  });
  const sessao = await resposta.json();
  store.setAdmin(sessao.token, sessao.username);
});

after(async () => {
  servidor.close();
  dom?.window.close();
  await db.flush();
  banco.limpar();
});

function limparTela() {
  app().replaceChildren();
  document.getElementById('overlays').replaceChildren();
}

/** Aciona o botão cujo texto contém `rotulo`. */
function clicar(raiz, rotulo) {
  const alvo = [...raiz.querySelectorAll('button')].find((botao) => textoDe(botao).includes(rotulo));
  assert.ok(alvo, `botão "${rotulo}" não encontrado`);
  alvo.click();
  return alvo;
}

/* ----------------------------------------------------------- criação --- */

let simulacaoId;

test('criar post: primeiro escolhe o tipo, depois preenche o formulário', async () => {
  limparTela();
  const destinos = [];
  renderAdminCreate(app(), { navegar: (hash) => destinos.push(hash), voltar: () => {} });
  await esperar(50);

  assert.match(textoDe(app()), /Que tipo de post você quer criar\?/);
  assert.match(textoDe(app()), /Texto/);
  assert.match(textoDe(app()), /Simulação/);

  clicar(app(), 'Simulação');
  await esperar(250);

  app().querySelector('input[type="text"]').value = 'Assembleia Geral 2026';
  app().querySelector('textarea').value = 'Guia da *simulação*.';

  // Seleciona três países e marca um como prioridade. A lista se redesenha a
  // cada clique (os marcados sobem para o topo), então é preciso consultá-la de
  // novo antes de cada interação.
  for (const nome of ['Brasil', 'Estados Unidos', 'França']) {
    const item = [...app().querySelectorAll('.picker__item')].find(
      (linha) => linha.querySelector('.picker__name')?.textContent === nome,
    );
    assert.ok(item, `país "${nome}" não encontrado na lista`);
    item.querySelector('input[type="checkbox"]').click();
    await esperar(10);
  }
  const prioridade = [...app().querySelectorAll('.picker__item')].find(
    (linha) => linha.querySelector('.picker__name')?.textContent === 'Estados Unidos',
  );
  prioridade.querySelector('.star').click();
  await esperar(20);

  clicar(app(), 'Publicar');
  await esperar(250);

  assert.equal(destinos.length, 1);
  assert.match(destinos[0], /^#\/post\/post_/);
  simulacaoId = destinos[0].split('/').pop();

  const post = await buscarPost(simulacaoId);
  assert.equal(post.title, 'Assembleia Geral 2026');
  assert.equal(post.simulation.selectedCountryIds.length, 3);
  assert.equal(post.simulation.priorityCountryIds.length, 1);
});

/* -------------------------------------------------------- lista/edição --- */

test('a lista de edição mostra os posts com botões de editar e excluir', async () => {
  limparTela();
  const destinos = [];
  renderAdminList(app(), { navegar: (hash) => destinos.push(hash), voltar: () => {} });
  await esperar();

  const linhas = app().querySelectorAll('.admin-row');
  assert.equal(linhas.length, 1);
  assert.match(textoDe(linhas[0]), /Assembleia Geral 2026/);
  assert.match(textoDe(linhas[0]), /Ativa · 0 inscrito\(s\) · 3 país\(es\)/);
  assert.ok(linhas[0].querySelector('button[aria-label^="Excluir"]'));

  linhas[0].querySelector('.admin-row__main').click();
  assert.deepEqual(destinos, [`#/admin/post/${simulacaoId}`]);
});

test('editor de post: salvar o título grava a mudança no histórico', async () => {
  limparTela();
  renderAdminPost(app(), { postId: simulacaoId, navegar: () => {}, voltar: () => {} });
  await esperar(250);

  const titulo = app().querySelector('input[type="text"]');
  assert.equal(titulo.value, 'Assembleia Geral 2026');
  titulo.value = 'Assembleia Geral 2026 — sessão de abertura';

  clicar(app(), 'Salvar alterações');
  await esperar(250);

  const post = await buscarPost(simulacaoId);
  assert.equal(post.title, 'Assembleia Geral 2026 — sessão de abertura');
  assert.match(post.log.at(-1).text, /^Editado \(título\)/);
  assert.match(textoDe(app()), /Editado \(título\) no dia/);
});

test('editor: adicionar pessoa sorteia um país e a linha aparece na lista', async () => {
  limparTela();
  renderAdminPost(app(), { postId: simulacaoId, navegar: () => {}, voltar: () => {} });
  await esperar(250);

  clicar(app(), 'Adicionar pessoa');
  await esperar(60);

  const modal = document.querySelector('.modal');
  assert.ok(modal, 'o modal de nome abre');
  modal.querySelector('input[type="text"]').value = 'Ana Souza';
  modal.querySelector('button[type="submit"]').click();
  await esperar(250);

  const post = await buscarPost(simulacaoId);
  assert.equal(post.simulation.participants.length, 1);
  assert.equal(post.simulation.participants[0].name, 'Ana Souza');

  const linha = app().querySelector('.participant');
  assert.match(textoDe(linha), /Ana Souza/);
  assert.ok(linha.querySelector('select'), 'dá para trocar o país pela lista');
  assert.ok(linha.querySelector('button[aria-label^="Remover"]'), 'há um X para remover');
});

test('editor: trocar o país de um participante entra no histórico', async () => {
  limparTela();
  renderAdminPost(app(), { postId: simulacaoId, navegar: () => {}, voltar: () => {} });
  await esperar(250);

  const select = app().querySelector('.participant select');
  const outro = [...select.options].find((opcao) => opcao.value && !opcao.selected);
  select.value = outro.value;
  select.dispatchEvent(new dom.window.Event('change'));
  await esperar(250);

  const post = await buscarPost(simulacaoId);
  assert.equal(post.simulation.participants[0].countryId, outro.value);
  assert.match(post.log.at(-1).text, /passou a representar/);
});

test('editor: encerrar a sessão e refazer o sorteio', async () => {
  limparTela();
  renderAdminPost(app(), { postId: simulacaoId, navegar: () => {}, voltar: () => {} });
  await esperar(250);

  clicar(app(), 'Encerrar sessão e sortear');
  await esperar(60);
  clicar(document.querySelector('.modal'), 'Encerrar');
  await esperar(300);

  let post = await buscarPost(simulacaoId);
  assert.equal(post.simulation.status, 'encerrada');

  clicar(app(), 'Refazer sorteio');
  await esperar(60);
  clicar(document.querySelector('.modal'), 'Refazer sorteio');
  await esperar(300);

  post = await buscarPost(simulacaoId);
  assert.equal(post.log.at(-1).text, 'Sorteio refeito');
  assert.ok(post.simulation.participants[0].countryId, 'o participante continua com país');
});

test('editor: remover participante tira o nome da lista', async () => {
  limparTela();
  renderAdminPost(app(), { postId: simulacaoId, navegar: () => {}, voltar: () => {} });
  await esperar(250);

  app().querySelector('.participant button[aria-label^="Remover"]').click();
  await esperar(60);
  clicar(document.querySelector('.modal'), 'Remover');
  await esperar(300);

  const post = await buscarPost(simulacaoId);
  assert.equal(post.simulation.participants.length, 0);
  assert.match(post.log.at(-1).text, /removido\(a\) pelo administrador/);
});

/* ------------------------------------------------------ banco de países --- */

test('banco de países: lista, filtra e cria uma entrada nova', async () => {
  limparTela();
  renderAdminCountries(app(), { navegar: () => {}, voltar: () => {} });
  await esperar(250);

  assert.match(textoDe(app()), /202 entradas no banco/);

  const busca = app().querySelector('input[type="search"]');
  busca.value = 'brasil';
  busca.dispatchEvent(new dom.window.Event('input'));
  await esperar(30);
  assert.equal(app().querySelectorAll('.picker__item').length, 1);

  clicar(app(), 'Novo');
  await esperar(60);
  const modal = document.querySelector('.modal');
  const campos = modal.querySelectorAll('input[type="text"]');
  campos[0].value = 'Comitê de Imprensa';
  campos[1].value = 'PRESS';
  campos[2].value = '📰';
  modal.querySelector('select').value = 'organizacao';
  modal.querySelector('button[type="submit"]').click();
  await esperar(300);

  const paises = await (await fetch('/api/countries')).json();
  assert.ok(paises.some((pais) => pais.name === 'Comitê de Imprensa' && pais.type === 'organizacao'));
});

/* ------------------------------------------------------------- exclusão --- */

test('excluir um post pela lista de edição', async () => {
  limparTela();
  renderAdminList(app(), { navegar: () => {}, voltar: () => {} });
  await esperar(250);

  app().querySelector('button[aria-label^="Excluir"]').click();
  await esperar(60);
  clicar(document.querySelector('.modal'), 'Excluir');
  await esperar(300);

  const posts = await (await fetch('/api/posts')).json();
  assert.equal(posts.length, 0);
});
