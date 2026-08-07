// Formatação do texto dos posts.
//
// A convenção é a definida no brief (e não a do Markdown):
//   *texto*   -> negrito
//   **texto** -> itálico
//   _texto_   -> sublinhado
//   links     -> azuis e sublinhados
//
// Módulo sem dependência de DOM, para poder ser testado no Node.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

// URLs com esquema explícito ou começando por "www.".
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()"']+[^\s<>()"'.,;:!?]/gi;

// Marcador interno para proteger os links das outras substituições. É um
// caractere de controle, removido do texto de entrada logo no começo.
const MARK = '\u0000';

function linkify(text, placeholders) {
  return text.replace(URL_RE, (match) => {
    const href = match.startsWith('www.') ? `https://${match}` : match;
    const token = `${MARK}${placeholders.length}${MARK}`;
    placeholders.push(
      `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(match)}</a>`,
    );
    return token;
  });
}

function applyMarks(text) {
  // A ordem importa: ** antes de *, senão o itálico nunca casa.
  return text
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<em>$1</em>')
    .replace(/\*(?=\S)([^*\n]*?\S)\*/g, '<strong>$1</strong>')
    .replace(/_(?=\S)([^_\n]*?\S)_/g, '<u>$1</u>');
}

function restore(text, placeholders) {
  return text.replace(new RegExp(`${MARK}(\\d+)${MARK}`, 'g'), (_, index) => placeholders[Number(index)]);
}

/**
 * Converte o texto do post em HTML seguro (o conteúdo do usuário é escapado
 * antes de qualquer tag ser introduzida).
 * @param {string} source
 * @returns {string}
 */
export function renderRichText(source) {
  const placeholders = [];
  const clean = String(source ?? '').split(MARK).join('');
  const withLinks = linkify(clean, placeholders);
  const escaped = escapeHtml(withLinks);
  const marked = applyMarks(escaped);

  const paragraphs = marked
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.replace(/\n/g, '<br />')}</p>`)
    .join('');

  return restore(paragraphs, placeholders);
}

/** Versão em texto puro, para prévias curtas. */
export function toPlainText(source) {
  return String(source ?? '')
    .replace(/\*\*([\s\S]*?)\*\*/g, '$1')
    .replace(/\*([^*\n]*?)\*/g, '$1')
    .replace(/_([^_\n]*?)_/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
