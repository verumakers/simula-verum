// Página de edição: todos os posts existentes, com opção de excluir ou abrir
// para editar.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { cabecalho, confirmar, toastErro, toastOk } from '../ui.js';
import { ouvir } from '../realtime.js';
import { formatDataHora } from '../dates.js';

export function renderAdminList(root, { navegar, voltar }) {
  document.body.dataset.screen = 'app';
  const lista = h('div', { class: 'admin-list' }, h('div', { class: 'empty' }, 'Carregando...'));
  render(root, cabecalho({ titulo: 'Editar posts', voltar }), h('main', { class: 'page' }, lista));

  async function carregar() {
    try {
      const posts = await api.listPosts();
      if (!posts.length) {
        render(lista, h('div', { class: 'empty' }, h('h2', {}, 'Nenhum post ainda')));
        return;
      }
      render(lista, ...posts.map(linha));
    } catch (err) {
      toastErro(err.message);
    }
  }

  function linha(post) {
    const sim = post.simulation;
    const detalhes =
      post.type === 'simulacao'
        ? `${sim.status === 'ativa' ? 'Ativa' : 'Encerrada'} · ${sim.participants.length} inscrito(s) · ` +
          `${sim.selectedCountryIds.length} país(es)`
        : 'Texto';

    return h(
      'div',
      { class: `admin-row admin-row--${post.type}` },
      post.type === 'simulacao' && sim.status === 'ativa'
        ? h('span', { class: 'pulse', 'aria-hidden': 'true' })
        : null,
      h(
        'button',
        { class: 'admin-row__main', onclick: () => navegar(`#/admin/post/${post.id}`) },
        h('div', { class: 'admin-row__title' }, post.title),
        h('div', { class: 'admin-row__meta' }, `${detalhes} · criado em ${formatDataHora(post.createdAt)}`),
      ),
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': `Editar ${post.title}`,
          title: 'Editar',
          onclick: () => navegar(`#/admin/post/${post.id}`),
        },
        icons.edit(),
      ),
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': `Excluir ${post.title}`,
          title: 'Excluir',
          style: { color: 'var(--danger)' },
          onclick: async () => {
            const ok = await confirmar({
              titulo: 'Excluir post',
              mensagem: `"${post.title}" será apagado junto com a lista de participantes e o histórico. Essa ação não pode ser desfeita.`,
              confirmar: 'Excluir',
            });
            if (!ok) return;
            try {
              await api.deletePost(post.id);
              toastOk('Post excluído.');
              carregar();
            } catch (err) {
              toastErro(err.message);
            }
          },
        },
        icons.trash(),
      ),
    );
  }

  const parar = ouvir((evento) => {
    if (evento.type === 'posts:changed' || evento.type === 'post:updated') carregar();
  });

  carregar();
  return () => parar();
}
