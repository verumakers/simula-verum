// Criar post: primeiro escolhe o tipo (Texto ou Simulação), depois o formulário.

import { h, render } from '../dom.js';
import { api } from '../api.js';
import { cabecalho, toastErro, toastOk } from '../ui.js';
import { formularioPost } from '../components/postForm.js';

export function renderAdminCreate(root, { navegar, voltar, tipoInicial = null }) {
  document.body.dataset.screen = 'app';
  const conteudo = h('main', { class: 'page editor' });
  render(root, cabecalho({ titulo: 'Criar post', voltar }), conteudo);

  function escolherTipo() {
    render(
      conteudo,
      h('h2', { class: 'section__title', style: { marginTop: '20px' } }, 'Que tipo de post você quer criar?'),
      h(
        'div',
        { class: 'type-choice' },
        h(
          'button',
          { class: 'texto', onclick: () => abrirFormulario('texto') },
          h('strong', {}, 'Texto'),
          h('span', {}, 'Avisos, notícias e materiais. Sem lista de participantes e sem sorteio de países.'),
        ),
        h(
          'button',
          { class: 'simulacao', onclick: () => abrirFormulario('simulacao') },
          h('strong', {}, 'Simulação'),
          h('span', {}, 'Abre uma sessão: os alunos entram, aparecem na lista e recebem países.'),
        ),
      ),
    );
  }

  function abrirFormulario(tipo) {
    render(conteudo, h('div', { class: 'empty' }, 'Carregando países...'));
    api
      .listCountries()
      .then((paises) => {
        const formulario = formularioPost({ tipo, paises });
        const salvar = h('button', { class: 'btn btn--primary' }, 'Publicar');

        salvar.addEventListener('click', async () => {
          const dados = formulario.ler();
          if (!dados.title) {
            toastErro('Escreva um título para o post.');
            return;
          }
          if (tipo === 'simulacao' && !dados.simulation.selectedCountryIds.length) {
            toastErro('Selecione ao menos um país para a simulação.');
            return;
          }
          salvar.disabled = true;
          salvar.textContent = 'Publicando...';
          try {
            const post = await api.createPost(dados);
            toastOk('Post publicado.');
            navegar(`#/post/${post.id}`);
          } catch (err) {
            toastErro(err.message);
            salvar.disabled = false;
            salvar.textContent = 'Publicar';
          }
        });

        render(
          conteudo,
          h(
            'div',
            { class: 'section__title', style: { marginTop: '18px' } },
            tipo === 'simulacao' ? 'Nova simulação' : 'Novo texto',
          ),
          formulario.element,
          h(
            'div',
            { class: 'modal__actions' },
            h('button', { class: 'btn', onclick: escolherTipo }, 'Trocar tipo'),
            salvar,
          ),
        );
        formulario.focar();
      })
      .catch((err) => {
        toastErro(err.message);
        escolherTipo();
      });
  }

  if (tipoInicial) abrirFormulario(tipoInicial);
  else escolherTipo();
}
