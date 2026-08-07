// Regras de negócio dos posts (Texto e Simulação).
//
// Este módulo concentra tudo que altera um post, para que as rotas HTTP fiquem
// finas e o histórico ("log") seja sempre gravado junto com a alteração.

import { getDb, save, newId } from '../db.js';
import { addLog } from './logs.js';
import { drawCountries, pickCountryForNewParticipant, availableChoices, pickRandom } from './draw.js';

export const POST_TYPES = ['texto', 'simulacao'];
export const ASSIGNMENT_MODES = ['sorteio', 'ordem_chegada'];

export class AppError extends Error {
  constructor(message, status = 400, extra = {}) {
    super(message);
    this.status = status;
    Object.assign(this, extra);
  }
}

/** Normaliza um nome para comparações (sem acento, sem caixa, sem espaço extra). */
export function normalizeName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Nome de aluno válido: apenas letras (com acento), espaços, hífen e apóstrofo. */
export function isValidStudentName(name) {
  const value = String(name || '').trim();
  if (value.length < 3 || value.length > 60) return false;
  return /^[\p{L}][\p{L}\s'-]*$/u.test(value);
}

/**
 * Normaliza espaços e tamanho. Caracteres inválidos NÃO são removidos em
 * silêncio: `isValidStudentName` recusa o nome, para o erro ficar visível em vez
 * de o aluno entrar com um nome diferente do que digitou.
 */
export function sanitizeName(name) {
  return String(name || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function findPost(id) {
  const post = getDb().posts.find((p) => p.id === id);
  if (!post) throw new AppError('Post não encontrado.', 404);
  return post;
}

/** Lista de posts ordenada do mais recente para o mais antigo. */
export function listPosts() {
  return [...getDb().posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function defaultSimulation(overrides = {}) {
  return {
    status: 'ativa',
    assignmentMode: 'sorteio',
    selectedCountryIds: [],
    priorityCountryIds: [],
    autoAddCountry: false,
    participants: [],
    drawnAt: null,
    ...overrides,
  };
}

/** Cria um post de Texto ou de Simulação. */
export function createPost({ type, title, body, attachments = [], simulation = {} }) {
  if (!POST_TYPES.includes(type)) throw new AppError('Tipo de post inválido.');
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new AppError('O título é obrigatório.');

  const now = new Date();
  const post = {
    id: newId('post'),
    type,
    title: cleanTitle,
    body: String(body || ''),
    attachments,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    log: [],
  };

  if (type === 'simulacao') {
    post.simulation = defaultSimulation(sanitizeSimulationInput(simulation));
    validateSimulation(post.simulation);
  }

  addLog(post, 'Criado', now);
  getDb().posts.push(post);
  save();
  return post;
}

function sanitizeSimulationInput(input = {}) {
  const out = {};
  if (input.assignmentMode !== undefined) {
    if (!ASSIGNMENT_MODES.includes(input.assignmentMode)) {
      throw new AppError('Modo de designação inválido.');
    }
    out.assignmentMode = input.assignmentMode;
  }
  if (input.selectedCountryIds !== undefined) {
    out.selectedCountryIds = [...new Set(input.selectedCountryIds.map(String))];
  }
  if (input.priorityCountryIds !== undefined) {
    out.priorityCountryIds = [...new Set(input.priorityCountryIds.map(String))];
  }
  if (input.autoAddCountry !== undefined) out.autoAddCountry = Boolean(input.autoAddCountry);
  if (input.status !== undefined) {
    if (!['ativa', 'encerrada'].includes(input.status)) throw new AppError('Status inválido.');
    out.status = input.status;
  }
  return out;
}

function validateSimulation(sim) {
  const known = new Set(getDb().countries.map((c) => c.id));
  const unknown = sim.selectedCountryIds.filter((id) => !known.has(id));
  if (unknown.length) throw new AppError('Há países selecionados que não existem no banco.');
  // Prioridades precisam estar entre os selecionados.
  sim.priorityCountryIds = sim.priorityCountryIds.filter((id) => sim.selectedCountryIds.includes(id));
  if (sim.selectedCountryIds.length < sim.participants.length) {
    throw new AppError(
      `São necessários pelo menos ${sim.participants.length} países selecionados ` +
        `(há ${sim.participants.length} participantes).`,
    );
  }
}

/**
 * Edição pelo administrador. Cada campo alterado vira uma linha no histórico.
 */
export function updatePost(id, patch) {
  const post = findPost(id);
  const changes = [];

  if (patch.title !== undefined) {
    const title = String(patch.title).trim();
    if (!title) throw new AppError('O título é obrigatório.');
    if (title !== post.title) {
      post.title = title;
      changes.push('título');
    }
  }
  if (patch.body !== undefined && String(patch.body) !== post.body) {
    post.body = String(patch.body);
    changes.push('texto');
  }
  if (patch.attachments !== undefined) {
    const before = post.attachments.map((a) => a.id).join(',');
    post.attachments = patch.attachments;
    if (before !== post.attachments.map((a) => a.id).join(',')) changes.push('anexos');
  }

  if (post.type === 'simulacao' && patch.simulation) {
    const sim = post.simulation;
    const input = sanitizeSimulationInput(patch.simulation);
    const beforeSelected = sim.selectedCountryIds.join(',');
    const beforePriority = sim.priorityCountryIds.join(',');
    const beforeMode = sim.assignmentMode;
    const beforeAutoAdd = sim.autoAddCountry;

    Object.assign(sim, input);
    validateSimulation(sim);

    if (sim.selectedCountryIds.join(',') !== beforeSelected) changes.push('países selecionados');
    if (sim.priorityCountryIds.join(',') !== beforePriority) changes.push('prioridades');
    if (sim.assignmentMode !== beforeMode) {
      changes.push(sim.assignmentMode === 'sorteio' ? 'modo sorteio' : 'modo ordem de chegada');
    }
    if (sim.autoAddCountry !== beforeAutoAdd) {
      changes.push(sim.autoAddCountry ? 'entrada automática de países ligada' : 'entrada automática de países desligada');
    }

    // Se um país designado deixou de estar selecionado, o participante fica sem país.
    const selected = new Set(sim.selectedCountryIds);
    for (const participant of sim.participants) {
      if (participant.countryId && !selected.has(participant.countryId)) {
        participant.countryId = null;
      }
    }
  }

  if (changes.length) {
    addLog(post, `Editado (${changes.join(', ')})`);
  } else {
    addLog(post, 'Editado');
  }
  save();
  return post;
}

export function deletePost(id) {
  const db = getDb();
  const index = db.posts.findIndex((p) => p.id === id);
  if (index === -1) throw new AppError('Post não encontrado.', 404);
  const [removed] = db.posts.splice(index, 1);
  save();
  return removed;
}

function requireSimulation(post) {
  if (post.type !== 'simulacao') throw new AppError('Este post não é uma simulação.');
  return post.simulation;
}

function assignedIds(sim) {
  return sim.participants.map((p) => p.countryId).filter(Boolean);
}

/**
 * Entrada de um aluno na simulação.
 *
 * Se não houver mais país livre e a opção `autoAddCountry` estiver ligada, um
 * país aleatório do banco entra na lista de selecionados e é designado ao novo
 * participante — avisando o aluno e o administrador. Com a opção desligada, a
 * entrada é recusada com a orientação de procurar o administrador.
 */
export function joinSimulation(postId, { name, clientId, countryId = null }) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  if (sim.status !== 'ativa') throw new AppError('Esta simulação já foi encerrada.', 409);

  const cleanName = sanitizeName(name);
  if (!isValidStudentName(cleanName)) throw new AppError('Nome inválido.');

  const existing = sim.participants.find(
    (p) => p.clientId === clientId || normalizeName(p.name) === normalizeName(cleanName),
  );
  if (existing) throw new AppError('Você (ou alguém com esse nome) já está participando.', 409);

  const notifications = [];

  // Nada é gravado antes de a entrada estar toda validada: se a escolha de país
  // for recusada mais abaixo, a simulação não pode ficar com um país a mais.
  let autoAdded = null;
  const lotado = sim.participants.length >= sim.selectedCountryIds.length;

  if (lotado) {
    if (!sim.autoAddCountry) {
      throw new AppError(
        'Todos os países desta simulação já estão ocupados. Entre em contato com o administrador ' +
          'para que um novo país seja adicionado manualmente.',
        409,
        { code: 'SEM_VAGA' },
      );
    }
    autoAdded = sortearPaisForaDaSelecao(sim);
    if (!autoAdded) {
      throw new AppError(
        'Não há mais países disponíveis no banco para adicionar automaticamente. ' +
          'Entre em contato com o administrador.',
        409,
        { code: 'SEM_PAIS_NO_BANCO' },
      );
    }
  }

  // No modo sorteio o país só é definido no encerramento; na ordem de chegada,
  // sai agora — ou é o país recém-adicionado, ou um dos disponíveis.
  let paisDoParticipante = null;
  if (sim.assignmentMode === 'ordem_chegada') {
    const choices = autoAdded
      ? [autoAdded.id]
      : availableChoices({
          selectedIds: sim.selectedCountryIds,
          priorityIds: sim.priorityCountryIds,
          assignedIds: assignedIds(sim),
        });
    if (countryId) {
      if (!choices.includes(countryId)) {
        throw new AppError('Este país não está disponível para escolha.', 409, {
          code: 'PAIS_INDISPONIVEL',
          choices,
        });
      }
      paisDoParticipante = countryId;
    } else if (autoAdded) {
      paisDoParticipante = autoAdded.id;
    } else {
      throw new AppError('Escolha um país para participar.', 400, { code: 'ESCOLHA_PAIS', choices });
    }
  }

  // Daqui para baixo nada mais falha: é seguro alterar a simulação.
  if (autoAdded) sim.selectedCountryIds.push(autoAdded.id);

  const participant = {
    id: newId('part'),
    name: cleanName,
    clientId: String(clientId || ''),
    joinedAt: new Date().toISOString(),
    countryId: paisDoParticipante,
  };

  sim.participants.push(participant);
  addLog(post, `${participant.name} entrou na simulação`);

  if (autoAdded) {
    addLog(post, `País "${autoAdded.name}" adicionado automaticamente para ${participant.name}`);
    notifications.push({
      audience: 'admin',
      title: 'País adicionado automaticamente',
      message:
        `A simulação "${post.title}" estava lotada. O país "${autoAdded.name}" foi adicionado ` +
        `automaticamente e designado para ${participant.name}.`,
      postId: post.id,
    });
    notifications.push({
      audience: 'participant',
      clientId: participant.clientId,
      title: 'Você entrou com um país extra',
      message:
        `Todos os países já estavam ocupados, então "${autoAdded.name}" foi adicionado ` +
        'automaticamente para você. O administrador foi avisado.',
      postId: post.id,
    });
  }

  save();
  return { post, participant, autoAdded, notifications };
}

/**
 * Sorteia um país do banco que ainda não esteja selecionado nesta simulação.
 * Não altera nada: quem chama decide se inclui na lista.
 */
function sortearPaisForaDaSelecao(sim) {
  const selected = new Set(sim.selectedCountryIds);
  return pickRandom(getDb().countries.filter((c) => !selected.has(c.id)));
}

/** Saída voluntária de um aluno (antes do encerramento). */
export function leaveSimulation(postId, { clientId }) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  if (sim.status !== 'ativa') throw new AppError('Esta simulação já foi encerrada.', 409);
  const index = sim.participants.findIndex((p) => p.clientId === clientId);
  if (index === -1) throw new AppError('Você não está participando desta simulação.', 404);
  const [removed] = sim.participants.splice(index, 1);
  addLog(post, `${removed.name} saiu da simulação`);
  save();
  return { post, removed };
}

/** Administrador adiciona alguém e o sistema designa um país automaticamente. */
export function addParticipant(postId, { name }) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  const cleanName = sanitizeName(name);
  if (!isValidStudentName(cleanName)) throw new AppError('Nome inválido.');
  if (sim.participants.some((p) => normalizeName(p.name) === normalizeName(cleanName))) {
    throw new AppError('Já existe um participante com esse nome.', 409);
  }

  let autoAdded = null;
  if (sim.participants.length >= sim.selectedCountryIds.length) {
    autoAdded = sortearPaisForaDaSelecao(sim);
    if (!autoAdded) throw new AppError('Não há países disponíveis no banco para adicionar.', 409);
    sim.selectedCountryIds.push(autoAdded.id);
  }

  const participant = {
    id: newId('part'),
    name: cleanName,
    clientId: newId('admin-add'),
    joinedAt: new Date().toISOString(),
    countryId: null,
    addedByAdmin: true,
  };

  // Quem entra depois do sorteio (ou no modo ordem de chegada) já recebe país.
  const jaSorteado = sim.status === 'encerrada' || sim.assignmentMode === 'ordem_chegada';
  if (jaSorteado) {
    participant.countryId =
      autoAdded?.id ||
      pickCountryForNewParticipant({
        selectedIds: sim.selectedCountryIds,
        priorityIds: sim.priorityCountryIds,
        assignedIds: assignedIds(sim),
      });
  }

  sim.participants.push(participant);
  const countryName = participant.countryId ? countryLabel(participant.countryId) : null;
  addLog(
    post,
    countryName
      ? `${participant.name} foi adicionado(a) pelo administrador e recebeu ${countryName}`
      : `${participant.name} foi adicionado(a) pelo administrador`,
  );
  if (autoAdded) {
    addLog(post, `País "${autoAdded.name}" adicionado automaticamente para ${participant.name}`);
  }
  save();
  return { post, participant, autoAdded };
}

export function removeParticipant(postId, participantId) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  const index = sim.participants.findIndex((p) => p.id === participantId);
  if (index === -1) throw new AppError('Participante não encontrado.', 404);
  const [removed] = sim.participants.splice(index, 1);
  addLog(post, `${removed.name} foi removido(a) pelo administrador`);
  save();
  return { post, removed };
}

function countryLabel(id) {
  const country = getDb().countries.find((c) => c.id === id);
  return country ? country.name : id;
}

/** Encerra a sessão: no modo sorteio, distribui os países. */
export function closeSimulation(postId) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  if (sim.status === 'encerrada') throw new AppError('Esta simulação já está encerrada.', 409);
  sim.status = 'encerrada';
  addLog(post, 'Sessão encerrada');

  const warnings = [];
  if (sim.assignmentMode === 'sorteio') {
    const result = drawCountries({
      participantIds: sim.participants.map((p) => p.id),
      selectedIds: sim.selectedCountryIds,
      priorityIds: sim.priorityCountryIds,
    });
    applyAssignments(sim, result.assignments);
    warnings.push(...result.warnings);
    sim.drawnAt = new Date().toISOString();
    addLog(post, 'Sorteio realizado');
  }
  save();
  return { post, warnings };
}

