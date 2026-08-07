// Teste de ponta a ponta pela API HTTP, com um servidor de verdade.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { usarBancoTemporario } from './helpers.js';

const banco = usarBancoTemporario('api');

let servidor;
let base;
let token;
let db;

before(async () => {
  db = await import('../server/db.js');
  const { startServer } = await import('../server/index.js');
  servidor = await startServer({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  servidor.close();
  await db.flush();
  banco.limpar();
});

async function chamar(caminho, { method = 'GET', body, admin = false } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (admin) headers.Authorization = `Bearer ${token}`;
  const resposta = await fetch(`${base}${caminho}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const tipo = resposta.headers.get('content-type') || '';
  const dados = tipo.includes('json') ? await resposta.json() : await resposta.text();
  return { status: resposta.status, dados };
}

/* ----------------------------------------------------------- básico --- */

test('a página inicial é servida', async () => {
  const { status, dados } = await chamar('/');
  assert.equal(status, 200);
  assert.match(dados, /Simula Verum/);
});

test('rota de API inexistente responde 404 em JSON', async () => {
  const { status, dados } = await chamar('/api/nao-existe');
  assert.equal(status, 404);
  assert.equal(dados.error, 'Rota não encontrada.');
});

test('o QR code é gerado como SVG', async () => {
  const resposta = await fetch(`${base}/api/qrcode?text=${encodeURIComponent(base)}`);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type'), /svg/);
  assert.match(await resposta.text(), /<svg/);
});

test('o banco de países vem preenchido', async () => {
  const { dados } = await chamar('/api/countries');
  assert.ok(dados.length > 150);
  assert.ok(dados.some((pais) => pais.name === 'Estados Unidos'));
});

/* ------------------------------------------------------------ login --- */

test('senha errada não entra', async () => {
  const { status } = await chamar('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'errada' },
  });
  assert.equal(status, 401);
});

test('login do administrador devolve um token', async () => {
  const { status, dados } = await chamar('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'senha-de-teste' },
  });
  assert.equal(status, 200);
  assert.ok(dados.token);
  token = dados.token;
});

test('criar post sem token é bloqueado', async () => {
  const { status } = await chamar('/api/posts', { method: 'POST', body: { type: 'texto', title: 'x' } });
  assert.equal(status, 401);
});

/* ------------------------------------------------- fluxo da simulação --- */

let simulacao;

test('administrador cria uma simulação', async () => {
  const { status, dados } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: {
      type: 'simulacao',
      title: 'Assembleia Geral',
      body: 'Guia da *simulação*.',
      simulation: {
        assignmentMode: 'sorteio',
        selectedCountryIds: ['c_br', 'c_us', 'c_fr'],
        priorityCountryIds: ['c_us'],
        autoAddCountry: false,
      },
    },
  });
  assert.equal(status, 201);
  assert.equal(dados.simulation.status, 'ativa');
  simulacao = dados;
});

test('alunos entram sem senha e a lista cresce', async () => {
  for (const [indice, nome] of ['Ana Souza', 'Bruno Lima'].entries()) {
    const { status } = await chamar(`/api/posts/${simulacao.id}/join`, {
      method: 'POST',
      body: { name: nome, clientId: `aluno-${indice}` },
    });
    assert.equal(status, 201);
  }
  const { dados } = await chamar(`/api/posts/${simulacao.id}`);
  assert.equal(dados.simulation.participants.length, 2);
});

test('enquanto está ativa, a resposta pública não revela países', async () => {
  const { dados } = await chamar(`/api/posts/${simulacao.id}`);
  assert.ok(dados.simulation.participants.every((p) => p.countryId === null));
});

test('encerrar a sessão exige token de administrador', async () => {
  const { status } = await chamar(`/api/posts/${simulacao.id}/close`, { method: 'POST' });
  assert.equal(status, 401);
});

test('ao encerrar, os países são sorteados e a prioridade sai', async () => {
  const { status } = await chamar(`/api/posts/${simulacao.id}/close`, { method: 'POST', admin: true });
  assert.equal(status, 200);

  const { dados } = await chamar(`/api/posts/${simulacao.id}`);
  const designados = dados.simulation.participants.map((p) => p.countryId);
  assert.equal(designados.filter(Boolean).length, 2);
  assert.ok(designados.includes('c_us'), 'o país marcado como prioridade precisa ter dono');
  assert.ok(dados.log.some((entrada) => entrada.text === 'Sorteio realizado'));
});

test('depois de encerrada, ninguém mais entra', async () => {
  const { status, dados } = await chamar(`/api/posts/${simulacao.id}/join`, {
    method: 'POST',
    body: { name: 'Carla Dias', clientId: 'aluno-9' },
  });
  assert.equal(status, 409);
  assert.match(dados.error, /encerrada/);
});

test('administrador adiciona alguém depois e o país sai automaticamente', async () => {
  const { status, dados } = await chamar(`/api/posts/${simulacao.id}/participants`, {
    method: 'POST',
    admin: true,
    body: { name: 'Carla Dias' },
  });
  assert.equal(status, 201);
  assert.ok(dados.participant.countryId);
});

test('administrador remove um participante', async () => {
  const { dados: post } = await chamar(`/api/posts/${simulacao.id}`);
  const alvo = post.simulation.participants.at(-1);
  const { status } = await chamar(`/api/posts/${simulacao.id}/participants/${alvo.id}`, {
    method: 'DELETE',
    admin: true,
  });
  assert.equal(status, 200);
  const { dados } = await chamar(`/api/posts/${simulacao.id}`);
  assert.equal(dados.simulation.participants.length, 2);
  assert.ok(dados.log.some((e) => e.text.includes('removido(a) pelo administrador')));
});

test('refazer o sorteio mantém um país por participante', async () => {
  const { status } = await chamar(`/api/posts/${simulacao.id}/redraw`, { method: 'POST', admin: true });
  assert.equal(status, 200);
  const { dados } = await chamar(`/api/posts/${simulacao.id}`);
  const designados = dados.simulation.participants.map((p) => p.countryId).filter(Boolean);
  assert.equal(new Set(designados).size, designados.length);
  assert.ok(dados.log.some((e) => e.text === 'Sorteio refeito'));
});

/* ----------------------------------------------- validações de nome --- */

test('nome com números é recusado', async () => {
  const { dados: post } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: { type: 'simulacao', title: 'Outra', simulation: { selectedCountryIds: ['c_br', 'c_us'] } },
  });
  const { status } = await chamar(`/api/posts/${post.id}/join`, {
    method: 'POST',
    body: { name: 'aluno123', clientId: 'x1' },
  });
  assert.equal(status, 400);
});

/* -------------------------------------------------- posts de texto --- */

test('post de texto não aceita entrada de participantes', async () => {
  const { dados: post } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: { type: 'texto', title: 'Aviso importante', body: 'Leiam o material.' },
  });
  assert.ok(!post.simulation);

  const { status, dados } = await chamar(`/api/posts/${post.id}/join`, {
    method: 'POST',
    body: { name: 'Ana', clientId: 'z1' },
  });
  assert.equal(status, 400);
  assert.match(dados.error, /não é uma simulação/);
});

/* ------------------------------------------------- banco de países --- */

test('administrador cria e apaga uma entrada no banco de países', async () => {
  const { status, dados } = await chamar('/api/countries', {
    method: 'POST',
    admin: true,
    body: { name: 'República de Teste', code: 'TST', flag: '🏳️', type: 'pais' },
  });
  assert.equal(status, 201);

  const repetido = await chamar('/api/countries', {
    method: 'POST',
    admin: true,
    body: { name: 'República de Teste' },
  });
  assert.equal(repetido.status, 409);

  const apagado = await chamar(`/api/countries/${dados.id}`, { method: 'DELETE', admin: true });
  assert.equal(apagado.status, 200);
});

test('não dá para apagar um país usado por uma simulação', async () => {
  const { status, dados } = await chamar('/api/countries/c_br', { method: 'DELETE', admin: true });
  assert.equal(status, 409);
  assert.match(dados.error, /simulação/);
});

/* ---------------------------------------------------- notificações --- */

test('a auto-adição de país gera notificação para o administrador', async () => {
  const { dados: post } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: {
      type: 'simulacao',
      title: 'Sala pequena',
      simulation: { selectedCountryIds: ['c_pt'], autoAddCountry: true },
    },
  });

  await chamar(`/api/posts/${post.id}/join`, { method: 'POST', body: { name: 'Ana', clientId: 'n1' } });
  const entrada = await chamar(`/api/posts/${post.id}/join`, {
    method: 'POST',
    body: { name: 'Bruno', clientId: 'n2' },
  });
  assert.equal(entrada.status, 201);
  assert.ok(entrada.dados.autoAdded);

  const { dados: notificacoes } = await chamar('/api/notifications', { admin: true });
  assert.ok(notificacoes.some((n) => n.message.includes('Sala pequena')));
});

test('sem auto-adição, o aluno recebe o código SEM_VAGA', async () => {
  const { dados: post } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: {
      type: 'simulacao',
      title: 'Sala lotada',
      simulation: { selectedCountryIds: ['c_es'], autoAddCountry: false },
    },
  });
  await chamar(`/api/posts/${post.id}/join`, { method: 'POST', body: { name: 'Ana', clientId: 'q1' } });
  const { status, dados } = await chamar(`/api/posts/${post.id}/join`, {
    method: 'POST',
    body: { name: 'Bruno', clientId: 'q2' },
  });
  assert.equal(status, 409);
  assert.equal(dados.code, 'SEM_VAGA');
});

/* ------------------------------------------------- ordem de chegada --- */

test('no modo ordem de chegada o aluno escolhe entre os países disponíveis', async () => {
  const { dados: post } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: {
      type: 'simulacao',
      title: 'Escolha livre',
      simulation: {
        assignmentMode: 'ordem_chegada',
        selectedCountryIds: ['c_br', 'c_us', 'c_fr'],
        priorityCountryIds: [],
      },
    },
  });

  const { dados: opcoes } = await chamar(`/api/posts/${post.id}/choices`);
  assert.equal(opcoes.mode, 'ordem_chegada');
  assert.equal(opcoes.choices.length, 3);

  const entrada = await chamar(`/api/posts/${post.id}/join`, {
    method: 'POST',
    body: { name: 'Ana', clientId: 'o1', countryId: 'c_fr' },
  });
  assert.equal(entrada.status, 201);
  assert.equal(entrada.dados.participant.countryId, 'c_fr');

  const { dados: depois } = await chamar(`/api/posts/${post.id}/choices`);
  assert.ok(!depois.choices.includes('c_fr'));
});


/* ------------------------------------------------------------ anexos --- */

test('upload de imagem devolve o anexo e o arquivo fica acessível', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  const form = new FormData();
  form.append('files', new Blob([png], { type: 'image/png' }), 'mapa.png');

  const resposta = await fetch(`${base}/api/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  assert.equal(resposta.status, 201);
  const { attachments } = await resposta.json();
  assert.equal(attachments.length, 1);
  assert.equal(attachments[0].name, 'mapa.png');

  const arquivo = await fetch(`${base}${attachments[0].url}`);
  assert.equal(arquivo.status, 200);
  assert.match(arquivo.headers.get('content-type'), /image\/png/);
});

test('arquivo que não é imagem é recusado, sem vazar detalhes internos', async () => {
  const form = new FormData();
  form.append('files', new Blob(['texto qualquer'], { type: 'text/plain' }), 'notas.txt');

  const resposta = await fetch(`${base}/api/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  assert.equal(resposta.status, 400);
  const corpo = await resposta.json();
  assert.match(corpo.error, /Formato não aceito/);
  assert.deepEqual(Object.keys(corpo), ['error']);
});

test('anexo inexistente responde 404 em JSON', async () => {
  const resposta = await fetch(`${base}/uploads/nao-existe.png`);
  assert.equal(resposta.status, 404);
  assert.equal((await resposta.json()).error, 'Arquivo não encontrado.');
});

/* --------------------------------------------------------- logout --- */

test('depois do logout o token não vale mais', async () => {
  const saida = await chamar('/api/auth/logout', { method: 'POST', admin: true });
  assert.equal(saida.status, 200);
  const { status } = await chamar('/api/posts', {
    method: 'POST',
    admin: true,
    body: { type: 'texto', title: 'não deveria entrar' },
  });
  assert.equal(status, 401);
});
