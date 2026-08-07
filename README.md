# Simula Verum

Plataforma de simulações (modelo ONU) e textos para uma turma. O professor
publica posts, os alunos entram só com o nome e recebem países — sorteados no
encerramento da sessão ou escolhidos por ordem de chegada.

Implementa o brief em `prompts/brief-simulacao.md`.

## Como rodar

```bash
npm install
npm start           # http://localhost:3000
```

Outros comandos:

```bash
npm run dev                 # reinicia sozinho a cada alteração
npm test                    # 117 testes (regras, API, tempo real e interface)
npm run seed:reset          # zera o banco (mantém só o banco de países)
npm run seed:reset -- --sim # zera e cria posts de exemplo
```

### Administrador

Na primeira execução o administrador é criado e as credenciais aparecem no
terminal. O padrão é **`admin` / `simulaverum`**. Para definir outro:

```bash
ADMIN_USER=professor ADMIN_PASSWORD=uma-senha-boa npm start
```

A senha também pode ser trocada dentro do site (menu lateral → *Trocar senha*).
Ela é guardada com `scrypt` + salt, nunca em texto puro.

### Variáveis de ambiente

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `PORT` | `3000` | Porta HTTP |
| `HOST` | `0.0.0.0` | Interface de rede (o padrão aceita acesso pela rede local) |
| `SIMULA_DATA_DIR` | `./data` | Onde ficam `db.json` e as imagens enviadas |
| `ADMIN_USER` / `ADMIN_PASSWORD` | `admin` / `simulaverum` | Credenciais na criação do banco |

### Usando na sala de aula

Rode o servidor na máquina do professor e abra o site pelo IP dessa máquina
(ex.: `http://192.168.0.10:3000`). O botão de QR code na tela inicial mostra
exatamente o endereço aberto no navegador — os alunos apontam a câmera e entram.

## Como funciona

Alunos **não têm conta**: o nome fica no `localStorage` do navegador, junto de um
identificador aleatório que reconhece a mesma pessoa entre recarregamentos. O
único login com senha é o do administrador.

### Tipos de post

| | Post de **Texto** | Post de **Simulação** |
| --- | --- | --- |
| Cor do cartão | esverdeado | avermelhado |
| Conteúdo | título, texto, imagens | idem |
| Participação | não tem | botão flutuante "Participar" |
| Sessão | — | ativa (bola vermelha pulsando) ou encerrada |
| Países | — | sorteio no encerramento ou escolha por ordem de chegada |

Os dois têm histórico no fim da página, com data e hora de cada alteração:

```
- Criado no dia 06/08/2025 às 14:32
- Editado (título, texto) no dia 06/08/2025 às 15:27
- Ana Souza entrou na simulação no dia 07/08/2025 às 13:41
- Sorteio refeito no dia 08/08/2025 às 10:12
```

### Formatação do texto

A convenção é a do brief, **não** a do Markdown:

| Você escreve | Aparece |
| --- | --- |
| `*texto*` | **negrito** |
| `**texto**` | *itálico* |
| `_texto_` | <u>sublinhado</u> |
| `https://exemplo.com` | link azul e sublinhado, abre em outra aba |

Todo texto do usuário é escapado antes de virar HTML.

### Designação de países

O administrador escolhe, por simulação:

- **quais** entidades podem ser sorteadas (o banco vem com 196 países e 6
  organizações, e é editável em *Banco de países*);
- **prioridades** (a estrela ★): países que precisam ser designados a alguém;
- **como** designar:
  - *Sorteio no encerramento* — o aluno só marca presença; ao encerrar a sessão,
    o site distribui os países. Nenhum país aparece antes disso.
  - *Ordem de chegada* — os países ficam visíveis e quem entra primeiro escolhe.
    As prioridades são oferecidas primeiro; quando acabam, o resto é liberado.
