// Lógica de sorteio de países. Funções puras, para serem testáveis isoladamente.
//
// Regras que valem para todos os modos:
//  - O número de países selecionados é sempre >= número de participantes.
//  - Países marcados como "prioridade" precisam ser designados a alguém, em
//    algum momento — o que não significa que sejam sorteados primeiro.

import crypto from 'node:crypto';

/** Inteiro aleatório em [0, max) usando fonte criptográfica. */
export function randomInt(max) {
  if (max <= 0) throw new RangeError('randomInt exige max > 0');
  return crypto.randomInt(max);
}

/** Fisher-Yates. Não altera o array recebido. */
export function shuffle(items, rand = randomInt) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Escolhe um item aleatório de uma lista (ou null se vazia). */
export function pickRandom(items, rand = randomInt) {
  if (!items.length) return null;
  return items[rand(items.length)];
}

/**
 * Sorteia países para os participantes.
 *
 * @param {object} input
 * @param {string[]} input.participantIds  Ids dos participantes, na ordem de chegada.
 * @param {string[]} input.selectedIds     Países escolhidos pelo administrador.
 * @param {string[]} input.priorityIds     Subconjunto que precisa ser designado.
 * @param {(max:number)=>number} [rand]
 * @returns {{ assignments: Record<string,string>, warnings: string[] }}
 */
export function drawCountries({ participantIds, selectedIds, priorityIds = [] }, rand = randomInt) {
  const selected = [...new Set(selectedIds)];
  const selectedSet = new Set(selected);
  // Prioridades que não estão entre os selecionados são ignoradas.
  const priority = [...new Set(priorityIds)].filter((id) => selectedSet.has(id));
  const warnings = [];

  if (participantIds.length > selected.length) {
    warnings.push(
      `Há ${participantIds.length} participantes para apenas ${selected.length} países selecionados; ` +
        'alguns participantes ficarão sem país.',
    );
  }

  // Ordem aleatória dos participantes, para que as prioridades não caiam sempre
  // em quem entrou primeiro.
  const shuffledParticipants = shuffle(participantIds, rand);
  const prioritySet = new Set(priority);
  const others = selected.filter((id) => !prioritySet.has(id));

  const pool = [...shuffle(priority, rand), ...shuffle(others, rand)];

  if (priority.length > participantIds.length) {
    warnings.push(
      `Há ${priority.length} países de prioridade para ${participantIds.length} participantes; ` +
        'nem todas as prioridades puderam ser designadas.',
    );
  }

  const assignments = {};
  shuffledParticipants.forEach((participantId, index) => {
    if (index < pool.length) assignments[participantId] = pool[index];
  });

  return { assignments, warnings };
}

/**
 * Escolhe um país para um participante que entra depois do sorteio (ou no modo
 * "ordem de chegada", quando o administrador adiciona alguém manualmente).
 * Prioriza países de prioridade ainda não designados.
 */
export function pickCountryForNewParticipant(
  { selectedIds, priorityIds = [], assignedIds = [] },
  rand = randomInt,
) {
  const assigned = new Set(assignedIds);
  const selected = [...new Set(selectedIds)].filter((id) => !assigned.has(id));
  const prioritySet = new Set(priorityIds);
  const pendingPriority = selected.filter((id) => prioritySet.has(id));
  if (pendingPriority.length) return pickRandom(pendingPriority, rand);
  return pickRandom(selected, rand);
}

/**
 * Países que um participante pode escolher no modo "ordem de chegada".
 *
 * Nesse modo cada aluno escolhe livremente, e o administrador pode encerrar a
 * sessão com menos participantes do que países. Para que a regra de prioridade
 * ("este país precisa ser designado a alguém") continue valendo, os países de
 * prioridade são oferecidos primeiro: enquanto houver prioridade não escolhida,
 * a lista mostra apenas essas opções. Quando todas forem tomadas, o restante
 * dos países selecionados fica disponível.
 *
 * @param {object} input
 * @param {string[]} input.selectedIds
 * @param {string[]} input.priorityIds
 * @param {string[]} input.assignedIds  Países já escolhidos por outros participantes.
 */
export function availableChoices({ selectedIds, priorityIds = [], assignedIds = [] }) {
  const assigned = new Set(assignedIds);
  const free = [...new Set(selectedIds)].filter((id) => !assigned.has(id));
  const prioritySet = new Set(priorityIds);
  const pendingPriority = free.filter((id) => prioritySet.has(id));
  return pendingPriority.length ? pendingPriority : free;
}
