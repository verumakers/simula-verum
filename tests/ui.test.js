// Testes da interface do aluno com jsdom: campo de nome, botão "Entrar",
// cartões do feed e o QR code da tela inicial.

import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let dom;
let renderLogin;
let cartao;
let store;

function montarDom() {
  dom = new JSDOM(
    `<!doctype html><html data-theme="branco"><head>
       <meta name="theme-color" content="#ffffff" />
     </head><body>
       <div id="app"></div><div id="overlays"></div><div id="toasts"></div>
     </body></html>`,
    { url: 'http://localhost:3000/' },
  );

  const { window } = dom;
  global.window = window;
  global.document = window.document;
  global.location = window.location;
  global.history = window.history;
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
  if (!globalThis.crypto?.randomUUID) {
    Object.defineProperty(globalThis, 'crypto', {
      value: { randomUUID: () => 'id-de-teste' },
      configurable: true,
    });
  }
  global.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'image/svg+xml' },
    text: async () => '<svg viewBox="0 0 10 10"></svg>',
  });
}

before(async () => {
  montarDom();
  ({ renderLogin } = await import('../public/js/views/login.js'));
  ({ cartao } = await import('../public/js/views/feed.js'));
  ({ store } = await import('../public/js/store.js'));
});

after(() => {
  dom?.window.close();
});

beforeEach(() => {
  document.getElementById('app').replaceChildren();
  document.getElementById('overlays').replaceChildren();
});

function renderizarLogin() {
  const app = document.getElementById('app');
  const navegado = [];
  renderLogin(app, { navegar: (hash) => navegado.push(hash) });
  return {
    app,
    navegado,
    input: app.querySelector('#nome'),
    entrar: [...app.querySelectorAll('button')].find((b) => b.textContent === 'Entrar'),
  };
}

/* -------------------------------------------------------- tela inicial --- */

test('a tela de login tem logotipo, campo de nome e o botão de administrador', () => {
  const { app } = renderizarLogin();
  assert.ok(app.querySelector('img[src="/assets/logo.svg"]'), 'logotipo no topo');
  assert.equal(app.querySelector('#nome').placeholder, 'Insira seu nome');
  assert.ok(
    [...app.querySelectorAll('button')].some((b) => b.textContent === 'Entrar como administrador'),
    'botão de administrador abaixo do campo',
  );
});

test('o botão "Entrar" começa apagado e travado', () => {
  const { entrar } = renderizarLogin();
  assert.ok(entrar.disabled);
  assert.ok(entrar.classList.contains('btn--dimmed'));
});

test('com menos de 3 letras o botão continua travado', () => {
  const { input, entrar } = renderizarLogin();
  input.value = 'An';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.ok(entrar.disabled);
  assert.ok(entrar.classList.contains('btn--dimmed'));
});

test('com 3 letras ou mais o botão fica opaco e clicável', () => {
  const { input, entrar } = renderizarLogin();
  input.value = 'Ana';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.ok(!entrar.disabled);
  assert.ok(!entrar.classList.contains('btn--dimmed'));
});

test('o campo aceita apenas letras', () => {
  const { input } = renderizarLogin();
  input.value = 'Ana123!@#';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.equal(input.value, 'Ana');

  input.value = 'José da Silva-Souza';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.equal(input.value, 'José da Silva-Souza', 'acentos, espaços e hífen continuam valendo');
});

test('clicar em "Entrar" salva o nome e vai para o menu', () => {
  const { input, entrar, navegado } = renderizarLogin();
  input.value = 'Ana Souza';
  input.dispatchEvent(new dom.window.Event('input'));
  entrar.click();
  assert.equal(store.name, 'Ana Souza');
  assert.deepEqual(navegado, ['#/menu']);
  store.logout();
});

test('"Entrar como administrador" abre os campos de usuário e senha', () => {
  const { app } = renderizarLogin();
  [...app.querySelectorAll('button')].find((b) => b.textContent === 'Entrar como administrador').click();
  assert.ok(app.querySelector('input[type="password"]'), 'campo de senha aparece');
});

/* ------------------------------------------------------------- QR code --- */

test('o QR code abre em tela cheia e some ao clicar em qualquer lugar', async () => {
  const { app } = renderizarLogin();
  app.querySelector('button[aria-label^="Mostrar QR code"]').click();
  await new Promise((resolve) => setTimeout(resolve, 10));

  const overlay = document.querySelector('.qr-overlay');
  assert.ok(overlay, 'a camada do QR code aparece');
  assert.match(overlay.textContent, /Aperte em qualquer lugar para sair/);
  assert.ok(overlay.querySelector('svg'), 'o QR code é desenhado');
  assert.match(overlay.querySelector('.qr-overlay__url').textContent, /^http:\/\/localhost:3000\//);

  overlay.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.ok(overlay.classList.contains('closing'), 'sai encolhendo');
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(document.querySelector('.qr-overlay'), null, 'some da tela');
});

/* -------------------------------------------------------- cartões do feed --- */

const postTexto = {
  id: 'p1',
  type: 'texto',
  title: 'Aviso sobre a próxima aula',
  body: 'Leiam o material.',
  createdAt: new Date().toISOString(),
  log: [],
  attachments: [],
};

const postSimulacao = (status, participantes = 3) => ({
  id: 'p2',
  type: 'simulacao',
  title: 'Conselho de Segurança — Crise Hídrica no Oriente Médio e seus desdobramentos',
  body: '',
  createdAt: new Date().toISOString(),
  log: [],
  attachments: [],
  simulation: {
    status,
    assignmentMode: 'sorteio',
    selectedCountryIds: ['c_br'],
    priorityCountryIds: [],
    autoAddCountry: false,
    participants: Array.from({ length: participantes }, (_, i) => ({ id: `x${i}`, name: `Aluno ${i}` })),
  },
});

test('post de Texto usa o cartão esverdeado', () => {
  const el = cartao(postTexto, () => {});
  assert.ok(el.classList.contains('card--texto'));
  assert.equal(el.querySelector('.tag').textContent, 'Texto');
});

test('post de Simulação usa o cartão avermelhado', () => {
  const el = cartao(postSimulacao('ativa'), () => {});
  assert.ok(el.classList.contains('card--simulacao'));
});

test('simulação ativa mostra a bola pulsando; encerrada, não', () => {
  assert.ok(cartao(postSimulacao('ativa'), () => {}).querySelector('.pulse'));
  assert.equal(cartao(postSimulacao('encerrada'), () => {}).querySelector('.pulse'), null);
});

test('o cartão mostra quantas pessoas estão inscritas', () => {
  assert.match(cartao(postSimulacao('ativa', 3), () => {}).textContent, /3 pessoas inscritas/);
  assert.match(cartao(postSimulacao('ativa', 1), () => {}).textContent, /1 pessoa inscrita/);
});

test('o título aparece por completo, sem reticências', () => {
  const post = postSimulacao('ativa');
  const titulo = cartao(post, () => {}).querySelector('.card__title');
  assert.equal(titulo.textContent, post.title);
  assert.ok(!titulo.textContent.includes('…'));
});

test('clicar no cartão abre a página do post', () => {
  const destinos = [];
  cartao(postTexto, (hash) => destinos.push(hash)).click();
  assert.deepEqual(destinos, ['#/post/p1']);
});
