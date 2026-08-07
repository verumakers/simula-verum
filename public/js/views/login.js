// Tela inicial: fundo branco, logotipo no topo, campo grande "Insira seu nome"
// com o botão "Entrar" ao lado, "Entrar como administrador" abaixo e o botão de
// QR code com o link do site.

import { h, render } from '../dom.js';
import { icons } from '../icons.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { toastErro } from '../ui.js';
import { reapresentar } from '../realtime.js';

const NOME_MIN = 3;

// Apenas letras (com acento), espaço, hífen e apóstrofo.
const PROIBIDOS = /[^\p{L}\s'-]/gu;

function nomeValido(valor) {
  const limpo = valor.trim();
  return limpo.length >= NOME_MIN && /^[\p{L}][\p{L}\s'-]*$/u.test(limpo);
}

export function renderLogin(root, { navegar }) {
  document.body.dataset.screen = 'login';

  const input = h('input', {
    type: 'text',
    id: 'nome',
    placeholder: 'Insira seu nome',
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: false,
    maxlength: 60,
    'aria-label': 'Insira seu nome',
  });

  const botaoEntrar = h('button', { class: 'btn btn--primary btn--dimmed', disabled: true }, 'Entrar');
  const erro = h('div', { class: 'login__error', role: 'alert' });
  const areaAdmin = h('div', { class: 'login__center', style: { gap: '10px' } });

  function atualizarBotao() {
    const ok = nomeValido(input.value);
    botaoEntrar.disabled = !ok;
    botaoEntrar.classList.toggle('btn--dimmed', !ok);
  }

  input.addEventListener('input', () => {
    // O campo aceita apenas letras: qualquer outro caractere é descartado
    // mantendo a posição do cursor.
    const posicao = input.selectionStart;
    const limpo = input.value.replace(PROIBIDOS, '');
    if (limpo !== input.value) {
      input.value = limpo;
      input.setSelectionRange(Math.max(0, posicao - 1), Math.max(0, posicao - 1));
    }
    erro.textContent = '';
    atualizarBotao();
  });

  function entrar() {
    const nome = input.value.trim().replace(/\s+/g, ' ');
    if (!nomeValido(nome)) {
      erro.textContent = `Escreva seu nome com pelo menos ${NOME_MIN} letras.`;
      return;
    }
    store.setName(nome);
    store.clearAdmin();
    reapresentar();
    navegar('#/menu');
  }

  botaoEntrar.addEventListener('click', entrar);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') entrar();
  });

  /* ------------------------------------------------- login do admin --- */

  let formAdminAberto = false;

  function alternarFormAdmin() {
    formAdminAberto = !formAdminAberto;
    if (!formAdminAberto) {
      render(areaAdmin);
      return;
    }

    const usuario = h('input', {
      type: 'text',
      placeholder: 'Usuário do administrador',
      autocomplete: 'username',
      value: input.value.trim(),
    });
    const senha = h('input', { type: 'password', placeholder: 'Senha', autocomplete: 'current-password' });
    const enviar = h('button', { type: 'submit', class: 'btn btn--primary' }, 'Entrar como administrador');

    const form = h(
      'form',
      {
        class: 'admin-form',
        onsubmit: async (event) => {
          event.preventDefault();
          enviar.disabled = true;
          enviar.textContent = 'Entrando...';
          try {
            const sessao = await api.login(usuario.value.trim(), senha.value);
            store.setAdmin(sessao.token, sessao.username);
            reapresentar();
            navegar('#/menu');
          } catch (err) {
            erro.textContent = err.message;
            senha.value = '';
            senha.focus();
          } finally {
            enviar.disabled = false;
            enviar.textContent = 'Entrar como administrador';
          }
        },
      },
      usuario,
      senha,
      enviar,
    );

    render(areaAdmin, form);
    (usuario.value ? senha : usuario).focus();
  }

  /* --------------------------------------------------------- layout --- */

  render(
    root,
    h(
      'main',
      { class: 'login' },
      h('div', { class: 'login__logo' }, h('img', { src: '/assets/logo.svg', alt: 'Simula Verum' })),
      h(
        'div',
        { class: 'login__center' },
        h('div', { class: 'login__row' }, input, botaoEntrar),
        erro,
        h(
          'button',
          { class: 'login__admin', type: 'button', onclick: alternarFormAdmin },
          'Entrar como administrador',
        ),
      ),
      areaAdmin,
      h(
        'div',
        { class: 'login__bottom' },
        h(
          'button',
          {
            class: 'icon-btn',
            'aria-label': 'Mostrar QR code com o link do site',
            title: 'QR code do site',
            onclick: abrirQrCode,
          },
          icons.qrcode(),
        ),
      ),
    ),
  );

  atualizarBotao();
  input.focus();
}

/* --------------------------------------------------------- QR code --- */

/** Abre o QR code em tela cheia; um toque em qualquer lugar o encolhe. */
export async function abrirQrCode() {
  const link = location.origin + location.pathname.replace(/index\.html$/, '');
  const area = h('div', { class: 'qr-overlay__code' }, h('div', { class: 'hint' }, 'Gerando...'));

  const overlay = h(
    'div',
    { class: 'qr-overlay', role: 'dialog', 'aria-label': 'QR code do site' },
    h(
      'div',
      { class: 'qr-overlay__inner' },
      area,
      h('div', { class: 'qr-overlay__url' }, link),
      h('div', { class: 'qr-overlay__hint' }, 'Aperte em qualquer lugar para sair'),
    ),
  );

  const fechar = () => {
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 230);
    document.removeEventListener('keydown', aoTeclar);
    document.body.classList.remove('no-scroll');
  };
  const aoTeclar = () => fechar();

  overlay.addEventListener('click', fechar);
  document.addEventListener('keydown', aoTeclar);
  document.body.classList.add('no-scroll');
  document.getElementById('overlays').append(overlay);

  try {
    const resposta = await fetch(`/api/qrcode?text=${encodeURIComponent(link)}`);
    if (!resposta.ok) throw new Error('falha');
    area.innerHTML = await resposta.text();
  } catch {
    render(area, h('div', { class: 'hint' }, 'Não foi possível gerar o QR code.'));
    toastErro('Não foi possível gerar o QR code.');
  }
}
