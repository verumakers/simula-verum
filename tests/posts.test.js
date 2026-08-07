import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { usarBancoTemporario, capturarErro } from './helpers.js';

const banco = usarBancoTemporario('posts');

let posts;
let db;

before(async () => {
  db = await import('../server/db.js');
  posts = await import('../server/lib/posts.js');
  db.load();
});

after(async () => {
  await db.flush();
  banco.limpar();
});

beforeEach(() => {
  db.getDb().posts = [];
});

const PAISES = ['c_br', 'c_us', 'c_fr', 'c_cn'];

function criarSimulacao(overrides = {}) {
  return posts.createPost({
    type: 'simulacao',
    title: 'Simulação de teste',
    body: 'corpo',
    simulation: { selectedCountryIds: PAISES, ...overrides },
  });
}

/* ------------------------------------------------------------ nomes --- */

test('nome de aluno aceita letras, acentos, espaço, hífen e apóstrofo', () => {
  assert.ok(posts.isValidStudentName('Ana'));
  assert.ok(posts.isValidStudentName('José da Silva'));
  assert.ok(posts.isValidStudentName("D'Ávila Mendes-Souza"));
});

test('nome de aluno recusa números, símbolos e menos de 3 letras', () => {
  assert.ok(!posts.isValidStudentName('An'));
  assert.ok(!posts.isValidStudentName('Ana123'));
  assert.ok(!posts.isValidStudentName('user@teste'));
  assert.ok(!posts.isValidStudentName(''));
});

test('sanitizeName só normaliza espaços e tamanho', () => {
  assert.equal(posts.sanitizeName('  Ana   Souza  '), 'Ana Souza');
  assert.equal(posts.sanitizeName('a'.repeat(80)).length, 60);
});

test('nome com caractere inválido é recusado em vez de corrigido em silêncio', () => {
  const post = criarSimulacao();
  assert.throws(() => posts.joinSimulation(post.id, { name: 'Ana 123', clientId: 'c1' }), /Nome inválido/);
  assert.equal(post.simulation.participants.length, 0);
});

/* ------------------------------------------------------------ posts --- */

test('post de texto nasce com o log "Criado"', () => {
  const post = posts.createPost({ type: 'texto', title: 'Aviso', body: 'texto' });
  assert.equal(post.type, 'texto');
  assert.equal(post.log.length, 1);
  assert.equal(post.log[0].text, 'Criado');
  assert.ok(!post.simulation);
});

test('post sem título é recusado', () => {
  assert.throws(() => posts.createPost({ type: 'texto', title: '   ' }), /título é obrigatório/);
});

test('edição registra no log quais campos mudaram', () => {
  const post = posts.createPost({ type: 'texto', title: 'Aviso', body: 'a' });
  posts.updatePost(post.id, { title: 'Aviso novo', body: 'b' });
  const ultima = post.log.at(-1).text;
  assert.match(ultima, /^Editado/);
  assert.match(ultima, /título/);
  assert.match(ultima, /texto/);
});

test('excluir post remove do banco', () => {
  const post = posts.createPost({ type: 'texto', title: 'Some' });
  posts.deletePost(post.id);
  assert.throws(() => posts.findPost(post.id), /não encontrado/);
});

/* ------------------------------------------------------- simulação --- */

test('aluno entra na simulação e aparece na lista', () => {
  const post = criarSimulacao();
  const { participant } = posts.joinSimulation(post.id, { name: 'Ana Souza', clientId: 'cli-1' });
  assert.equal(participant.name, 'Ana Souza');
  assert.equal(post.simulation.participants.length, 1);
  assert.match(post.log.at(-1).text, /Ana Souza entrou/);
});

test('o mesmo aluno não entra duas vezes', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'cli-1' });
  assert.throws(() => posts.joinSimulation(post.id, { name: 'Ana', clientId: 'cli-2' }), /já está participando/);
  assert.throws(() => posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'cli-1' }), /já está participando/);
});

test('enquanto a simulação está ativa nenhum país é revelado', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'cli-1' });
  const visao = posts.publicView(post);
  assert.equal(visao.simulation.participants[0].countryId, null);
});

test('encerrar a sessão sorteia os países e bloqueia novas entradas', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2' });

  posts.closeSimulation(post.id);

  assert.equal(post.simulation.status, 'encerrada');
  const designados = post.simulation.participants.map((p) => p.countryId);
  assert.equal(designados.filter(Boolean).length, 2);
  assert.equal(new Set(designados).size, 2);
  assert.ok(post.log.some((l) => l.text === 'Sorteio realizado'));
  assert.throws(() => posts.joinSimulation(post.id, { name: 'Carla', clientId: 'c3' }), /já foi encerrada/);
});

test('a visão pública mostra os países depois do encerramento', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.closeSimulation(post.id);
  assert.ok(posts.publicView(post).simulation.participants[0].countryId);
});

test('refazer o sorteio grava "Sorteio refeito" no histórico', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.closeSimulation(post.id);
  posts.redraw(post.id);
  assert.equal(post.log.at(-1).text, 'Sorteio refeito');
});

test('aluno pode sair da simulação enquanto ela está ativa', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.leaveSimulation(post.id, { clientId: 'c1' });
  assert.equal(post.simulation.participants.length, 0);
  assert.match(post.log.at(-1).text, /saiu da simulação/);
});

/* ---------------------------------------------- lotação e auto-add --- */

