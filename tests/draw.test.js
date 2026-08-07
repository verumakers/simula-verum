import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffle, pickRandom, drawCountries, pickCountryForNewParticipant, availableChoices } from '../server/lib/draw.js';
import { randomFixo } from './helpers.js';

test('shuffle mantém os mesmos itens', () => {
  const original = ['a', 'b', 'c', 'd', 'e'];
  const embaralhado = shuffle(original);
  assert.deepEqual([...embaralhado].sort(), [...original].sort());
  assert.deepEqual(original, ['a', 'b', 'c', 'd', 'e'], 'não altera o array recebido');
});

test('pickRandom devolve null para lista vazia', () => {
  assert.equal(pickRandom([]), null);
});

test('sorteio designa um país diferente para cada participante', () => {
  const { assignments, warnings } = drawCountries({
    participantIds: ['p1', 'p2', 'p3'],
    selectedIds: ['c1', 'c2', 'c3', 'c4', 'c5'],
  });
  const paises = Object.values(assignments);
  assert.equal(paises.length, 3);
  assert.equal(new Set(paises).size, 3, 'sem país repetido');
  assert.deepEqual(warnings, []);
});

test('países com prioridade são sempre designados a alguém', () => {
  // 15 países para 10 participantes: sem a regra de prioridade, "c_us" poderia
  // ficar de fora. Repetimos várias vezes por causa da aleatoriedade.
  const selecionados = Array.from({ length: 15 }, (_, i) => `c${i}`);
  for (let tentativa = 0; tentativa < 200; tentativa += 1) {
    const { assignments } = drawCountries({
      participantIds: Array.from({ length: 10 }, (_, i) => `p${i}`),
      selectedIds: selecionados,
      priorityIds: ['c3', 'c7'],
    });
    const designados = new Set(Object.values(assignments));
    assert.ok(designados.has('c3') && designados.has('c7'), 'prioridades precisam sair sorteadas');
  }
});

test('prioridade não cai sempre em quem entrou primeiro', () => {
  const donos = new Set();
  for (let tentativa = 0; tentativa < 200; tentativa += 1) {
    const { assignments } = drawCountries({
      participantIds: ['p1', 'p2', 'p3', 'p4'],
      selectedIds: ['c1', 'c2', 'c3', 'c4'],
      priorityIds: ['c1'],
    });
    donos.add(Object.entries(assignments).find(([, pais]) => pais === 'c1')[0]);
  }
  assert.ok(donos.size > 1, 'o país de prioridade deve variar entre os participantes');
});

test('prioridade fora da lista de selecionados é ignorada', () => {
  const { assignments } = drawCountries({
    participantIds: ['p1'],
    selectedIds: ['c1'],
    priorityIds: ['c9'],
  });
  assert.equal(assignments.p1, 'c1');
});

test('mais participantes do que países gera aviso e deixa gente sem país', () => {
  const { assignments, warnings } = drawCountries({
    participantIds: ['p1', 'p2', 'p3'],
    selectedIds: ['c1', 'c2'],
  });
  assert.equal(Object.keys(assignments).length, 2);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /3 participantes/);
});

test('mais prioridades do que participantes avisa o administrador', () => {
  const { warnings } = drawCountries({
    participantIds: ['p1'],
    selectedIds: ['c1', 'c2', 'c3'],
    priorityIds: ['c1', 'c2'],
  });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /prioridade/);
});

test('sorteio é determinístico com um gerador fixo', () => {
  const entrada = { participantIds: ['p1', 'p2'], selectedIds: ['c1', 'c2', 'c3'] };
  const a = drawCountries(entrada, randomFixo([0, 1, 2, 1]));
  const b = drawCountries(entrada, randomFixo([0, 1, 2, 1]));
  assert.deepEqual(a.assignments, b.assignments);
});

test('novo participante recebe primeiro uma prioridade ainda livre', () => {
  const pais = pickCountryForNewParticipant({
    selectedIds: ['c1', 'c2', 'c3'],
    priorityIds: ['c2'],
    assignedIds: ['c1'],
  });
  assert.equal(pais, 'c2');
});

test('novo participante recebe um país livre qualquer quando não há prioridade pendente', () => {
  const pais = pickCountryForNewParticipant({
    selectedIds: ['c1', 'c2', 'c3'],
    priorityIds: ['c1'],
    assignedIds: ['c1'],
  });
  assert.ok(['c2', 'c3'].includes(pais));
});

test('sem país livre, devolve null', () => {
  assert.equal(pickCountryForNewParticipant({ selectedIds: ['c1'], assignedIds: ['c1'] }), null);
});

test('ordem de chegada oferece as prioridades primeiro', () => {
  const opcoes = availableChoices({
    selectedIds: ['c1', 'c2', 'c3'],
    priorityIds: ['c3'],
    assignedIds: [],
  });
  assert.deepEqual(opcoes, ['c3']);
});

test('ordem de chegada libera o resto quando as prioridades acabam', () => {
  const opcoes = availableChoices({
    selectedIds: ['c1', 'c2', 'c3'],
    priorityIds: ['c3'],
    assignedIds: ['c3'],
  });
  assert.deepEqual(opcoes.sort(), ['c1', 'c2']);
});