/** Reabre uma sessão encerrada (os países sorteados são mantidos). */
export function reopenSimulation(postId) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  if (sim.status === 'ativa') throw new AppError('Esta simulação já está ativa.', 409);
  sim.status = 'ativa';
  addLog(post, 'Sessão reaberta');
  save();
  return post;
}

function applyAssignments(sim, assignments) {
  for (const participant of sim.participants) {
    participant.countryId = assignments[participant.id] || null;
  }
}

/** Refaz o sorteio de países entre os participantes atuais. */
export function redraw(postId) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  if (!sim.participants.length) throw new AppError('Não há participantes para sortear.');
  const result = drawCountries({
    participantIds: sim.participants.map((p) => p.id),
    selectedIds: sim.selectedCountryIds,
    priorityIds: sim.priorityCountryIds,
  });
  applyAssignments(sim, result.assignments);
  sim.drawnAt = new Date().toISOString();
  addLog(post, 'Sorteio refeito');
  save();
  return { post, warnings: result.warnings };
}

/** Troca o país de um participante específico (edição manual do administrador). */
export function setParticipantCountry(postId, participantId, countryId) {
  const post = findPost(postId);
  const sim = requireSimulation(post);
  const participant = sim.participants.find((p) => p.id === participantId);
  if (!participant) throw new AppError('Participante não encontrado.', 404);

  if (countryId) {
    if (!sim.selectedCountryIds.includes(countryId)) {
      throw new AppError('Este país não está entre os selecionados para a simulação.');
    }
    const taken = sim.participants.find((p) => p.id !== participantId && p.countryId === countryId);
    if (taken) throw new AppError(`Este país já está com ${taken.name}.`, 409);
  }

  participant.countryId = countryId || null;
  addLog(
    post,
    countryId
      ? `${participant.name} passou a representar ${countryLabel(countryId)}`
      : `${participant.name} ficou sem país`,
  );
  save();
  return post;
}

/**
 * Versão do post visível para alunos: enquanto a simulação está ativa e o modo
 * é "sorteio", nenhum país é revelado.
 */
export function publicView(post) {
  if (post.type !== 'simulacao') return post;
  const sim = post.simulation;
  const esconderPaises = sim.status === 'ativa' && sim.assignmentMode === 'sorteio';
  return {
    ...post,
    simulation: {
      ...sim,
      participants: sim.participants.map((p) => ({
        ...p,
        countryId: esconderPaises ? null : p.countryId,
      })),
    },
  };
}

export { availableChoices, assignedIds };
