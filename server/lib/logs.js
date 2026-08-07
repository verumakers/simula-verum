// Entradas do histórico exibido no fim de cada post.
//
// O servidor guarda a data em ISO e a frase já pronta ("Criado", "Editado",
// "Sorteio refeito", ...). O cliente junta as duas coisas e mostra
// "Criado no dia 06/08/2025 às 14:32", usando o fuso do navegador.

import { newId } from '../db.js';

export function logEntry(text, at = new Date()) {
  return { id: newId('log'), text, at: at.toISOString() };
}

/** Acrescenta uma entrada ao histórico do post e devolve a entrada criada. */
export function addLog(post, text, at = new Date()) {
  const entry = logEntry(text, at);
  post.log.push(entry);
  post.updatedAt = entry.at;
  return entry;
}
