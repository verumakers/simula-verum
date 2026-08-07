// Telas menores do administrador: notificações e troca de senha.

import { h, render } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { cabecalho, confirmar, toastErro, toastOk } from '../ui.js';
import { formatDataHora } from '../dates.js';

export function renderAdminNotifications(root, { navegar, voltar }) {
  document.body.dataset.screen = 'app';
  const lista = h('div', { class: 'admin-list' }, h('div', { class: 'empty' }, 'Carregando...'));

  render(
    root,
    cabecalho({ titulo: 'Notificações', voltar }),
    h(
      'main',
      { class: 'page' },
      h(
        'div',
        { style: { display: 'flex', justifyContent: 'flex-end', marginTop: '14px' } },
        h('button', { class: 'btn btn--sm', onclick: limpar }, 'Limpar todas'),
      ),
      lista,
    ),
  );

  async function carregar() {
    try {
      const notificacoes = await api.notifications();
      store.notifications = notificacoes;
      if (!notificacoes.length) {
        render(lista, h('div', { class: 'empty' }, h('h2', {}, 'Nada por aqui'), h('p', {}, 'As notificações da turma aparecem aqui.')));
        return;
      }
      render(
        lista,
        ...notificacoes.map((notificacao) =>
          h(
            'div',
            {
              class: 'admin-row',
              style: notificacao.read ? { opacity: '0.65' } : {},
            },
            h(
              'button',
              {
                class: 'admin-row__main',
                onclick: () => notificacao.postId && navegar(`#/post/${notificacao.postId}`),
              },
              h('div', { class: 'admin-row__title' }, notificacao.title),
              h('div', { class: 'admin-row__meta' }, notificacao.message),
              h('div', { class: 'admin-row__meta' }, formatDataHora(notificacao.createdAt)),
            ),
          ),
        ),
      );
      const naoLidas = notificacoes.filter((n) => !n.read).map((n) => n.id);
      if (naoLidas.length) {
        await api.markNotificationsRead(naoLidas);
        store.notifications = notificacoes.map((n) => ({ ...n, read: true }));
      }
    } catch (err) {
      toastErro(err.message);
    }
  }

  async function limpar() {
    const ok = await confirmar({
      titulo: 'Limpar notificações',
      mensagem: 'Todas as notificações serão apagadas.',
      confirmar: 'Limpar',
    });
    if (!ok) return;
    try {
      await api.clearNotifications();
      store.notifications = [];
      carregar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  carregar();
}

export function renderAdminPassword(root, { navegar, voltar }) {
  document.body.dataset.screen = 'app';

  const atual = h('input', { type: 'password', autocomplete: 'current-password' });
  const nova = h('input', { type: 'password', autocomplete: 'new-password' });
  const repetir = h('input', { type: 'password', autocomplete: 'new-password' });
  const enviar = h('button', { type: 'submit', class: 'btn btn--primary' }, 'Trocar senha');

  render(
    root,
    cabecalho({ titulo: 'Trocar senha', voltar }),
    h(
      'main',
      { class: 'page', style: { paddingTop: '20px' } },
      h(
        'form',
        {
          style: { maxWidth: '420px' },
          onsubmit: async (event) => {
            event.preventDefault();
            if (nova.value !== repetir.value) {
              toastErro('A nova senha e a repetição não são iguais.');
              return;
            }
            enviar.disabled = true;
            try {
              await api.changePassword(atual.value, nova.value);
              toastOk('Senha alterada. Entre de novo com a senha nova.');
              store.logout();
              navegar('#/');
            } catch (err) {
              toastErro(err.message);
            } finally {
              enviar.disabled = false;
            }
          },
        },
        h('div', { class: 'field' }, h('label', {}, 'Senha atual'), atual),
        h('div', { class: 'field' }, h('label', {}, 'Nova senha'), nova),
        h('div', { class: 'field' }, h('label', {}, 'Repita a nova senha'), repetir),
        h('div', { class: 'hint' }, 'Ao trocar a senha, todas as sessões abertas são encerradas.'),
        h('div', { class: 'modal__actions' }, enviar),
      ),
    ),
  );
}
