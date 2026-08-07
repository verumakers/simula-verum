// Banco de países / estados / organizações, editável pelo administrador.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { abrirModal, cabecalho, confirmar, toastErro, toastOk } from '../ui.js';

const TIPOS = [
  ['pais', 'País'],
  ['estado', 'Estado'],
  ['organizacao', 'Organização'],
];

export function renderAdminCountries(root, { voltar }) {
  document.body.dataset.screen = 'app';

  const busca = h('input', { type: 'search', placeholder: 'Buscar...' });
  const lista = h('div', { class: 'picker__list' }, h('div', { class: 'empty' }, 'Carregando...'));
  const resumo = h('div', { class: 'hint', style: { margin: '10px 0' } });
  let paises = [];

  render(
    root,
    cabecalho({ titulo: 'Banco de países', voltar }),
    h(
      'main',
      { class: 'page', style: { paddingBottom: '120px' } },
      h(
        'div',
        { style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '18px 0 10px' } },
        busca,
        h('button', { class: 'btn btn--primary', onclick: () => editar(null) }, icons.plus(), 'Novo'),
      ),
      resumo,
      h('div', { class: 'picker' }, lista),
    ),
  );

  busca.addEventListener('input', desenhar);

  async function carregar() {
    try {
      paises = await api.listCountries();
      desenhar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  function desenhar() {
    const termo = busca.value.trim().toLowerCase();
    const visiveis = paises.filter(
      (pais) => !termo || pais.name.toLowerCase().includes(termo) || (pais.code || '').toLowerCase().includes(termo),
    );
    resumo.textContent = `${paises.length} entradas no banco · ${visiveis.length} exibidas`;

    render(
      lista,
      ...(visiveis.length
        ? visiveis.map((pais) =>
            h(
              'div',
              { class: 'picker__item' },
              h('span', { class: 'picker__flag' }, pais.flag || '🏳️'),
              h('span', { class: 'picker__name' }, pais.name),
              pais.code ? h('span', { class: 'picker__type' }, pais.code) : null,
              h('span', { class: 'picker__type' }, TIPOS.find(([id]) => id === pais.type)?.[1] || pais.type),
              h(
                'button',
                { class: 'icon-btn', style: { width: '32px', height: '32px' }, 'aria-label': `Editar ${pais.name}`, onclick: () => editar(pais) },
                icons.edit(),
              ),
              h(
                'button',
                {
                  class: 'icon-btn',
                  style: { width: '32px', height: '32px', color: 'var(--danger)' },
                  'aria-label': `Excluir ${pais.name}`,
                  onclick: () => excluir(pais),
                },
                icons.trash(),
              ),
            ),
          )
        : [h('div', { class: 'hint', style: { padding: '20px' } }, 'Nada encontrado.')]),
    );
  }

  function editar(pais) {
    abrirModal((fechar) => {
      const nome = h('input', { type: 'text', value: pais?.name || '', placeholder: 'Ex.: Estados Unidos' });
      const codigo = h('input', { type: 'text', value: pais?.code || '', placeholder: 'Ex.: US', maxlength: 12 });
      const bandeira = h('input', { type: 'text', value: pais?.flag || '', placeholder: '🇺🇸', maxlength: 8 });
      const tipo = h(
        'select',
        {},
        ...TIPOS.map(([id, rotulo]) => h('option', { value: id, selected: (pais?.type || 'pais') === id }, rotulo)),
      );

      return h(
        'form',
        {
          onsubmit: async (event) => {
            event.preventDefault();
            const dados = {
              name: nome.value.trim(),
              code: codigo.value.trim(),
              flag: bandeira.value.trim(),
              type: tipo.value,
            };
            try {
              if (pais) await api.updateCountry(pais.id, dados);
              else await api.createCountry(dados);
              toastOk(pais ? 'Entrada atualizada.' : 'Entrada criada.');
              fechar();
              carregar();
            } catch (err) {
              toastErro(err.message);
            }
          },
        },
        h('div', { class: 'modal__title' }, pais ? 'Editar entrada' : 'Nova entrada'),
        h('div', { class: 'field' }, h('label', {}, 'Nome'), nome),
        h('div', { class: 'field' }, h('label', {}, 'Sigla'), codigo),
        h('div', { class: 'field' }, h('label', {}, 'Bandeira (emoji)'), bandeira),
        h('div', { class: 'field' }, h('label', {}, 'Tipo'), tipo),
        h(
          'div',
          { class: 'modal__actions' },
          h('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar'),
          h('button', { type: 'submit', class: 'btn btn--primary' }, 'Salvar'),
        ),
      );
    });
  }

  async function excluir(pais) {
    const ok = await confirmar({
      titulo: 'Excluir do banco',
      mensagem: `"${pais.name}" será removido do banco. Simulações que já usam essa entrada bloqueiam a exclusão.`,
      confirmar: 'Excluir',
    });
    if (!ok) return;
    try {
      await api.deleteCountry(pais.id);
      toastOk('Entrada excluída.');
      carregar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  carregar();
}
