// Formulário compartilhado pela criação e pela edição de posts.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { toastErro } from '../ui.js';
import { renderRichText } from '../richtext.js';
import { seletorPaises } from './countryPicker.js';

/**
 * @param {object} opcoes
 * @param {'texto'|'simulacao'} opcoes.tipo
 * @param {object} [opcoes.inicial]  Post existente, ao editar.
 * @param {Array} opcoes.paises
 * @returns {{ element: HTMLElement, ler: () => object }}
 */
export function formularioPost({ tipo, inicial = {}, paises }) {
  const titulo = h('input', {
    type: 'text',
    placeholder: tipo === 'simulacao' ? 'Título da simulação' : 'Título do post',
    value: inicial.title || '',
    maxlength: 160,
  });

  const texto = h('textarea', {
    placeholder: 'Escreva o texto do post...\n\n*negrito*  **itálico**  _sublinhado_\nLinks viram azuis automaticamente.',
    value: inicial.body || '',
  });

  const previa = h('div', { class: 'preview richtext' });
  const atualizarPrevia = () => {
    previa.innerHTML = renderRichText(texto.value) || '<p class="hint">A prévia do texto aparece aqui.</p>';
  };
  texto.addEventListener('input', atualizarPrevia);
  atualizarPrevia();

  /** Envolve a seleção do textarea com os marcadores pedidos. */
  function envolver(marcador) {
    const inicio = texto.selectionStart;
    const fim = texto.selectionEnd;
    const selecionado = texto.value.slice(inicio, fim) || 'texto';
    texto.setRangeText(`${marcador}${selecionado}${marcador}`, inicio, fim, 'select');
    texto.focus();
    atualizarPrevia();
  }

  const barra = h(
    'div',
    { class: 'editor__toolbar' },
    h('button', { type: 'button', class: 'btn', onclick: () => envolver('*') }, h('strong', {}, 'Negrito')),
    h('button', { type: 'button', class: 'btn', onclick: () => envolver('**') }, h('em', {}, 'Itálico')),
    h('button', { type: 'button', class: 'btn', onclick: () => envolver('_') }, h('u', {}, 'Sublinhado')),
  );

  /* ------------------------------------------------------- anexos --- */

  let anexos = [...(inicial.attachments || [])];
  const listaAnexos = h('div', { class: 'chips' });
  const inputArquivo = h('input', {
    type: 'file',
    accept: 'image/*',
    multiple: true,
    style: { display: 'none' },
    onchange: async (event) => {
      const arquivos = [...event.target.files];
      event.target.value = '';
      if (!arquivos.length) return;
      botaoAnexo.disabled = true;
      botaoAnexo.textContent = 'Enviando...';
      try {
        const { attachments } = await api.upload(arquivos);
        anexos = [...anexos, ...attachments];
        desenharAnexos();
      } catch (err) {
        toastErro(err.message);
      } finally {
        botaoAnexo.disabled = false;
        render(botaoAnexo, icons.image(), 'Anexar imagens');
      }
    },
  });

  const botaoAnexo = h(
    'button',
    { type: 'button', class: 'btn', onclick: () => inputArquivo.click() },
    icons.image(),
    'Anexar imagens',
  );

  function desenharAnexos() {
    render(
      listaAnexos,
      ...(anexos.length
        ? anexos.map((anexo) =>
            h(
              'span',
              { class: 'chip' },
              h('img', {
                src: anexo.url,
                alt: '',
                style: { width: '26px', height: '26px', objectFit: 'cover', borderRadius: '6px' },
              }),
              h('span', {}, (anexo.name || 'imagem').slice(0, 28)),
              h(
                'button',
                {
                  type: 'button',
                  class: 'icon-btn',
                  style: { width: '24px', height: '24px' },
                  'aria-label': `Remover ${anexo.name}`,
                  onclick: () => {
                    anexos = anexos.filter((item) => item.id !== anexo.id);
                    desenharAnexos();
                  },
                },
                '×',
              ),
            ),
          )
        : [h('span', { class: 'hint' }, 'Nenhuma imagem anexada.')]),
    );
  }
  desenharAnexos();

  /* -------------------------------------------- opções da simulação --- */

  let picker = null;
  let modoOrdemChegada = false;
  let autoAdd = false;
  let bloco = null;

  if (tipo === 'simulacao') {
    const sim = inicial.simulation || {};
    modoOrdemChegada = sim.assignmentMode === 'ordem_chegada';
    autoAdd = Boolean(sim.autoAddCountry);

    picker = seletorPaises(paises, {
      selecionados: sim.selectedCountryIds || [],
      prioridades: sim.priorityCountryIds || [],
      onChange: () => atualizarAviso(),
    });

    const aviso = h('div', { class: 'hint', style: { marginTop: '8px' } });
    const participantes = (sim.participants || []).length;
    function atualizarAviso() {
      const total = picker.selecionados.length;
      aviso.textContent =
        total < participantes
          ? `⚠ Há ${participantes} participantes e apenas ${total} países selecionados. ` +
            'O número de países precisa ser maior ou igual ao de participantes.'
          : `${total} país(es) selecionado(s) para ${participantes} participante(s).`;
      aviso.style.color = total < participantes ? 'var(--danger)' : 'var(--text-muted)';
    }
    atualizarAviso();

    const radio = (valor, rotulo, descricao) =>
      h(
        'label',
        { class: 'checkbox' },
        h('input', {
          type: 'radio',
          name: 'modo',
          value: valor,
          checked: (valor === 'ordem_chegada') === modoOrdemChegada,
          onchange: () => {
            modoOrdemChegada = valor === 'ordem_chegada';
          },
        }),
        h('span', {}, h('strong', {}, rotulo), h('small', {}, descricao)),
      );

    bloco = h(
      'div',
      {},
      h(
        'div',
        { class: 'field' },
        h('label', {}, 'Como os países são designados'),
        h(
          'div',
          { style: { display: 'grid', gap: '8px' } },
          radio(
            'sorteio',
            'Sorteio no encerramento',
            'O aluno apenas marca que vai participar. Ao encerrar a sessão, o site sorteia os países.',
          ),
          radio(
            'ordem_chegada',
            'Ordem de chegada',
            'Os países ficam visíveis e quem entra primeiro escolhe um dos disponíveis.',
          ),
        ),
      ),
      h(
        'div',
        { class: 'field' },
        h('label', {}, 'Países da simulação'),
        h(
          'div',
          { class: 'hint', style: { marginBottom: '8px' } },
          'Marque quais podem ser sorteados. A estrela ★ marca prioridade: esse país precisa ser designado a alguém.',
        ),
        picker.element,
        aviso,
      ),
      h(
        'div',
        { class: 'field' },
        h(
          'label',
          { class: 'checkbox' },
          h('input', {
            type: 'checkbox',
            checked: autoAdd,
            onchange: (event) => {
              autoAdd = event.target.checked;
            },
          }),
          h(
            'span',
            {},
            h('strong', {}, 'Adicionar país automaticamente quando lotar'),
            h(
              'small',
              {},
              'Se alguém tentar entrar e todos os países já estiverem ocupados, o site sorteia um país novo do banco, ' +
                'inclui na lista e avisa o aluno e você. Desligado, o aluno é orientado a procurar o administrador.',
            ),
          ),
        ),
      ),
    );
  }

  const element = h(
    'div',
    {},
    h('div', { class: 'field' }, h('label', { for: 'titulo' }, 'Título'), titulo),
    h('div', { class: 'field' }, h('label', {}, 'Texto'), barra, texto, previa),
    h('div', { class: 'field' }, h('label', {}, 'Anexos'), botaoAnexo, inputArquivo, listaAnexos),
    bloco,
  );

  return {
    element,
    ler() {
      const dados = {
        type: tipo,
        title: titulo.value.trim(),
        body: texto.value,
        attachments: anexos,
      };
      if (tipo === 'simulacao') {
        dados.simulation = {
          assignmentMode: modoOrdemChegada ? 'ordem_chegada' : 'sorteio',
          selectedCountryIds: picker.selecionados,
          priorityCountryIds: picker.prioridades,
          autoAddCountry: autoAdd,
        };
      }
      return dados;
    },
    focar: () => titulo.focus(),
  };
}
