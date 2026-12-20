# Roteiro: "Shelfport, dois meses e três nomes"

Versão 3, 20/12/2026, até a v0.70.0 (20/12/2026). Narração em primeira pessoa (Gustavo), frases curtas, para ler em voz
alta. Cada fato tem prova em `LINHA-DO-TEMPO.md`; o material de cada cena está em `MATERIAL.md` (mesmo
número de cena). Números marcados com **[conferir]** mudam com o tempo: atualize antes de gravar.

Regras de tela para o vídeo inteiro:

- Só a tela do Shelfport, do site e do GitHub. Nada de interface, logo ou som de console, e nada de arte da
  Ubisoft quando falar do nome.
- Biblioteca gravada só com jogos de nome limpo (sem patch, mod, tradução, "cheat" ou código de disco).
  Evitar close em capa com logo de console na faixa.
- Borrar qualquer caminho com nome de usuário do Windows (`C:\Users\...`).
- Nunca mostrar de onde vêm jogos, ROMs, BIOS ou firmware.

---

## Versão longa (11:50, 16:9)

### Gancho (0:00 a 0:22)

**Cena 0.1** (14 s)
- **Narração:** "Esse programa nasceu numa madrugada de outubro. No primeiro dia, ele teve dezesseis versões, todas ainda só no meu PC. Em dois meses, mudou de nome duas vezes e de ícone cinco."
- **Na tela:** os seis ícones em corte seco, meio segundo cada, do "R" laranja até o bichinho de pixel. Fecha no logo atual.

**Cena 0.2** (8 s)
- **Narração:** "Essa é a história do Shelfport. O que deu certo, o que eu joguei fora e os números de verdade."
- **Na tela:** a faixa dos seis ícones lado a lado; título "Shelfport: dois meses, três nomes".

### Ato 1: um lugar só (0:22 a 1:50)

**Cena 1.1** (28 s)
- **Narração:** "Tem gente que pega jogos de console e refaz o código para eles rodarem direto no PC, sem emulador. Isso se chama port nativo. Cada port mora num GitHub diferente. E cada um pede a sua cópia do jogo de um jeito: uma ROM de tal região, um dump de tal versão. Eu queria um lugar só para isso."
- **Na tela:** a tabela "Ports verificados" do README, com a coluna "Você fornece" em destaque.

**Cena 1.2** (20 s)
- **Narração:** "Eu falo logo de cara: a maior parte do código é escrita por IA. O Claude programa, o Codex revisa, e eu testo no Windows. A comunidade de recomp desconfia de projeto feito com IA, e tem motivo. Então está escrito no README."
- **Na tela:** a seção "Como é feito" do README, com a frase sobre IA marcada.

**Cena 1.3** (25 s)
- **Narração:** "O primeiro commit é de 19 de outubro, meia-noite e trinta e cinco. Antes das quatro da manhã já eram nove versões. À noite vieram mais sete. Dezesseis versões no primeiro dia: capas, perfis, backup dos saves, conquistas. E um detalhe: o meu PC nem tem o compilador. Quem monta o programa é o GitHub. Quando dá erro, fica vermelho lá."
- **Na tela:** terminal com `git log --reverse` do dia 19, os horários em destaque; depois a lista de execuções do GitHub Actions.

**Cena 1.4** (15 s)
- **Narração:** "No dia seguinte saiu a primeira versão pública, a 0.18. O nome era RecompHUB. E a cara era essa: capas cinza, só com o nome do jogo."
- **Na tela:** a biblioteca da 0.18 (capas vazias) e o primeiro site, escuro, "Os ports nativos de jogos de console, num lugar só."

### Ato 2: procurando uma cara (1:50 a 2:38)

**Cena 2.1** (20 s)
- **Narração:** "Esse primeiro site tinha cara de modelo pronto. Na mesma noite eu pedi outra coisa. Virou um manual de jogo: papel, tinta preta, um vermelho só e uma ficha técnica. Gostei tanto que o programa ganhou a mesma cara na versão 0.20."
- **Na tela:** transição do site escuro para o site "manual"; zoom na ficha técnica; a casca do programa na 0.20, em vermelho.

**Cena 2.2** (28 s)
- **Narração:** "E vieram coisas que eu queria como jogador. O programa avisa antes se o seu PC não roda o port. Quando o jogo fecha com erro, ele lê o que o próprio Windows anotou e explica o que provavelmente aconteceu. E tudo passou a funcionar com controle: segurar o botão do meio traz o programa de volta de dentro do jogo."
- **Na tela:** gravação da página de um port com o aviso "Seu PC"; a explicação "O jogo fechou com erro"; a biblioteca navegada com o controle (pode aparecer na mão, sem close no logo).