test('sem vaga e com auto-adição desligada, a entrada é recusada com orientação', () => {
  const post = criarSimulacao({ selectedCountryIds: ['c_br'], autoAddCountry: false });
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  const erro = capturarErro(() => posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2' }));
  assert.match(erro.message, /contato com o administrador/);
  assert.equal(erro.code, 'SEM_VAGA');
});

test('com auto-adição ligada, um país novo entra na lista e todos são avisados', () => {
  const post = criarSimulacao({ selectedCountryIds: ['c_br'], autoAddCountry: true });
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  const resultado = posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2' });

  assert.ok(resultado.autoAdded, 'um país deve ter sido adicionado');
  assert.equal(post.simulation.selectedCountryIds.length, 2);
  assert.deepEqual(
    resultado.notifications.map((n) => n.audience).sort(),
    ['admin', 'participant'],
    'o aluno e o administrador são notificados',
  );
  assert.ok(post.log.some((l) => l.text.includes('adicionado automaticamente')));
});

test('o número de países selecionados não pode ficar abaixo do de participantes', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2' });
  assert.throws(
    () => posts.updatePost(post.id, { simulation: { selectedCountryIds: ['c_br'] } }),
    /pelo menos 2 países/,
  );
});

/* ------------------------------------------- administração da lista --- */

test('administrador adiciona alguém depois do sorteio e o país sai na hora', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.closeSimulation(post.id);

  const { participant } = posts.addParticipant(post.id, { name: 'Carla Dias' });
  assert.ok(participant.countryId, 'o novo participante já entra com país');
  const usados = post.simulation.participants.map((p) => p.countryId);
  assert.equal(new Set(usados).size, usados.length, 'sem país repetido');
  assert.match(post.log.at(-1).text, /Carla Dias foi adicionado\(a\) pelo administrador e recebeu/);
});

test('administrador remove alguém da lista', () => {
  const post = criarSimulacao();
  const { participant } = posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.removeParticipant(post.id, participant.id);
  assert.equal(post.simulation.participants.length, 0);
  assert.match(post.log.at(-1).text, /removido\(a\) pelo administrador/);
});

test('administrador troca o país de um participante', () => {
  const post = criarSimulacao();
  const { participant } = posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.closeSimulation(post.id);
  const outro = PAISES.find((id) => id !== participant.countryId);
  posts.setParticipantCountry(post.id, participant.id, outro);
  assert.equal(post.simulation.participants[0].countryId, outro);
  assert.match(post.log.at(-1).text, /passou a representar/);
});

test('não é possível dar a duas pessoas o mesmo país', () => {
  const post = criarSimulacao();
  const a = posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' }).participant;
  const b = posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2' }).participant;
  posts.closeSimulation(post.id);
  assert.throws(
    () => posts.setParticipantCountry(post.id, a.id, post.simulation.participants.find((p) => p.id === b.id).countryId),
    /já está com/,
  );
});

test('tirar um país da seleção deixa o participante sem país', () => {
  const post = criarSimulacao();
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' });
  posts.closeSimulation(post.id);
  const designado = post.simulation.participants[0].countryId;
  posts.updatePost(post.id, {
    simulation: { selectedCountryIds: PAISES.filter((id) => id !== designado) },
  });
  assert.equal(post.simulation.participants[0].countryId, null);
});

/* ------------------------------------------------ ordem de chegada --- */

test('na ordem de chegada o aluno precisa escolher um país', () => {
  const post = criarSimulacao({ assignmentMode: 'ordem_chegada' });
  const erro = capturarErro(() => posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' }));
  assert.match(erro.message, /Escolha um país/);
  assert.ok(erro.choices.length > 0);
});

test('na ordem de chegada o país escolhido fica com o aluno na hora', () => {
  const post = criarSimulacao({ assignmentMode: 'ordem_chegada' });
  const { participant } = posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1', countryId: 'c_br' });
  assert.equal(participant.countryId, 'c_br');
  assert.equal(posts.publicView(post).simulation.participants[0].countryId, 'c_br');
});

test('na ordem de chegada não dá para pegar um país já escolhido', () => {
  const post = criarSimulacao({ assignmentMode: 'ordem_chegada' });
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1', countryId: 'c_br' });
  assert.throws(
    () => posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2', countryId: 'c_br' }),
    /não está disponível/,
  );
});

test('na ordem de chegada as prioridades são oferecidas primeiro', () => {
  const post = criarSimulacao({ assignmentMode: 'ordem_chegada', priorityCountryIds: ['c_us'] });
  const erro = capturarErro(() => posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1' }));
  assert.deepEqual(erro.choices, ['c_us']);
});

test('mudar o modo de designação e a entrada automática aparece no histórico', () => {
  const post = criarSimulacao();
  posts.updatePost(post.id, { simulation: { assignmentMode: 'ordem_chegada', autoAddCountry: true } });
  const ultima = post.log.at(-1).text;
  assert.match(ultima, /modo ordem de chegada/);
  assert.match(ultima, /entrada automática de países ligada/);
});

test('entrada recusada não deixa país sobrando na simulação', () => {
  // Modo ordem de chegada, lotado e com auto-adição ligada: se o aluno mandar um
  // país que não é o recém-sorteado, a entrada falha e a lista não pode crescer.
  const post = criarSimulacao({
    assignmentMode: 'ordem_chegada',
    selectedCountryIds: ['c_br'],
    autoAddCountry: true,
  });
  posts.joinSimulation(post.id, { name: 'Ana', clientId: 'c1', countryId: 'c_br' });
  const antes = [...post.simulation.selectedCountryIds];

  assert.throws(
    () => posts.joinSimulation(post.id, { name: 'Bruno', clientId: 'c2', countryId: 'c_us' }),
    /não está disponível/,
  );

  assert.deepEqual(post.simulation.selectedCountryIds, antes, 'nenhum país foi incluído à toa');
  assert.equal(post.simulation.participants.length, 1);
});
