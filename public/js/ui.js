// Componentes de interface reaproveitados por várias telas: toasts, modais,
// confirmação, lightbox de imagem e cabeçalho.

import { h, render, initials } from './dom.js';
import { icons } from './icons.js';
import { store, TEMAS } from './store.js';

const overlays = () => document.getElementById('overlays');

/* ------------------------------------------------------------- toasts --- */

export function toast(message, { tipo = 'info', titulo = '', duracao = 4500 } = {}) {
  const container = document.getElementById('toasts');
  const el = h(
    'div',
    { class: `toast toast--${tipo}` },
    titulo ? h('strong', {}, titulo) : null,
    h('span', {}, message),
  );
  container.append(el);

  const fechar = () => {
    el.classList.add('closing');
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  };
  el.addEventListener('click', fechar);
  setTimeout(fechar, duracao);
  return fechar;
}

export const toastErro = (msg) => toast(msg, { tipo: 'erro', duracao: 6000 });
export const toastOk = (msg) => toast(msg, { tipo: 'ok' });

/* -------------------------------------------------------------- modal --- */

/**
 * Abre um modal. `render(fechar)` devolve o conteúdo.
 * @returns {() => void} função que fecha o modal
 */
export function abrirModal(renderConteudo, { onClose } = {}) {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const fechar = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') fechar();
  };

  const modal = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' });
  modal.append(renderConteudo(fechar));
  backdrop.append(modal);
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) fechar();
  });
  document.addEventListener('keydown', onKey);
  document.body.classList.add('no-scroll');
  overlays().append(backdrop);
  modal.querySelector('input, textarea, button')?.focus();
  return fechar;
}

/** Confirmação com botão destrutivo. Resolve true/false. */
export function confirmar({ titulo, mensagem, confirmar: rotulo = 'Confirmar', perigo = true }) {
  return new Promise((resolve) => {
    abrirModal((fechar) =>
      h(
        'div',
        {},
        h('div', { class: 'modal__title' }, titulo),
        h('div', { class: 'modal__body' }, mensagem),
        h(
          'div',
          { class: 'modal__actions' },
          h(
            'button',
            {
              class: 'btn',
              onclick: () => {
                resolve(false);
                fechar();
              },
            },
            'Cancelar',
          ),
          h(
            'button',
            {
              class: `btn ${perigo ? 'btn--danger' : 'btn--primary'}`,
              onclick: () => {
                resolve(true);
                fechar();
              },
            },
            rotulo,
          ),
        ),
      ),
    );
  });
}

/** Pergunta simples com um campo de texto. Resolve string ou null. */
export function pedirTexto({ titulo, rotulo, placeholder = '', valor = '', confirmar: acao = 'Salvar' }) {
  return new Promise((resolve) => {
    let entregue = false;
    const input = h('input', { type: 'text', placeholder, value: valor });
    abrirModal(
      (close) => {
        const enviar = () => {
          entregue = true;
          resolve(input.value.trim());
          close();
        };
        const form = h(
          'form',
          {
            onsubmit: (event) => {
              event.preventDefault();
              enviar();
            },
          },
          h('div', { class: 'modal__title' }, titulo),
          h('div', { class: 'field' }, rotulo ? h('label', {}, rotulo) : null, input),
          h(
            'div',
            { class: 'modal__actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn',
                onclick: () => {
                  entregue = true;
                  resolve(null);
                  close();
                },
              },
              'Cancelar',
            ),
            h('button', { type: 'submit', class: 'btn btn--primary' }, acao),
          ),
        );
        return form;
      },
      {
        onClose: () => {
          if (!entregue) resolve(null);
        },
      },
    );
    setTimeout(() => input.focus(), 30);
  });
}

/* ----------------------------------------------------------- lightbox --- */

export function abrirImagem(url, alt = '') {
  const box = h('div', { class: 'lightbox' }, h('img', { src: url, alt }));
  const fechar = () => {
    box.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') fechar();
  };
  box.addEventListener('click', fechar);
  document.addEventListener('keydown', onKey);
  overlays().append(box);
}

