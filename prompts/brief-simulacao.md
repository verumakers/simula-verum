Layout:
Ao abrir o site ele vai ter um fundo branco, o logotipo centralizado em cima e um campo grande no meio “Insira seu nome”, esse campo irá permitir apenas letras, ao escrever o nome, com no mínimo 3 caracteres, o botão na direita do campo que estava em baixa opacidade e escrito “Entrar”, irá ter sua opacidade mudada para 100% e se tornará clicável, também haverá um botão abaixo do campo escrito “Entrar como administrador”, esse será melhor descrito na funcionalidade “Administrador”. O site não terá um banco de dados para login, apenas para o login do administrador, o aluno poderá escrever qualquer nome e será aceito.
Na tela inicial também haverá um botão com um icone de Qr code, que ao ser apertado expandirá um Qr code com o link do site por completo na tela e embaixo dele estará escrito “Aperte em qualquer lugar para sair”, ao apertar em qualquer lugar o Qr code irá diminuir rapidamente até desaparecer.
Ao entrar no site como aluno, a interface será de uma lista de posts feitos pelo administrador, existirão dois tipos de posts, os com um tom mais esverdeado, os “Textos”, e os com tom mais avermelhado, as “Simulações”.
Na parte superior esquerda haverá um icone de 3 barras, que ao serem clicadas abrirão uma sidebar, o nome atual do usuário aparecerá em cima, haverá a opção “Menu”, selecionada por padrão, três possibilidades de cores para o site, discutido posteriormente, e uma parte para “Sair”, em que ao ser clicado volta para a página inicial, de login.

Funcionalidades:
- Post Simulação:
Esse tipo de post, com um tom levemente avermelhado de fundo, poderá estar ativado, com uma bola vermelha pulsando (ficando grande e pequena), ou desativado, em que não haverá bola vermelha. Ele terá um título mostrado por completo (Não haverá reticências, o título deve sempre ser mostrado por completo) e abaixo do título mostrando quantas pessoas estão inscritas. Ao aluno clicar no post, uma página será aberta com o título acima, o texto principal e anexos posteriormente, haverá um botão verde escrito “Participar”, caso a Simulação ainda esteja ativa, esse botão “Participar” é flutuante e deve acompanhar a tela do aluno independentemente se ele escrolar ou não. Ao escrolar para baixo no post, aparecerá a lista dos alunos participantes em tempo real, não esquecer de adicionar uma parte vazia embaixo para o botão flutuante “Participar” não omitir nenhuma informação. Caso o post de simulação esteja ativo, nenhum país será designado para o aluno, apenas aparecerá a lista de alunos. Ao ser encerrado, o botão “Participar” será desativado, e os países selecionados serão sorteados para cada aluno. 
Haverá um log no fim da página com data e horário de criação e datas de edição. Por exemplo:
- Criado no dia 06/08/2025 às 14:32
- Editado no dia 06/08/2025 às 15:27
- Editado no dia 07/08/2025 às 13:41
- Sorteio refeito no dia 08/08/2025 às 10:12

- Post Texto
Nesse post, com um tom avermelhado ao fundo, terá um layout bem parecido com o post simulação, no menu principal ele terá um título mostrado por completo, ao ser clicado mostrará o título acima, o texto principal e alguns anexos. A única diferença real é que não haverá o botão “Participar”, ele deve ser estritamente usado caso o administrador queira mandar algo para os alunos mas sem precisar abrir uma sessão de Simulação, podem ser notícias, avisos, etc.
Haverá o mesmo log que existe nos posts de simulação

