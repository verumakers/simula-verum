// Página de um post. No caso da Simulação: botão flutuante "Participar",
// lista de participantes em tempo real e histórico no fim da página.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { abrirImagem, abrirModal, cabecalho, confirmar, toast, toastErro, toastOk } from '../ui.js';
import { ouvir } from '../realtime.js';
import { formatDataHora, formatLog } from '../dates.js';
import { renderRichText } from '../richtext.js';

export function renderPost(root, { postId, navegar, voltar }) {
  document.body.dataset.screen = 'app';

  const conteudo = h('main', { class: 'page post' }, h('div', { class: 'empty' }, 'Carregando...'));
  const areaFlutuante = h('div', {});
  let paises = [];
  let post = null;

  render(root, cabecalho({ titulo: '', voltar }), conteudo, areaFlutuante);

  async function carregar({ silencioso = false } = {}) {
    try {
      const [dados, listaPaises] = await Promise.all([
        api.getPost(postId),
        paises.length ? Promise.resolve(paises) : api.listCountries(),
      ]);
      paises = listaPaises;
      post = dados;
      desenhar();
    } catch (err) {
      if (!silencioso) toastErro(err.message);
      if (err.status === 404) {
        render(conteudo, h('div', { class: 'empty' }, h('h2', {}, 'Post não encontrado'), h('p', {}, 'Ele pode ter sido excluído.')));
      }
    }
  }

  const paisPorId = (id) => paises.find((c) => c.id === id);

  function desenhar() {
    const ehSimulacao = post.type === 'simulacao';
    const sim = post.simulation;
    const ativa = ehSimulacao && sim.status === 'ativa';
    const eu = ehSimulacao ? sim.participants.find((p) => p.clientId === store.clientId) : null;

    render(
      conteudo,
      h(
        'div',
        { class: 'card__top' },
        ativa ? h('span', { class: 'pulse pulse--lg', 'aria-hidden': 'true' }) : null,
        h(
          'span',
          { class: `tag tag--${ehSimulacao && !ativa ? 'encerrada' : post.type}` },
          ehSimulacao ? (ativa ? 'Simulação ativa' : 'Simulação encerrada') : 'Texto',
        ),
      ),
      h('h1', { class: 'post__title' }, post.title),
      h(
        'div',
        { class: 'post__head-meta' },
        h('span', {}, `Publicado em ${formatDataHora(post.createdAt)}`),
        ehSimulacao
          ? h(
              'span',
              {},
              `${sim.participants.length} ${sim.participants.length === 1 ? 'inscrito' : 'inscritos'}`,
            )
          : null,
      ),

      h('div', { class: 'richtext', html: renderRichText(post.body) }),
      anexos(post),

      ehSimulacao ? meuPais(eu) : null,
      ehSimulacao ? secaoParticipantes(sim, eu) : null,
      store.isAdmin && ehSimulacao ? controlesAdmin() : null,

      h(
        'section',
        { class: 'section' },
        h('div', { class: 'section__title' }, 'Histórico'),
        h('ul', { class: 'log' }, ...post.log.map((entrada) => h('li', {}, formatLog(entrada)))),
      ),

      // Espaço para o botão flutuante não esconder nada.
      ativa ? h('div', { class: 'floating-spacer' }) : null,
    );

    render(areaFlutuante, ativa ? botaoParticipar(eu) : null);
  }

  /* ------------------------------------------------------- pedaços --- */

  function anexos(dados) {
    if (!dados.attachments?.length) return null;
    return h(
      'div',
      { class: 'attachments' },
      ...dados.attachments.map((anexo) =>
        h(
          'figure',
          {},
          h('img', {
            src: anexo.url,
            alt: anexo.name || 'Anexo',
            loading: 'lazy',
            onclick: () => abrirImagem(anexo.url, anexo.name),
          }),
        ),
      ),
    );
  }

  function meuPais(eu) {
    if (!eu?.countryId) return null;
    const pais = paisPorId(eu.countryId);
    return h(
      'section',
      { class: 'section' },
      h('div', { class: 'section__title' }, 'Você representa'),
      h(
        'div',
        { class: 'participant participant--me' },
        h('span', { class: 'picker__flag' }, pais?.flag || '🏳️'),
        h('span', { class: 'participant__name' }, pais?.name || eu.countryId),
      ),
    );
  }

  function secaoParticipantes(sim, eu) {
    const sorteioPendente = sim.status === 'ativa' && sim.assignmentMode === 'sorteio';

    return h(
      'section',
      { class: 'section' },
      h(
        'div',
        { class: 'section__title' },
        icons.users(),
        `Participantes (${sim.participants.length})`,
      ),
      h(
        'div',
        { class: 'section__sub' },
        sorteioPendente
          ? 'Os países serão sorteados quando o administrador encerrar a sessão.'
          : sim.assignmentMode === 'ordem_chegada'
            ? 'Modo por ordem de chegada: cada aluno escolhe um dos países disponíveis.'
            : 'Sessão encerrada — países já sorteados.',
      ),
      sim.participants.length
        ? h(
            'div',
            { class: 'participants' },
            ...sim.participants.map((participante, indice) => {
              const pais = participante.countryId ? paisPorId(participante.countryId) : null;
              return h(
                'div',
                { class: `participant ${participante.clientId === store.clientId ? 'participant--me' : ''}` },
                h('span', { class: 'participant__index' }, `${indice + 1}.`),
                h('span', { class: 'participant__name' }, participante.name),
                pais
                  ? h('span', { class: 'participant__country' }, pais.flag || '🏳️', pais.name)
                  : sorteioPendente
                    ? h('span', { class: 'participant__country participant__country--vazio' }, 'aguardando sorteio')
                    : h('span', { class: 'participant__country participant__country--vazio' }, 'sem país'),
              );
            }),
          )
        : h('div', { class: 'hint' }, 'Ninguém entrou ainda. Seja o primeiro!'),
      eu && sim.status === 'ativa'
        ? h(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              style: { marginTop: '12px', color: 'var(--danger)' },
              onclick: sairDaSimulacao,
            },
            'Sair da simulação',
          )
        : null,
    );
  }

  function botaoParticipar(eu) {
    if (eu) {
      return h(
        'div',
        { class: 'floating-action' },
        h('button', { class: 'btn btn--success', disabled: true }, icons.check(), 'Você está participando'),
      );
    }
    return h(
      'div',
      { class: 'floating-action' },
      h('button', { class: 'btn btn--success', onclick: participar }, 'Participar'),
    );
  }

  function controlesAdmin() {
    const sim = post.simulation;
    return h(
      'section',
      { class: 'section' },
      h('div', { class: 'section__title' }, icons.lock(), 'Administrador'),
      h(
        'div',
        { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        sim.status === 'ativa'
          ? h('button', { class: 'btn btn--primary btn--sm', onclick: encerrar }, 'Encerrar sessão e sortear')
          : h('button', { class: 'btn btn--sm', onclick: reabrir }, 'Reabrir sessão'),
        h('button', { class: 'btn btn--sm', onclick: () => navegar(`#/admin/post/${post.id}`) }, icons.edit(), 'Editar'),
      ),
    );
  }

  /* --------------------------------------------------------- ações --- */

  async function participar() {
    const sim = post.simulation;
    if (sim.assignmentMode === 'ordem_chegada') {
      const escolha = await escolherPais();
      if (!escolha) return;
      await enviarEntrada(escolha);
      return;
    }
    await enviarEntrada(null);
  }

  async function enviarEntrada(countryId) {
    try {
      const resposta = await api.join(post.id, { name: store.name, clientId: store.clientId, countryId });
      post = resposta.post;
      if (resposta.autoAdded) {
        toast(
          `Todos os países estavam ocupados, então "${resposta.autoAdded.name}" foi adicionado para você. ` +
            'O administrador foi avisado.',
          { tipo: 'aviso', titulo: 'País extra adicionado', duracao: 9000 },
        );
      } else {
        toastOk('Você entrou na simulação.');
      }
      desenhar();
    } catch (err) {
      if (err.code === 'SEM_VAGA' || err.code === 'SEM_PAIS_NO_BANCO') {
        abrirModal((fechar) =>
          h(
            'div',
            {},
            h('div', { class: 'modal__title' }, 'Não foi possível entrar'),
            h('div', { class: 'modal__body' }, err.message),
            h(
              'div',
              { class: 'modal__actions' },
              h('button', { class: 'btn btn--primary', onclick: fechar }, 'Entendi'),
            ),
          ),
        );
      } else {
        toastErro(err.message);
      }
      carregar({ silencioso: true });
    }
  }

  /** Modal de escolha de país (modo ordem de chegada). */
  function escolherPais() {
    return new Promise((resolve) => {
      let resolvido = false;
      api
        .choices(post.id)
        .then(({ choices }) => {
          if (!choices.length) {
            toastErro('Não há países disponíveis no momento. Fale com o administrador.');
            resolve(null);
            return;
          }
          const somentePrioridade = choices.every((id) =>
            post.simulation.priorityCountryIds.includes(id),
          );
          abrirModal(
            (fechar) =>
              h(
                'div',
                {},
                h('div', { class: 'modal__title' }, 'Escolha seu país'),
                somentePrioridade && post.simulation.priorityCountryIds.length
                  ? h(
                      'div',
                      { class: 'hint', style: { marginBottom: '10px' } },
                      'Estes países foram marcados como prioridade pelo administrador e precisam ser ocupados primeiro.',
                    )
                  : null,
                h(
                  'div',
                  { class: 'picker' },
                  h(
                    'div',
                    { class: 'picker__list' },
                    ...choices.map((id) => {
                      const pais = paisPorId(id);
                      return h(
                        'button',
                        {
                          class: 'picker__item',
                          onclick: () => {
                            resolvido = true;
                            resolve(id);
                            fechar();
                          },
                        },
                        h('span', { class: 'picker__flag' }, pais?.flag || '🏳️'),
                        h('span', { class: 'picker__name' }, pais?.name || id),
                      );
                    }),
                  ),
                ),
                h(
                  'div',
                  { class: 'modal__actions' },
                  h(
                    'button',
                    {
                      class: 'btn',
                      onclick: () => {
                        resolvido = true;
                        resolve(null);
                        fechar();
                      },
                    },
                    'Cancelar',
                  ),
                ),
              ),
            {
              onClose: () => {
                if (!resolvido) resolve(null);
              },
            },
          );
        })
        .catch((err) => {
          toastErro(err.message);
          resolve(null);
        });
    });
  }

  async function sairDaSimulacao() {
    const ok = await confirmar({
      titulo: 'Sair da simulação',
      mensagem: 'Seu nome será retirado da lista de participantes. Você pode entrar de novo depois.',
      confirmar: 'Sair',
    });
    if (!ok) return;
    try {
      const resposta = await api.leave(post.id, store.clientId);
      post = resposta.post;
      desenhar();
      toastOk('Você saiu da simulação.');
    } catch (err) {
      toastErro(err.message);
    }
  }

  async function encerrar() {
    const ok = await confirmar({
      titulo: 'Encerrar sessão',
      mensagem:
        post.simulation.assignmentMode === 'sorteio'
          ? 'Ninguém mais poderá entrar e os países serão sorteados agora para todos os participantes.'
          : 'Ninguém mais poderá entrar. Os países já escolhidos continuam como estão.',
      confirmar: 'Encerrar e sortear',
      perigo: false,
    });
    if (!ok) return;
    try {
      const { warnings } = await api.close(post.id);
      warnings?.forEach((aviso) => toast(aviso, { tipo: 'aviso', duracao: 8000 }));
      toastOk('Sessão encerrada.');
      await carregar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  async function reabrir() {
    try {
      await api.reopen(post.id);
      toastOk('Sessão reaberta.');
      await carregar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  /* -------------------------------------------------- tempo real --- */

  const parar = ouvir((evento) => {
    if (evento.type === 'post:updated' && evento.postId === postId) carregar({ silencioso: true });
    if (evento.type === 'countries:changed') {
      paises = [];
      carregar({ silencioso: true });
    }
  });

  carregar();
  return () => parar();
}