/* ----------------------------------------------------------- sidebar --- */

let sidebarAberta = false;

export function abrirSidebar({ onNavegar, atual = 'menu' }) {
  if (sidebarAberta) return;
  sidebarAberta = true;

  const backdrop = h('div', { class: 'sidebar-backdrop' });
  const painel = h('aside', { class: 'sidebar', role: 'dialog', 'aria-label': 'Menu' });

  const fechar = () => {
    sidebarAberta = false;
    painel.classList.add('closing');
    backdrop.style.animation = 'fade-out .2s forwards';
    setTimeout(() => {
      painel.remove();
      backdrop.remove();
      document.body.classList.remove('no-scroll');
    }, 200);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') fechar();
  };

  const item = (id, icone, rotulo, extra) =>
    h(
      'button',
      {
        class: 'sidebar__item',
        'aria-current': String(atual === id),
        onclick: () => {
          fechar();
          onNavegar(id);
        },
      },
      icone,
      h('span', {}, rotulo),
      extra,
    );

  const naoLidas = store.notifications.filter((n) => !n.read).length;

  render(
    painel,
    h(
      'div',
      { class: 'sidebar__user' },
      h('div', { class: 'avatar' }, initials(store.name)),
      h(
        'div',
        {},
        h('div', { class: 'sidebar__name' }, store.name || 'Visitante'),
        h('div', { class: 'sidebar__role' }, store.isAdmin ? 'Administrador' : 'Aluno'),
      ),
    ),
    item('menu', icons.home(), 'Menu'),
    store.isAdmin ? item('admin-editar', icons.edit(), 'Editar posts') : null,
    store.isAdmin ? item('admin-criar', icons.plus(), 'Criar post') : null,
    store.isAdmin ? item('admin-paises', icons.globe(), 'Banco de países') : null,
    store.isAdmin
      ? item(
          'admin-notificacoes',
          icons.bell(),
          'Notificações',
          naoLidas ? h('span', { class: 'sidebar__badge' }, String(naoLidas)) : null,
        )
      : null,
    store.isAdmin ? item('admin-senha', icons.key(), 'Trocar senha') : null,
    h('div', { class: 'sidebar__section' }, 'Cores'),
    h(
      'div',
      { class: 'swatches', role: 'group', 'aria-label': 'Cores do site' },
      ...TEMAS.map((tema) =>
        h('button', {
          class: `swatch swatch--${tema.id}`,
          title: tema.label,
          'aria-label': `Cor ${tema.label}`,
          'aria-pressed': String(store.theme === tema.id),
          onclick: (event) => {
            store.setTheme(tema.id);
            for (const botao of event.currentTarget.parentElement.children) {
              botao.setAttribute('aria-pressed', String(botao.classList.contains(`swatch--${tema.id}`)));
            }
          },
        }),
      ),
    ),
    h('div', { class: 'sidebar__section' }, 'Conta'),
    item('sair', icons.logout(), 'Sair'),
  );

  backdrop.addEventListener('click', fechar);
  document.addEventListener('keydown', onKey);
  document.body.classList.add('no-scroll');
  overlays().append(backdrop, painel);
}

/* ---------------------------------------------------------- cabeçalho --- */

/**
 * Cabeçalho das telas internas. `voltar` recebe uma função e troca o ícone de
 * menu pelo de voltar.
 */
export function cabecalho({ titulo, voltar = null, onMenu = null, acoes = [] }) {
  return h(
    'header',
    { class: 'header' },
    voltar
      ? h('button', { class: 'icon-btn', 'aria-label': 'Voltar', onclick: voltar }, icons.back())
      : h('button', { class: 'icon-btn', 'aria-label': 'Abrir menu', onclick: onMenu }, icons.menu()),
    titulo
      ? h('div', { class: 'header__title' }, titulo)
      : h('div', { class: 'header__title' }, h('img', { class: 'header__logo', src: '/assets/logo.svg', alt: 'Simula Verum' })),
    ...acoes,
    acoes.length ? null : h('div', { class: 'header__spacer' }),
  );
}
