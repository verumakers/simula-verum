// Garante que o main.js (tema + rotas + tempo real) sobe sem erro e que as
// rotas de administrador ficam bloqueadas para quem é aluno.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let dom;

before(async () => {
  dom = new JSDOM(
    `<!doctype html><html data-theme="branco"><head><meta name="theme-color" content="#ffffff" /></head>
     <body><div id="app"></div><div id="overlays"></div><div id="toasts"></div></body></html>`,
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
  global.getComputedStyle = window.getComputedStyle.bind(window);
  global.WebSocket = class {
    constructor() {
      this.readyState = 0;
    }
    addEventListener() {}
    send() {}
    close() {}
  };
  global.fetch = async () => {
    throw new Error('offline no teste');
  };
});

after(() => dom?.window.close());

test('o app sobe na tela de login quando não há nome salvo', async () => {
  await import('../public/js/main.js');
  const app = document.getElementById('app');
  assert.ok(app.querySelector('#nome'), 'o campo de nome está na tela');
  assert.equal(document.body.dataset.screen, 'login', 'a tela de login tem o fundo branco próprio');
});

test('o tema escolhido é aplicado no <html>', async () => {
  const { store } = await import('../public/js/store.js');
  store.setTheme('azul-claro');
  assert.equal(document.documentElement.dataset.theme, 'azul-claro');
  store.setTheme('preto');
  assert.equal(document.documentElement.dataset.theme, 'preto');
  store.setTheme('branco');
});

test('aluno é redirecionado ao tentar abrir uma rota de administrador', async () => {
  const { store } = await import('../public/js/store.js');
  store.setName('Ana Souza');
  location.hash = '#/admin/editar';
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(location.hash, '#/menu', 'a rota volta para o menu');
  assert.match(document.getElementById('toasts').textContent, /só do administrador/);
  store.logout();
});
