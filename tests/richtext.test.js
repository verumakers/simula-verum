import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRichText, escapeHtml, toPlainText } from '../public/js/richtext.js';

test('*texto* vira negrito', () => {
  assert.equal(renderRichText('olha o *destaque* aqui'), '<p>olha o <strong>destaque</strong> aqui</p>');
});

test('**texto** vira itálico (convenção do brief, não a do Markdown)', () => {
  assert.equal(renderRichText('um **termo** técnico'), '<p>um <em>termo</em> técnico</p>');
});

test('_texto_ vira sublinhado', () => {
  assert.equal(renderRichText('leia o _guia_'), '<p>leia o <u>guia</u></p>');
});

test('as três marcações convivem na mesma linha', () => {
  assert.equal(
    renderRichText('*a* **b** _c_'),
    '<p><strong>a</strong> <em>b</em> <u>c</u></p>',
  );
});

test('links viram âncoras que abrem em outra aba', () => {
  const html = renderRichText('veja https://www.un.org/pt/ hoje');
  assert.match(html, /<a href="https:\/\/www\.un\.org\/pt\/" target="_blank" rel="noopener noreferrer">/);
});

test('links começando com www. ganham https://', () => {
  const html = renderRichText('acesse www.onu.org.br');
  assert.match(html, /href="https:\/\/www\.onu\.org\.br"/);
  assert.match(html, />www\.onu\.org\.br</);
});

test('pontuação final não entra no link', () => {
  const html = renderRichText('link: https://exemplo.com/pagina.');
  assert.match(html, /href="https:\/\/exemplo\.com\/pagina"/);
  assert.match(html, /<\/a>\.<\/p>/);
});

test('marcações não são aplicadas dentro de URLs', () => {
  const html = renderRichText('https://exemplo.com/a_b_c');
  assert.match(html, /href="https:\/\/exemplo\.com\/a_b_c"/);
  assert.ok(!html.includes('<u>'));
});

test('HTML do usuário é escapado', () => {
  const html = renderRichText('<script>alert(1)</script>');
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('aspas e & também são escapados', () => {
  assert.equal(escapeHtml('a & "b" <c> \'d\''), 'a &amp; &quot;b&quot; &lt;c&gt; &#39;d&#39;');
});

test('linhas em branco separam parágrafos e quebras simples viram <br>', () => {
  assert.equal(renderRichText('linha 1\nlinha 2\n\nparágrafo 2'), '<p>linha 1<br />linha 2</p><p>parágrafo 2</p>');
});

test('texto vazio devolve string vazia', () => {
  assert.equal(renderRichText(''), '');
  assert.equal(renderRichText(null), '');
});

test('asteriscos soltos não viram marcação', () => {
  assert.equal(renderRichText('2 * 3 = 6'), '<p>2 * 3 = 6</p>');
});

test('itálico com várias palavras e acentos', () => {
  assert.equal(renderRichText('**Ação da ONU**'), '<p><em>Ação da ONU</em></p>');
});

test('toPlainText remove as marcações', () => {
  assert.equal(toPlainText('*a* **b** _c_  d'), 'a b c d');
});