### Ato 3: virou outra coisa (2:38 a 4:46)

**Cena 3.1** (18 s)
- **Narração:** "Em 24 de outubro o projeto mudou de tamanho. Eu não queria só os ports. Queria a Steam, a Epic e a GOG na mesma estante. Sem login: o programa só lê o que já está no disco."
- **Na tela:** aba Jogos de PC com o filtro de loja.

**Cena 3.2** (18 s)
- **Narração:** "Com isso, um nome novo: Black Flag. Eu fui avisado de que era o subtítulo de um Assassin's Creed e nome de banda. Eu quis assim mesmo. Guarda essa informação."
- **Na tela:** ícone do "R" vira a bandeira vermelha; a casca do programa com "Black Flag" em vermelho.

**Cena 3.3** (20 s)
- **Narração:** "Às três e vinte e sete da manhã do dia 25 entraram os emuladores. Dezesseis, para vinte e quatro consoles, baixados das páginas oficiais. A BIOS o programa confere, mas nunca baixa."
- **Na tela:** aba Emuladores rolando devagar (sem parar em textos sobre chaves ou firmware).

**Cena 3.4** (17 s)
- **Narração:** "Dez horas depois, a cara mudou de novo. Preto e dourado, as seções grandes no alto, as capas crescendo quando você escolhe. Foi aí que ele começou a parecer um console."
- **Na tela:** comparação das quatro cascas (0.1, 0.20, 0.28, 0.42), destacando a última; depois a biblioteca de demonstração da 0.48.

**Cena 3.5** (27 s)
- **Narração:** "Vieram as conquistas, com aviso por cima do jogo: da Steam, do RetroAchievements e até lidas do save de alguns ports. O Donkey Kong 64 ficou de fora de propósito. O formato do save dele ainda não foi todo mapeado, e ler errado ia dar conquista falsa. Melhor sem conquista do que com conquista falsa."
- **Na tela:** o aviso de conquista do Shelfport e o do RetroAchievements entrando; depois a lista de conquistas da página do jogo.

**Cena 3.6** (28 s)
- **Narração:** "Veio também um logo: uma caveira na bandeira, com os olhos feitos de um direcional e de quatro botões. As ideias saíram de um gerador de imagem; o desenho final foi refeito em vetor. E um site novo. Repara nas capas: Maré Negra, Coroa de Ferro. São jogos que não existem. Nesse dia saiu a versão 0.48, juntando tudo desde a 0.26."
- **Na tela:** a bandeira vermelha vira a caveira dourada; o site de quatro abas, "A sua estante de jogos, com cara de console."; zoom na grade de capas inventadas.

### Ato 4: a estante (4:46 a 5:48)

**Cena 4.1** (25 s)
- **Narração:** "Em novembro veio a ideia que ia dar nome ao programa, mesmo que eu ainda não soubesse. As capas viraram caixas de jogo, de pé, numa estante. Cada console com a sua caixa. A ideia veio de um projeto aberto chamado Boxshelf. Só a ideia: nenhuma linha de código dele veio para cá."
- **Na tela:** a estante atual com o foco passando de caixa em caixa.

**Cena 4.2** (15 s)
- **Narração:** "E a caixa vira. No verso, como numa caixa de verdade: quanto tempo você jogou, quando foi a última vez, se você zerou."
- **Na tela:** a caixa virando (tecla F ou Y do controle) e o verso.

**Cena 4.3** (22 s)
- **Narração:** "Agora, o erro que eu mais quero que você não repita. Entre o fim de outubro e o começo de dezembro eu fiz quinze versões. Nenhuma foi publicada. Estavam prontas, paradas no meu PC. Ninguém usa o que não foi publicado."
- **Na tela:** `gh release list` com o buraco entre a 0.48 e a 0.63; um contador passando de 0.49 a 0.63.

### Ato 5: o espelho (5:48 a 7:52)

**Cena 5.1** (27 s)
- **Narração:** "Primeiro de dezembro. Eu pedi um relatório honesto. O Claude e o Codex escreveram separados, sem ver o do outro, e depois debateram. Os números: zero estrelas. Uns dezenove downloads, somando todas as versões. Quatro visitas em catorze dias. O problema não era falta de recurso. Ninguém de fora conseguia achar, confiar ou entender o programa."
- **Na tela:** a tabela "Onde estamos" do relatório, com os números entrando um por um.

