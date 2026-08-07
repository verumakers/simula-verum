// Camada de tempo real (WebSocket).
//
// Serve para dois casos do brief: a lista de participantes que atualiza sozinha
// enquanto os alunos entram, e as notificações do administrador quando um país
// é adicionado automaticamente.

import { WebSocketServer } from 'ws';
import { isValidToken } from './auth.js';

/** @type {Set<import('ws').WebSocket>} */
const clients = new Set();

export function attachRealtime(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    socket.meta = { clientId: null, isAdmin: false };
    socket.isAlive = true;
    clients.add(socket);

    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (message.type === 'hello') {
        socket.meta.clientId = String(message.clientId || '') || null;
        socket.meta.isAdmin = isValidToken(message.adminToken);
      }
    });

    socket.on('close', () => clients.delete(socket));
    socket.on('error', () => clients.delete(socket));
  });

  // Descarta conexões mortas (aba fechada sem handshake de close).
  const interval = setInterval(() => {
    for (const socket of clients) {
      if (!socket.isAlive) {
        socket.terminate();
        clients.delete(socket);
        continue;
      }
      socket.isAlive = false;
      try {
        socket.ping();
      } catch {
        clients.delete(socket);
      }
    }
  }, 30000);
  interval.unref?.();

  wss.on('close', () => clearInterval(interval));
  return wss;
}

function send(socket, payload) {
  if (socket.readyState !== socket.OPEN) return;
  try {
    socket.send(JSON.stringify(payload));
  } catch {
    clients.delete(socket);
  }
}

/** Envia um evento para todas as abas conectadas. */
export function broadcast(payload) {
  for (const socket of clients) send(socket, payload);
}

/** Envia apenas para as abas do administrador. */
export function broadcastAdmin(payload) {
  for (const socket of clients) {
    if (socket.meta?.isAdmin) send(socket, payload);
  }
}

/** Envia para as abas de um aluno específico. */
export function sendToClient(clientId, payload) {
  if (!clientId) return;
  for (const socket of clients) {
    if (socket.meta?.clientId === clientId) send(socket, payload);
  }
}

/** Distribui as notificações produzidas pela camada de posts. */
export function dispatchNotifications(notifications = []) {
  for (const notification of notifications) {
    const payload = { type: 'notification', ...notification };
    if (notification.audience === 'admin') broadcastAdmin(payload);
    else sendToClient(notification.clientId, payload);
  }
}

export function connectionCount() {
  return clients.size;
}