- **o que fazer quando lotar** (todos os países ocupados):
  - opção ligada: um país novo é sorteado do banco, entra na lista e é designado
    ao aluno — com aviso para ele e para o administrador;
  - opção desligada: a entrada é recusada com a orientação de procurar o
    administrador.

O número de países selecionados nunca fica abaixo do número de participantes: a
validação roda na criação, na edição e na entrada de cada aluno.

Depois do encerramento o administrador ainda pode adicionar pessoas (o país sai
na hora), remover, trocar o país de alguém ou refazer o sorteio inteiro.

### Cores

Quatro paletas no menu lateral: **branca** (padrão), **preta** (escuro máximo),
**azul escuro** (estilo Twitter) e **azul claro** (`#baf1ff` no fundo, `#87e7ff`
na sidebar). A escolha fica salva no navegador. A tela de login é sempre branca,
como pede o brief.

### Tempo real

Um WebSocket em `/ws` avisa as abas abertas quando um post muda — é assim que a
lista de participantes cresce sozinha durante a sessão. As notificações de país
adicionado automaticamente vão só para o aluno envolvido e para o administrador.
Se a conexão cair, o cliente reconecta sozinho.

## Estrutura

```
server/
  index.js            Express + estáticos + WebSocket + tratamento de erros
  db.js               Persistência em JSON (gravação atômica) e hash de senha
  lib/
    posts.js          Regras dos posts: criar, editar, entrar, encerrar, sortear
    draw.js           Sorteio de países (funções puras)
    auth.js           Sessões do administrador
    realtime.js       Distribuição dos eventos por WebSocket
    logs.js           Entradas do histórico
  routes/             posts, countries, uploads, auth, qrcode/notificações
  seed/countries.js   Banco inicial de países e organizações
public/
  index.html
  css/                themes.css (as 4 paletas) e app.css
  js/
    main.js           Rotas por hash
    api.js            Cliente HTTP
    store.js          Nome do aluno, tema e token do administrador
    realtime.js       WebSocket com reconexão
    richtext.js       Formatação do texto dos posts
    dom.js ui.js      Criação de elementos, toasts, modais, sidebar
    views/            login, feed, post e telas do administrador
    components/       formulário de post e seletor de países
tests/                117 testes (node:test + jsdom)
data/                 db.json e uploads (fora do git)
```

## Testes

```bash
npm test
```

Cobrem as regras de sorteio (inclusive a garantia das prioridades, repetida 200
vezes por causa da aleatoriedade), a formatação de texto, as regras de post, a
API HTTP de ponta a ponta, os eventos de tempo real e a interface — a tela de
login, os cartões do feed, a página do post e as telas do administrador rodam em
jsdom contra um servidor de verdade.

## Decisões e pontos em aberto

Dois trechos do brief se contradizem; a escolha foi a seguinte:

1. **Cor do post de Texto.** A primeira descrição diz que Textos são
   esverdeados e Simulações avermelhadas; mais adiante o Texto aparece como
   avermelhado. Ficou **verde para Texto, vermelho para Simulação**, que é a
   única leitura em que os dois tipos se distinguem.
2. **Quantidade de cores.** Um trecho fala em três opções, outro lista quatro
   (branca, preta, azul escuro e azul claro). Ficaram **as quatro**.

Outras decisões que o brief não fixava:

- **Nomes repetidos**: dois alunos com o mesmo nome na mesma simulação são
  recusados, já que é o nome que identifica cada um na lista.
- **Nomes inválidos**: o campo de login só aceita letras (com acento), espaço,
  hífen e apóstrofo. O servidor recusa o que estiver fora disso em vez de
  corrigir em silêncio.
- **Prioridade no modo ordem de chegada**: como cada aluno escolhe livremente e a
  sessão pode fechar com menos gente do que países, a única forma de garantir a
  regra é oferecer os países de prioridade primeiro.
- **Sair da simulação**: o aluno pode se retirar enquanto a sessão está aberta.
- **Reabrir sessão**: o administrador pode reabrir uma simulação encerrada; os
  países já designados são mantidos.
