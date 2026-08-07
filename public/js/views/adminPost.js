// Edição de um post: texto, título, anexos, países, participantes e sorteio.
// Toda alteração aparece no histórico no fim da página, com data e hora.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { cabecalho, confirmar, pedirTexto, toast, toastErro, toastOk } from '../ui.js';
import { ouvir } from '../realtime.js';
import { formatLog } from '../dates.js';
import { formularioPost } from '../components/postForm.js';

export function renderAdminPost(root, { postId, navegar, voltar }) {
  document.body.dataset.screen = 'app';

  const conteudo = h('main', { class: 'page editor' }, h('div', { class: 'empty' }, 'Carregando...'));
  render(root, cabecalho({ titulo: 'Editar post', voltar }), conteudo);

  let post = null;
  let paises = [];
  let formulario = null;

  const paisPorId = (id) => paises.find((c) => c.id === id);

  async function carregar() {
    try {
      const [dados, lista] = await Promise.all([api.getPost(postId), api.listCountries()]);
      post = dados;
      paises = lista;
      desenhar();
    } catch (err) {
      toastErro(err.message);
      render(conteudo, h('div', { class: 'empty' }, 'Não foi possível carregar este post.'));
    }
  }

  /** Só a parte dinâmica (participantes + histórico) é redesenhada durante a edição. */
  const areaSimulacao = h('div', {});
  const areaLog = h('div', {});

  function desenhar() {
    formulario = formularioPost({ tipo: post.type, inicial: post, paises });

    const salvar = h('button', { class: 'btn btn--primary' }, 'Salvar alterações');
    salvar.addEventListener('click', async () => {
      const dados = formulario.ler();
      if (!dados.title) {
        toastErro('O título não pode ficar vazio.');
        return;
      }
      salvar.disabled = true;
      salvar.textContent = 'Salvando...';
      try {
        post = await api.updatePost(post.id, dados);
        toastOk('Alterações salvas.');
        desenharSimulacao();
        desenharLog();
      } catch (err) {
        toastErro(err.message);
      } finally {
        salvar.disabled = false;
        salvar.textContent = 'Salvar alterações';
      }
    });

    render(
      conteudo,
      h(
        'div',
        { class: 'section__title', style: { marginTop: '18px' } },
        post.type === 'simulacao' ? 'Simulação' : 'Texto',
      ),
      formulario.element,
      h(
        'div',
        { class: 'modal__actions', style: { justifyContent: 'space-between' } },
        h('button', { class: 'btn btn--danger', onclick: excluir }, icons.trash(), 'Excluir post'),
        salvar,
      ),
      areaSimulacao,
      areaLog,
    );

    desenharSimulacao();
    desenharLog();
  }

  /* ----------------------------------------------- participantes --- */

  function desenharSimulacao() {
    if (post.type !== 'simulacao') {
      render(areaSimulacao);
      return;
    }
    const sim = post.simulation;
    const usados = new Set(sim.participants.map((p) => p.countryId).filter(Boolean));
    const livres = sim.selectedCountryIds.filter((id) => !usados.has(id));

    render(
      areaSimulacao,
      h(
        'section',
        { class: 'section' },
        h('div', { class: 'section__title' }, icons.lock(), 'Sessão'),
        h(
          'div',
          { class: 'section__sub' },
          sim.status === 'ativa'
            ? 'A sessão está aberta: os alunos ainda podem entrar.'
            : 'A sessão está encerrada.',
        ),
        h(
          'div',
          { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          sim.status === 'ativa'
            ? h('button', { class: 'btn btn--primary btn--sm', onclick: encerrar }, 'Encerrar sessão e sortear')
            : h('button', { class: 'btn btn--sm', onclick: reabrir }, 'Reabrir sessão'),
          h('button', { class: 'btn btn--sm', onclick: refazerSorteio }, icons.shuffle(), 'Refazer sorteio'),
        ),
      ),

      h(
        'section',
        { class: 'section' },
        h('div', { class: 'section__title' }, icons.users(), `Participantes (${sim.participants.length})`),
        h(
          'div',
          { class: 'section__sub' },
          `${sim.selectedCountryIds.length} país(es) selecionado(s), ${livres.length} ainda sem dono.`,
        ),
        sim.participants.length
          ? h('div', { class: 'participants' }, ...sim.participants.map((p) => linhaParticipante(p, livres)))
          : h('div', { class: 'hint' }, 'Ninguém inscrito ainda.'),
        h(
          'button',
          { class: 'btn btn--sm', style: { marginTop: '12px' }, onclick: adicionarPessoa },
          icons.plus(),
          'Adicionar pessoa',
        ),
        livres.length
          ? h(
              'div',
              { class: 'chips' },
              ...livres.map((id) => {
                const pais = paisPorId(id);
                return h(
                  'span',
                  { class: `chip chip--free ${sim.priorityCountryIds.includes(id) ? 'chip--priority' : ''}` },
                  pais?.flag || '🏳️',
                  pais?.name || id,
                  sim.priorityCountryIds.includes(id) ? '★' : null,
                );
              }),
            )
          : null,
      ),
    );
  }

  function linhaParticipante(participante, livres) {
    const sim = post.simulation;
    const opcoes = [
      h('option', { value: '' }, '— sem país —'),
      ...[...new Set([...livres, participante.countryId].filter(Boolean))]
        .map((id) => paisPorId(id) || { id, name: id, flag: '' })
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((pais) =>
          h(
            'option',
            { value: pais.id, selected: pais.id === participante.countryId },
            `${pais.flag || ''} ${pais.name}${sim.priorityCountryIds.includes(pais.id) ? ' ★' : ''}`,
          ),
        ),
    ];

    return h(
      'div',
      { class: 'participant' },
      h('span', { class: 'participant__name' }, participante.name),
      h(
        'select',
        {
          style: { maxWidth: '230px' },
          'aria-label': `País de ${participante.name}`,
          onchange: async (event) => {
            try {
              post = await api.setParticipantCountry(post.id, participante.id, event.target.value || null);
              desenharSimulacao();
              desenharLog();
            } catch (err) {
              toastErro(err.message);
              desenharSimulacao();
            }
          },
        },
        ...opcoes,
      ),
      h(
        'button',
        {
          class: 'icon-btn',
          style: { color: 'var(--danger)', width: '34px', height: '34px' },
          'aria-label': `Remover ${participante.name}`,
          title: 'Remover',
          onclick: async () => {
            const ok = await confirmar({
              titulo: 'Remover participante',
              mensagem: `${participante.name} sairá da lista desta simulação.`,
              confirmar: 'Remover',
            });
            if (!ok) return;
            try {
              const resposta = await api.removeParticipant(post.id, participante.id);
              post = resposta.post;
              desenharSimulacao();
              desenharLog();
              toastOk('Participante removido.');
            } catch (err) {
              toastErro(err.message);
            }
          },
        },
        '✕',
      ),
    );
  }

  /* -------------------------------------------------------- ações --- */

  async function adicionarPessoa() {
    const nome = await pedirTexto({
      titulo: 'Adicionar pessoa',
      rotulo: 'Nome do aluno',
      placeholder: 'Nome completo',
      confirmar: 'Adicionar',
    });
    if (!nome) return;
    try {
      const resposta = await api.addParticipant(post.id, nome);
      post = resposta.post;
      const pais = resposta.participant.countryId ? paisPorId(resposta.participant.countryId) : null;
      toastOk(pais ? `${resposta.participant.name} entrou e recebeu ${pais.name}.` : `${resposta.participant.name} foi adicionado(a).`);
      if (resposta.autoAdded) {
        toast(`O país "${resposta.autoAdded.name}" foi adicionado à simulação para caber mais um participante.`, {
          tipo: 'aviso',
          duracao: 8000,
        });
      }
      desenharSimulacao();
      desenharLog();
    } catch (err) {
      toastErro(err.message);
    }
  }

  async function refazerSorteio() {
    const ok = await confirmar({
      titulo: 'Refazer sorteio',
      mensagem: 'Todos os países já designados serão sorteados de novo entre os participantes atuais.',
      confirmar: 'Refazer sorteio',
    });
    if (!ok) return;
    try {
      const { warnings } = await api.redraw(post.id);
      warnings?.forEach((aviso) => toast(aviso, { tipo: 'aviso', duracao: 8000 }));
      toastOk('Sorteio refeito.');
      await carregar();
    } catch (err) {
      toastErro(err.message);
    }
  }

  async function encerrar() {
    const ok = await confirmar({
      titulo: 'Encerrar sessão',
      mensagem:
        post.simulation.assignmentMode === 'sorteio'
          ? 'Ninguém mais poderá entrar e os países serão sorteados agora.'
          : 'Ninguém mais poderá entrar. As escolhas já feitas continuam valendo.',
      confirmar: 'Encerrar',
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

  async function excluir() {
    const ok = await confirmar({
      titulo: 'Excluir post',
      mensagem: `"${post.title}" será apagado junto com a lista de participantes e o histórico.`,
      confirmar: 'Excluir',
    });
    if (!ok) return;
    try {
      await api.deletePost(post.id);
      toastOk('Post excluído.');
      navegar('#/admin/editar');
    } catch (err) {
      toastErro(err.message);
    }
  }

  function desenharLog() {
    render(
      areaLog,
      h(
        'section',
        { class: 'section' },
        h('div', { class: 'section__title' }, 'Histórico'),
        h('ul', { class: 'log' }, ...post.log.map((entrada) => h('li', {}, formatLog(entrada)))),
      ),
      h('div', { class: 'floating-spacer' }),
    );
  }

  // Atualizações de outros usuários só reconstroem as áreas dinâmicas, para não
  // apagar o que o administrador está digitando no formulário.
  const parar = ouvir(async (evento) => {
    if (evento.type !== 'post:updated' || evento.postId !== postId) return;
    try {
      post = await api.getPost(postId);
      desenharSimulacao();
      desenharLog();
    } catch {
      /* ignora: a próxima atualização tenta de novo */
    }
  });

  carregar();
  return () => parar();
}
