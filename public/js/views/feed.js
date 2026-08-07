// Menu principal: lista de posts do administrador.
// Verde  -> Texto        Vermelho -> Simulação (com bola pulsando quando ativa)

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { cabecalho, abrirSidebar, toastErro } from '../ui.js';
import { ouvir } from '../realtime.js';
import { tempoRelativo } from '../dates.js';
import { toPlainText } from '../richtext.js';

export function renderFeed(root, { navegar, sair }) {
  document.body.dataset.screen = 'app';

  const lista = h('div', { class: 'feed' }, h('div', { class: 'empty' }, 'Carregando...'));

  const abrirMenu = () =>
    abrirSidebar({
      atual: 'menu',
      onNavegar: (destino) => {
        if (destino === 'sair') return sair();
        if (destino === 'menu') return carregar();
        return navegar(`#/${destino.replace('admin-', 'admin/')}`);
      },
    });

  render(
    root,
    cabecalho({ onMenu: abrirMenu }),
    h('main', { class: 'page' }, lista),
    store.isAdmin
      ? h(
          'div',
          { class: 'fabs' },
          h(
            'button',
            {
              class: 'fab fab--secondary',
              'aria-label': 'Editar posts',
              title: 'Editar posts',
              onclick: () => navegar('#/admin/editar'),
            },
            icons.edit(),
          ),
          h(
            'button',
            {
              class: 'fab',
              'aria-label': 'Criar post',
              title: 'Criar post',
              onclick: () => navegar('#/admin/criar'),
            },
            icons.plus(),
          ),
        )
      : null,
  );

  async function carregar() {
    try {
      const posts = await api.listPosts();
      if (!posts.length) {
        render(
          lista,
          h(
            'div',
            { class: 'empty' },
            h('h2', {}, 'Nenhum post por aqui ainda'),
            h(
              'p',
              {},
              store.isAdmin
                ? 'Use o botão + no canto inferior direito para criar o primeiro post.'
                : 'Quando o administrador publicar algo, aparece aqui.',
            ),
          ),
        );
        return;
      }
      render(lista, ...posts.map((post) => cartao(post, navegar)));
    } catch (err) {
      toastErro(err.message);
      render(lista, h('div', { class: 'empty' }, 'Não foi possível carregar os posts.'));
    }
  }

  const parar = ouvir((evento) => {
    if (evento.type === 'posts:changed' || evento.type === 'post:updated') carregar();
  });

  carregar();
  return () => parar();
}

/** Cartão de um post na lista. O título aparece sempre por completo. */
export function cartao(post, navegar) {
  const ehSimulacao = post.type === 'simulacao';
  const sim = post.simulation;
  const ativa = ehSimulacao && sim.status === 'ativa';
  const resumo = toPlainText(post.body);

  return h(
    'button',
    {
      class: `card card--${post.type}`,
      onclick: () => navegar(`#/post/${post.id}`),
    },
    h(
      'div',
      { class: 'card__top' },
      ativa ? h('span', { class: 'pulse', 'aria-hidden': 'true' }) : null,
      h(
        'span',
        { class: `tag tag--${ehSimulacao && !ativa ? 'encerrada' : post.type}` },
        ehSimulacao ? (ativa ? 'Simulação ativa' : 'Simulação encerrada') : 'Texto',
      ),
    ),
    h('div', { class: 'card__title' }, post.title),
    h(
      'div',
      { class: 'card__meta' },
      ehSimulacao
        ? h(
            'span',
            {},
            `${sim.participants.length} ${sim.participants.length === 1 ? 'pessoa inscrita' : 'pessoas inscritas'}`,
          )
        : resumo
          ? h('span', {}, resumo.length > 90 ? `${resumo.slice(0, 90)}…` : resumo)
          : null,
      h('span', {}, tempoRelativo(post.createdAt)),
    ),
  );
}