- Cores
Ao clicar nas 3 barras à esquerda e abrir a side bar, aparecerá escrito “Cores” e embaixo 4 cores. A branca, selecionada por padrão, a preta, que é o modo escuro máximo, uma azul escuro, parecido com o azul do modo escuro do twitter, e um azul claro (#baf1ff para o fundo principal e #87e7ff para o fundo da sidebar)

- Administrador
Se na página inicial o usuário colocar o nome e senha corretos, abrirá uma página para o administrador, inicialmente ela será igual ao do usuário normal, mas no canto inferior direito aparecerá um botão para edição (Um ícone de papel e caneta) e um para criar posts (ícone de +).

- Edição de Administrador
Ao clicar no botão de edição uma nova página será aberta mostrando todos os posts existentes, os posts poderão ser excluídos ou, ao clicar neles neles, o texto, anexos e usuários do post poderão ser editados. O administrador poderá:
- Adicionar pessoas posteriormente em posts de simulações, ele irá apertar em um “+” abaixo da lista de nomes, escrever o nome da pessoa e um país que foi selecionado pelo administrador será sorteado para esse novo usuário automaticamente.
- Remover alguém do post de simulação, haverá um X ao lado do nome de cada inscrito para removê-lo.
- Refazer o sorteio de países.
- Trocar os países selecionados para essa simulação, etc.
- Editar o texto, o título e os anexos, isso vale tanto para post simulação quanto para post texto.
Todas as alterações, seja edição de texto, adição ou remoção de pessoas, repetição do sorteio, etc. serão mostrados no final da página com data e hora

- Criar novo post
Se o Administrador clicar no ícone de +, aparecerá duas opções, o de Texto e o de Simulações.
  No modo de post de texto haverá um campo para o título, um campo para o texto. Deverão haver coisas como: texto entre *texto* fica negrito, texto entre **texto** fica itálico, texto entre _texto_ fica sublinhado, links ficam sublinhados e azuis. Deve ser possível anexar imagens ao post.
  No modo de Simulação há todas as funcionalidades do modo de Texto, mas o administrador terá mais opções como:
- Selecionar países. O site terá um banco de dados para países, estados, etc. que seja possível para o Administrador editar. O administrador poderá escolher quais dos países poderão ser sorteados para esse post e também poderá colocar prioridade em alguns países em serem selecionados (Por exemplo: Ele poderá escolher 15 países mesmo que só tenham 10 pessoas participando, mas se o administrador quiser que os Estados Unidos sempre participem, ele poderá escolher esse país para sempre ser sorteado. O número de países selecionados deverá sempre ser maior ou igual do que o número de participantes. Haverá uma opção (um botão/funcionalidade) em que, se alguém for se inscrever e o número de pessoas participando já for igual ao número de países selecionados, um país aleatório será selecionado, entrará na lista de países selecionados pelo administrador e será designado para o novo participante, isso deve ser notificado para o novo participante e para o administrador, caso o administrador deixe essa opção desativada, o novo participante não conseguirá entrar e será enviada uma notificação para ele entrar em contato com o Administrador para um novo país ser adicionado manualmente.
- Ordem de chegada ou sorteio, esse termo pode se contradizer com textos anteriores, mas ele se sobrepõe. O administrador pode escolher duas formas para os países serem designados: ou os países já serão exibidos e quem logar primeiro vai pode escolher um dos países disponíveis, ou a pessoa irá apenas selecionar que vai participar e ao encerrar o post, os países serão sorteados e distribuídos.

Ao abrir o site o logotipo deve estar centralizado em cima com um campo de escrita no meio com "Insira seu nome" e um botão embaixo para "Entrar como administrador", o fundo é totalmente branco.
Caso a pessoa (aluno, não administrador) digite o nome dela, uma nova página irá abrir - não são necessárias senhas, nem existirá um banco de dados para salvar as contas se não a do administrador, esses nomes somente serão salvos temporariamente no navegador do usuário para ele poder interagir com o site e o nome dele identificar ele. Essa página que foi aberta mostrará uma sessão principal destinada à posts feitos pelo administrador.
- Funcionalidade de post: O administrador terá a capacidade de enviar posts para o site, o principal deles é a "Simulação". 
No tipo de post "Simulação", será criada uma sessão em que os alunos, ao fazerem login com seus nomes, poderão clicar para participar, assim que ele entrar na "Simulação" o nome dele aparecerá na lista de participantes da simulação. Assim que todos os alunos que irão participar estiverem logados, o administrador irá encerrar a sessão, com o encerramento da sessão o site irá sortear, dentre os países que o administrador selecionou, para cada aluno participante um país. Também deverá haver a opção de prioridade, em que o administrador pode selecionar alguns países como prioridade para serem designados para os alunos (Por exemplo: O administrador poderá selecionar para que os Estados Unidos sempre sejam designados para alguém, independentemente da ordem de entrada na Simulação, ou seja, isso não significa que eles devem ser sorteador primeiro, mas sim que devem ser sortados para alguém em algum momento).  No post de Simulação também deve haver alguns campos: Um para o título da Simulação, outro para o texto em si, que só poderá ser acessado ao enviar 
Também deverá haver a opção de prioridade, em que o administrador pode selecionar alguns países como prioridade para serem designados para os alunos (Por exemplo: O administrador poderá selecionar para que os Estados Unidos sempre sejam designados para alguém, independentemente da ordem de entrada na Simulação, ou seja, isso não significa que eles devem ser sorteador primeiro, mas sim que devem ser sortados para alguém em algum momento).  No post de Simulação também deve haver alguns campos: Um para o título da Simulação, outro para o texto em si, que só poderá ser acessado ao enviar 


