// Seletor de países da simulação: marca quais podem ser sorteados e quais têm
// prioridade (a estrela) — esses precisam ser designados a alguém.

import { h, render } from '../dom.js';

const TIPO_LABEL = { pais: 'País', estado: 'Estado', organizacao: 'Organização' };

/**
 * @param {Array} paises  Banco completo de entidades.
 * @param {object} opcoes
 * @param {string[]} opcoes.selecionados
 * @param {string[]} opcoes.prioridades
 * @param {(estado:{selecionados:string[],prioridades:string[]})=>void} [opcoes.onChange]
 */
export function seletorPaises(paises, { selecionados = [], prioridades = [], onChange } = {}) {
  const selecao = new Set(selecionados);
  const prioridade = new Set(prioridades.filter((id) => selecao.has(id)));

  const busca = h('input', { type: 'search', placeholder: 'Buscar país, estado ou organização...' });
  const listaEl = h('div', { class: 'picker__list' });
  const rodape = h('div', { class: 'picker__footer' });

  const emitir = () => onChange?.({ selecionados: [...selecao], prioridades: [...prioridade] });

  function alternarSelecao(id) {
    if (selecao.has(id)) {
      selecao.delete(id);
      prioridade.delete(id);
    } else {
      selecao.add(id);
    }
    desenhar();
    emitir();
  }

  function alternarPrioridade(id) {
    if (prioridade.has(id)) {
      prioridade.delete(id);
    } else {
      selecao.add(id); // prioridade só faz sentido para país selecionado
      prioridade.add(id);
    }
    desenhar();
    emitir();
  }

  function desenhar() {
    const termo = busca.value.trim().toLowerCase();
    const visiveis = paises
      .filter((pais) => !termo || pais.name.toLowerCase().includes(termo) || (pais.code || '').toLowerCase().includes(termo))
      // Selecionados primeiro, depois em ordem alfabética.
      .sort((a, b) => {
        const diff = Number(selecao.has(b.id)) - Number(selecao.has(a.id));
        return diff || a.name.localeCompare(b.name, 'pt-BR');
      });

    render(
      listaEl,
      ...(visiveis.length
        ? visiveis.map((pais) =>
            h(
              'div',
              { class: 'picker__item' },
              h('input', {
                type: 'checkbox',
                checked: selecao.has(pais.id),
                'aria-label': `Selecionar ${pais.name}`,
                onchange: () => alternarSelecao(pais.id),
              }),
              h('span', { class: 'picker__flag' }, pais.flag || '🏳️'),
              h(
                'span',
                { class: 'picker__name', onclick: () => alternarSelecao(pais.id), style: { cursor: 'pointer' } },
                pais.name,
              ),
              pais.type !== 'pais' ? h('span', { class: 'picker__type' }, TIPO_LABEL[pais.type] || pais.type) : null,
              h(
                'button',
                {
                  type: 'button',
                  class: 'star',
                  title: 'Prioridade: este país precisa ser designado a alguém',
                  'aria-label': `Prioridade para ${pais.name}`,
                  'aria-pressed': String(prioridade.has(pais.id)),
                  onclick: () => alternarPrioridade(pais.id),
                },
                '★',
              ),
            ),
          )
        : [h('div', { class: 'hint', style: { padding: '16px' } }, 'Nada encontrado.')]),
    );

    render(
      rodape,
      h('span', {}, `${selecao.size} selecionado(s)`),
      h('span', {}, `${prioridade.size} com prioridade ★`),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--sm',
          onclick: () => {
            selecao.clear();
            prioridade.clear();
            desenhar();
            emitir();
          },
        },
        'Limpar seleção',
      ),
    );
  }

  busca.addEventListener('input', desenhar);
  desenhar();

  return {
    element: h(
      'div',
      { class: 'picker' },
      h('div', { class: 'picker__search' }, busca),
      listaEl,
      rodape,
    ),
    get selecionados() {
      return [...selecao];
    },
    get prioridades() {
      return [...prioridade];
    },
  };
}
