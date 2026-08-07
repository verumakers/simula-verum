// Cliente da API. Todo erro do servidor vira uma exceção com `.message` já em
// português, pronta para ser mostrada em um toast.

import { store } from './store.js';

export class ApiError extends Error {
  constructor(message, status, payload = {}) {
    super(message);
    this.status = status;
    Object.assign(this, payload);
  }
}

async function request(path, { method = 'GET', body, isForm = false } = {}) {
  const headers = {};
  if (store.adminToken) headers.Authorization = `Bearer ${store.adminToken}`;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Sem conexão com o servidor. Verifique a rede e tente de novo.', 0);
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const message = typeof payload === 'object' && payload?.error ? payload.error : 'Não foi possível concluir.';
    if (response.status === 401 && store.adminToken) store.clearAdmin();
    throw new ApiError(message, response.status, typeof payload === 'object' ? payload : {});
  }
  return payload;
}

export const api = {
  // Autenticação
  login: (username, password) => request('/api/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  changePassword: (currentPassword, newPassword) =>
    request('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),

  // Posts
  listPosts: () => request('/api/posts'),
  getPost: (id) => request(`/api/posts/${id}`),
  createPost: (data) => request('/api/posts', { method: 'POST', body: data }),
  updatePost: (id, data) => request(`/api/posts/${id}`, { method: 'PATCH', body: data }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),
  choices: (id) => request(`/api/posts/${id}/choices`),

  // Simulação
  join: (id, data) => request(`/api/posts/${id}/join`, { method: 'POST', body: data }),
  leave: (id, clientId) => request(`/api/posts/${id}/leave`, { method: 'POST', body: { clientId } }),
  addParticipant: (id, name) => request(`/api/posts/${id}/participants`, { method: 'POST', body: { name } }),
  removeParticipant: (id, participantId) =>
    request(`/api/posts/${id}/participants/${participantId}`, { method: 'DELETE' }),
  setParticipantCountry: (id, participantId, countryId) =>
    request(`/api/posts/${id}/participants/${participantId}`, { method: 'PATCH', body: { countryId } }),
  close: (id) => request(`/api/posts/${id}/close`, { method: 'POST' }),
  reopen: (id) => request(`/api/posts/${id}/reopen`, { method: 'POST' }),
  redraw: (id) => request(`/api/posts/${id}/redraw`, { method: 'POST' }),

  // Banco de países
  listCountries: () => request('/api/countries'),
  createCountry: (data) => request('/api/countries', { method: 'POST', body: data }),
  updateCountry: (id, data) => request(`/api/countries/${id}`, { method: 'PATCH', body: data }),
  deleteCountry: (id) => request(`/api/countries/${id}`, { method: 'DELETE' }),

  // Anexos
  upload: (files) => {
    const form = new FormData();
    for (const file of files) form.append('files', file);
    return request('/api/uploads', { method: 'POST', body: form, isForm: true });
  },

  // Notificações do administrador
  notifications: () => request('/api/notifications'),
  markNotificationsRead: (ids) => request('/api/notifications/read', { method: 'POST', body: { ids } }),
  clearNotifications: () => request('/api/notifications', { method: 'DELETE' }),
};