**Cena 5.2** (35 s)
- **Narração:** "E vieram três avisos. Um: lembra do nome? Em 2026 saiu o remake Assassin's Creed Black Flag Resynced. Procurar 'Black Flag' só trazia a Ubisoft. E uma bandeira pirata, num programa que pede a sua própria cópia do jogo, passava a mensagem errada. Dois: parte da comunidade de recomp rejeita projeto feito com IA. O Discord do N64Recomp, por exemplo, não divulga esses projetos. Três: o Windows avisa que o instalador não tem assinatura. Muita gente desiste ali."
- **Na tela:** os três avisos em texto, um de cada vez, sobre o logo da caveira escurecido. Sem arte da Ubisoft.

**Cena 5.3** (25 s)
- **Narração:** "Naquela noite eu troquei de nome. A primeira ideia, Portshelf, já existia em dois projetos. Shelfport, quando eu procurei, não tinha nenhum. Shelf é estante, que já era a cara do programa. E port é port. O instalador novo tira o Black Flag sozinho. Biblioteca, saves e atalhos continuam."
- **Na tela:** "BLACK FLAG" se desfaz e vira "SHELFPORT"; trecho da nota da release 0.64.

**Cena 5.4** (15 s)
- **Narração:** "Na mesma versão, o programa aprendeu inglês. Um dicionário de mil setecentas e noventa frases, sem mexer nas sete mil linhas da interface."
- **Na tela:** Configurações > Geral > Idioma, trocando de Português para English.

**Cena 5.5** (22 s)
- **Narração:** "O logo saiu na mesma noite, em três tentativas, em vinte e cinco minutos. Duas caixas. Depois, entre quatro caminhos, eu escolhi a vitrine. E pedi um bichinho: um cartucho com olhos. A primeira versão dele lembrava demais um alienígena de fliperama famoso. Foi refeito."
- **Na tela:** os ícones 4, 5 e 6 com os horários 22:48, 22:59 e 23:13.

### Ato 6: cara de console (7:52 a 10:56)

**Cena 6.1** (30 s)
- **Narração:** "A aba Comunidade passou a se atualizar sozinha, a cada duas horas, pelo próprio GitHub. E apareceu um problema de verdade: ondas de projetos com cara de golpe. 'GTA 6 PC port' sem nenhuma versão. Dezenas de contas com o mesmo texto. Agora eles ficam escondidos, numa lista que avisa: parecem isca."
- **Na tela:** Comunidade > Situação > "Escondidos, parecem isca", com o aviso vermelho. Nomes borrados; nenhum link aberto.

**Cena 6.2** (18 s)
- **Narração:** "Aí eu pedi requinte. O modo janela mais parecido com um videogame. Virou isso. E o Modo TV ganhou a arte do jogo na tela inteira, e trocar de jogo virou uma animação."
- **Na tela:** a tela Início da 0.67 com o foco andando na fileira; depois o Modo TV trocando de jogo.

**Cena 6.3** (35 s)
- **Narração:** "O projeto também ganhou uma pequena equipe de agentes de IA. Um procura ports novos. Um cuida do design. Um confere cada mudança antes de chegar em mim. E um escreveu o roteiro deste vídeo. Em dezembro eu testei uma rodada de ideias: o designer e o pesquisador propõem em dupla, o técnico diz se dá para fazer, e eu decido. Tudo fica num quadro. Dali saíram cinco novidades na versão 0.68."
- **Na tela:** a pasta `.claude/agents` com os sete arquivos, o cursor para em `roteirista.md`; o quadro `docs/ideias/QUADRO.md` com a coluna "Situação".

**Cena 6.4** (28 s)
- **Narração:** "O técnico ainda achou um bug que eu nem sabia que tinha. Escolher a placa de vídeo de um jogo apagava o Auto HDR do Windows daquele jogo. Corrigido na mesma versão. E a página do jogo virou um palco, e os emuladores ganharam uma sala, com um botão que sempre leva ao próximo passo."
- **Na tela:** a linha T1 do quadro; a página do jogo em palco; a Sala dos consoles. Sem close na BIOS e nada de onde baixar.

**Cena 6.5** (35 s)
- **Narração:** "Dois dias depois, pedi ideias que nenhum concorrente tivesse. Uma a gente procurou e não achou. Começou um jogo de Nintendo 64 no emulador? O programa acha o save e continua no port, de onde você parou. Só com o seu clique, com backup antes, e em três jogos por enquanto. E dá para jogar com convidados: quem entra pela internet não toma mais o lugar de quem está no PC."
- **Na tela:** o aviso "Traga seu progresso" na página do Banjo-Kazooie; a aba de um emulador na 0.69, com a cena e as abas do lado; a lista de jogadores na página do jogo. Letreiro: "0.69".

