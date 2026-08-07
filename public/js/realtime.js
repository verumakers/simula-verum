// Conexão WebSocket com reconexão automática.
//
// Serve para a lista de participantes atualizar em tempo real e para as
// notificações chegarem sem recarregar a página.

import { store } from './store.js';

const handlers = new Set();
let socket = null;
let tentativas = 0;
let timer = null;

function url() {
  const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocolo}//${location.host}/ws`;
}

function apresentar() {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(
    JSON.stringify({ type: 'hello', clientId: store.clientId, adminToken: store.adminToken || null }),
  );
}

export function conectar() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  socket = new WebSocket(url());

  socket.addEventListener('open', () => {
    tentativas = 0;
    apresentar();
  });

  socket.addEventListener('message', (event) => {
    let payload;
    try {
      payload = JSON.parse(event.data);
    } catch {
      return;
    }
    for (const handler of handlers) handler(payload);
  });

  socket.addEventListener('close', agendarReconexao);
  socket.addEventListener('error', () => socket?.close());
}

function agendarReconexao() {
  clearTimeout(timer);
  tentativas += 1;
  const espera = Math.min(1000 * 2 ** Math.min(tentativas, 4), 15000);
  timer = setTimeout(conectar, espera);
}

/** Registra um ouvinte de eventos. Devolve a função para cancelar. */
export function ouvir(handler) {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

/** Reapresenta a aba (usado depois de entrar/sair do modo administrador). */
export const reapresentar = apresentar;

// Ao voltar para a aba, garante que a conexão está viva.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') conectar();
});
