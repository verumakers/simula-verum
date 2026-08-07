// Estado do navegador.
//
// Alunos não têm conta: o nome fica apenas no localStorage, junto de um
// identificador aleatório que permite reconhecer a mesma pessoa entre abas e
// recarregamentos. O token do administrador também fica aqui.

const KEYS = {
  name: 'sv.nome',
  clientId: 'sv.clientId',
  theme: 'sv.tema',
  adminToken: 'sv.adminToken',
};

export const TEMAS = [
  { id: 'branco', label: 'Branca' },
  { id: 'preto', label: 'Preta' },
  { id: 'azul-escuro', label: 'Azul escuro' },
  { id: 'azul-claro', label: 'Azul claro' },
];

const TEMA_PADRAO = 'branco';

function ler(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function gravar(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* navegação privada / storage bloqueado: o site segue funcionando na sessão */
  }
}

function novoClientId() {
  const id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/-/g, '');
  gravar(KEYS.clientId, id);
  return id;
}

const listeners = new Set();

export const store = {
  name: ler(KEYS.name) || '',
  clientId: ler(KEYS.clientId) || novoClientId(),
  theme: TEMAS.some((t) => t.id === ler(KEYS.theme)) ? ler(KEYS.theme) : TEMA_PADRAO,
  adminToken: ler(KEYS.adminToken) || '',
  notifications: [],

  get isAdmin() {
    return Boolean(this.adminToken);
  },

  get isLogged() {
    return Boolean(this.name);
  },

  setName(name) {
    this.name = name;
    gravar(KEYS.name, name || null);
    this.emit();
  },

  setAdmin(token, username) {
    this.adminToken = token;
    gravar(KEYS.adminToken, token || null);
    if (username) this.setName(username);
    this.emit();
  },

  clearAdmin() {
    this.adminToken = '';
    gravar(KEYS.adminToken, null);
    this.emit();
  },

  setTheme(theme) {
    if (!TEMAS.some((t) => t.id === theme)) return;
    this.theme = theme;
    gravar(KEYS.theme, theme);
    aplicarTema(theme);
    this.emit();
  },

  logout() {
    this.name = '';
    this.adminToken = '';
    gravar(KEYS.name, null);
    gravar(KEYS.adminToken, null);
    this.notifications = [];
    this.emit();
  },

  on(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  emit() {
    for (const listener of listeners) listener(this);
  },
};

export function aplicarTema(theme = store.theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const cor = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (cor) meta.setAttribute('content', cor);
  }
}
