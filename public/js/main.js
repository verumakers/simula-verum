// Ponto de entrada: tema, rotas e conexão em tempo real.

import { store, aplicarTema } from './store.js';
import { api } from './api.js';
import { toast } from './ui.js';
import { conectar, ouvir, reapresentar } from './realtime.js';
import { renderLogin } from './views/login.js';
import { renderFeed } from './views/feed.js';
import { renderPost } from './views/post.js';
import { renderAdminList } from './views/adminList.js';
import { renderAdminPost } from './views/adminPost.js';
import { renderAdminCreate } from './views/adminCreate.js';
import { renderAdminCountries } from './views/adminCountries.js';
import { renderAdminNotifications, renderAdminPassword } from './views/adminMisc.js';

const root = document.getElementById('app');
let limparTela = null;

aplicarTema();
conectar();

function navegar(hash) {
  if (location.hash === hash) desenhar();
  else location.hash = hash;
}

const voltar = () => {
  if (history.length > 1) history.back();
  else navegar('#/menu');
};

async function sair() {
  if (store.isAdmin) {
    try {
      await api.logout();
    } catch {
      /* mesmo sem resposta do servidor, a sessão local é encerrada */
    }
  }
  store.logout();
  reapresentar();
  navegar('#/');
}

/** Rotas: cada entrada devolve (opcionalmente) uma função de limpeza. */
function desenhar() {
  limparTela?.();
  limparTela = null;

  const hash = location.hash || '#/';
  const partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const contexto = { navegar, voltar, sair };

  // Sem nome salvo, só existe a tela de login.
  if (!store.isLogged) {
    limparTela = renderLogin(root, contexto);
    window.scrollTo(0, 0);
    return;
  }

  const soAdmin = partes[0] === 'admin';
  if (soAdmin && !store.isAdmin) {
    toast('Essa área é só do administrador.', { tipo: 'erro' });
    location.hash = '#/menu';
    return;
  }

  switch (partes[0]) {
    case 'post':
      limparTela = renderPost(root, { ...contexto, postId: partes[1] });
      break;
    case 'admin':
      switch (partes[1]) {
        case 'editar':
          limparTela = renderAdminList(root, contexto);
          break;
        case 'post':
          limparTela = renderAdminPost(root, { ...contexto, postId: partes[2] });
          break;
        case 'criar':
          limparTela = renderAdminCreate(root, contexto);
          break;
        case 'paises':
          limparTela = renderAdminCountries(root, contexto);
          break;
        case 'notificacoes':
          limparTela = renderAdminNotifications(root, contexto);
          break;
        case 'senha':
          limparTela = renderAdminPassword(root, contexto);
          break;
        default:
          location.hash = '#/menu';
          return;
      }
      break;
    case 'menu':
    default:
      limparTela = renderFeed(root, contexto);
  }

  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', desenhar);

// Sessão de administrador pode ter expirado enquanto a aba estava fechada.
async function conferirSessao() {
  if (!store.adminToken) return;
  try {
    const { isAdmin } = await api.me();
    if (!isAdmin) {
      store.clearAdmin();
      toast('Sua sessão de administrador expirou. Entre de novo.', { tipo: 'aviso' });
      desenhar();
    } else {
      carregarNotificacoes();
    }
  } catch {
    /* offline: mantém o que está salvo */
  }
}

async function carregarNotificacoes() {
  try {
    store.notifications = await api.notifications();
  } catch {
    /* silencioso */
  }
}

// Notificações vindas do servidor viram toasts.
ouvir((evento) => {
  if (evento.type !== 'notification') return;
  toast(evento.message, { tipo: 'aviso', titulo: evento.title, duracao: 9000 });
  if (store.isAdmin) carregarNotificacoes();
});

if (!location.hash) location.hash = store.isLogged ? '#/menu' : '#/';
desenhar();
conferirSessao();