**Cena 6.6** (38 s)
- **Narração:** "Aí eu conheci o Mango, outro launcher de recomps, de código aberto. Mandei o link e pedi: compara, traz o que for bom, mas usando o nosso código. Nada de copiar. O Claude e o Codex leram, e deu para aprender. Agora o programa guarda os saves antes de atualizar um port, e pede para o jogo fechar com calma. E apareceu um erro nosso: com um disco desligado, jogos de loja podiam sumir da biblioteca. Corrigido na 0.70."
- **Na tela:** a página do Mango no GitHub, com o nome e a licença MIT; a decisão 115 no repositório; "Disco desconectado" num jogo; o Álbum de capturas. Letreiro: "0.70. Ideia vista no Mango, código nosso."

### Fecho (10:56 a 11:50)

**Cena 7.1** (14 s)
- **Narração:** "Três nomes. Seis ícones. Quatro sites. Da versão 0.1 à 0.70 em sessenta e três dias."
- **Na tela:** a faixa dos ícones; os quatro sites em grade; a biblioteca 0.18, 0.48 e a atual lado a lado.

**Cena 7.2** (20 s)
- **Narração:** "E quarenta e dois downloads. Zero estrelas. **[conferir]** O site até tem um contador, mas o número de downloads só aparece a partir de mil, e o de estrelas a partir de cinquenta. Por enquanto, ele fica escondido. Esse capítulo eu quero escrever com quem usa."
- **Na tela:** os números em branco sobre preto; o capítulo "Em números" do site, sem a linha do contador.

**Cena 7.3** (20 s)
- **Narração:** "Se você joga ports no PC, baixa o Shelfport. É grátis e o código é aberto. Se gostou, deixa uma estrela no GitHub. Se tiver uma ideia, abre uma issue. O link está na descrição."
- **Na tela:** o site atual, "Seus jogos. Uma estante.", com o botão Baixar; o endereço do repositório.

---

## Corte curto (75 s, vertical 9:16)

Legenda grande em todas as cenas (muita gente vê sem som). As capturas são 16:10: enquadrar o centro ou
usar a captura inteira sobre fundo desfocado.

| # | Tempo | Narração | Na tela |
|---|---|---|---|
| C1 | 0–4 s | "Esse programa mudou de nome duas vezes em dois meses." | Os seis ícones em corte seco, um por meio segundo |
| C2 | 4–15 s | "Começou como RecompHUB, numa madrugada. Dezesseis versões no primeiro dia." | `git log` com os horários do dia 19; a biblioteca cinza da 0.18 |
| C3 | 15–28 s | "Virou Black Flag: Steam, Epic, GOG, dezesseis emuladores. Preto e dourado." | A casca vermelha vira a dourada; a biblioteca de demonstração da 0.48 |
| C4 | 28–42 s | "Depois de quinze versões sem publicar, o relatório: zero estrelas, quatro visitas. E o nome batia com um Assassin's Creed." | A tabela "Onde estamos" com os números; "BLACK FLAG" riscado |
| C5 | 42–56 s | "Virou Shelfport. Estante e port. As capas viraram caixas, e a caixa vira." | O bichinho de pixel; a caixa virando na estante |
| C6 | 56–70 s | "Hoje ele tem cara de console. A maior parte do código é escrita com IA, e isso está no README. Outro launcher aberto, o Mango, deu boas ideias. O código é nosso." | Tela Início atual; o Modo TV trocando de jogo; a frase do README; a página do Mango no GitHub |
| C7 | 70–75 s | "É grátis e aberto. Link na bio." | Logo atual e o endereço do site |

## Notas de produção

- **Ritmo:** um corte a cada 3 a 6 s nas montagens; nas comparações antes/depois, segurar 2 s parado antes do wipe.
- **Trilha:** instrumental eletrônica calma, de banco livre de royalties, mais baixa sob a narração. Um som curto de "clique" nas trocas de ícone. Nenhuma faixa conhecida nem som de console.
- **Legendas:** português, com versão em inglês para o corte curto.
- **Revisão do Codex (16/12):** pediu explicar "port nativo" para quem chega, deixar claro que as 16 versões do primeiro dia não foram públicas, não generalizar sobre a comunidade e dizer como as iscas são reconhecidas. Tudo incorporado.
- **Versão 3 (20/12):** entraram as cenas 6.5 (0.69) e 6.6 (0.70). Para caber, a 2.3 foi para dentro da 2.2, a 3.7 para dentro da 3.6, e a 5.6 saiu (o uso de IA já está na 1.2). Esta versão não passou pelo Codex.
- **Mango:** falar com respeito, sem comparar quem é melhor. Nada do programa dele foi instalado nem copiado.
- **A 0.70 ainda não tem teste relatado com jogos de verdade.** Não dizer "testado". Só gravar a cena 6.6 depois de ver cada recurso funcionando.
- **Atualizar antes de gravar:** números marcados **[conferir]** e a seção "A roteirizar" da `LINHA-DO-TEMPO.md`.
