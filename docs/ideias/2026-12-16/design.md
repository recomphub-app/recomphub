# Ideias do designer, rodada de 16/12/2026

Feito em 16/12/2026, depois de ler o `recomp.md` desta pasta inteiro, o `QUADRO.md` (vazio, primeira rodada),
`docs/DESIGN_CONSOLE.md`, `docs/EMULADORES_VISUAL.md`, as decisões 102 a 106, o `STATUS.md`, o
`IDEIAS_E_DIVULGACAO.md`, as telas em `ui/app.js` (Início, estante, página do jogo, Modo TV, Emuladores, tutorial,
"Onde você parou?", backups) e as capturas em `site/img`. O `tecnico.md` ainda não existia quando escrevi.

Pesquisa: Codex pelo `pesquisar.sh` (resposta bruta em `pesquisa/d1/codex.md`). O Gemini faltou: o
script não gravou a resposta dele (com `-o` relativo, o `gemini.md` vai para uma pasta temporária que não existe;
passar caminho absoluto resolve). Nada aqui depende dele. Conferi eu mesmo a diretriz de texto do Xbox (XAG 101) e a
extensão Splash Screen do Playnite. O que veio só do Codex está marcado "segundo o Codex".

Esboços (SVG leves, abrem no navegador): `esbocos/sala-dos-consoles.svg`, `esbocos/resumo-da-sessao.svg`,
`esbocos/edicoes-empilhadas.svg`.

Duas observações antes das ideias:
- **A parte 4 do `DESIGN_CONSOLE.md` ainda não entrou** (não há `--r-lg`, `--ring`, `--shadow-2`, `--text-2` no
  `style.css`; o `.emu-card` ainda tem a listra de 3px no topo). Várias ideias abaixo contam com esses tokens.
  Fazer essa parte primeiro barateia todas.
- **A página do jogo já tem uma aba chamada "Ajustes"** (vídeo, versão, atalhos, capas, desinstalar). Os ajustes do
  port (ideia 1 do pesquisador) não podem ganhar outra aba com o mesmo nome. Proposta na ideia 1, abaixo.

---

## Respostas ao pesquisador (a seção "Para o designer")

1. **Ajustes do port sem cara de Configurações do Windows.** Concordo com os grupos por LB/RB. O que tira a cara de
   formulário: nada de interruptor miúdo nem caixa de seleção. Cada linha tem 64 px de altura, rótulo à esquerda e o
   valor à direita entre setas ◀ ▶ (← → troca o valor, como nos menus de jogo); números viram uma barra de 10
   segmentos com o valor escrito ao lado; a explicação da linha em foco fica num rodapé fixo, não embaixo de cada
   linha. "Voltar ao que estava" fica no rodapé, sempre visível. Detalhes em "Como mostrar", ideia 1.
2. **Slots de save como fitas.** Sim, mas **não na estante** e **não no verso da caixa**. Na estante, uma caixa é um
   jogo; se slots virarem caixas, a estante passa a mentir sobre quantos jogos a pessoa tem. O verso já é denso
   (tempo, vezes, última vez, estado) e ganha só uma linha: "Arquivo em uso: História". As fitas moram na aba Saves.
   O progresso aparece como barra fina **e** como texto ("Jiggies 62/100"): a barra sozinha não diz nada a quem não
   enxerga cor ou não sabe o total.
3. **Vários ports como edições empilhadas atrás da capa.** Sim, e é melhor que tabela. Mas o selo não pode ser
   "Estável/Beta/Nightly" decidido por nós: o Shelfport não testou. O selo usa as palavras do próprio GitHub:
   **Versão** (release normal), **Pré-lançamento** (prerelease) e **Só código** (sem release). Esboço em
   `esbocos/edicoes-empilhadas.svg`.
4. **"Tudo certo, só avisando".** Três tons de aviso, um componente só (reaproveita a caixa de "O jogo fechou com
   erro" com um atributo `data-tone`): **calmo** (fundo `--panel-2`, ícone em `--info`, sem borda colorida, texto
   em `--text`), **pede ação** (ícone e título em `--warn`, um botão) e **erro** (o vermelho de hoje, só quando o
   jogo quebrou). "Projeto fora do ar" é calmo; "Steam Input" é pede ação.
5. **O momento do "Contar como foi".** Ele mora dentro do resumo que aparece ao fechar o jogo (minha ideia B), como
   a última linha, abaixo do "Onde você parou?", em texto e não em botão dourado. O recado continua sendo o
   principal. Regras: só para ports (catálogo e Comunidade), só se a sessão passou de 10 minutos, uma vez por versão
   do port, e nunca quando o jogo fechou com erro (aí manda a caixa de erro, que já tem o relatório). O protetor de
   tela é a melhor cena de abertura do vídeo: arte em tela cheia, devagar, sem interface.

---

## Como mostrar as ideias do pesquisador

### 1. Ajustes do port **[dupla]**
- **Onde:** na aba Ajustes que já existe, o primeiro bloco passa a ser "Opções do jogo (do próprio port)", só quando
  o port traz o `settings`. Ele mostra 3 linhas de resumo (resolução, FPS, tela cheia) e o botão "Mudar". O botão
  abre uma **folha lateral** que cobre 58% da largura pela direita, por cima da arte do jogo (no Modo TV, 100%).
- **Componente:** `.sheet` com abas LB/RB vindas dos `groups` do arquivo (Imagem, Controle, Áudio, Outros). Linhas
  de 64 px; valor com setas ◀ ▶; números em barra de 10 segmentos; rodapé com a explicação da linha em foco e
  os botões "Voltar ao que estava" e "Pronto". Grava ao sair da folha, com cópia antes, e diz: "Vale na próxima vez
  que o jogo abrir".
- **Tamanho:** no Modo TV, texto de pelo menos 26 px a 1080p, que é o mínimo da diretriz de texto do Xbox para
  console (https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101, conferido).
  Na janela, 16 px.
- **Depende** da conta do técnico (quantos ports trazem o arquivo). Se forem poucos, a folha espera.

### 2. Central de Mods para mais jogos
- Para o Harvest Moon 64 não há tela nova: a aba Mods passa a aparecer. O único acréscimo visual que vale: chips de
  tipo no alto da lista (Todos, Texturas, Traduções, Jogabilidade), no mesmo controle segmentado da estante. Para
  pacotes de textura, a miniatura grande do pacote no cartão (o ícone da Thunderstore é pequeno; não prometer
  "antes e depois").

### 3. Slots de save com nome e progresso **[dupla]**
- **Onde:** aba Saves, acima da lista de backups: uma fileira "Arquivos de jogo" de **fitas** (cartões de 120x150 px
  com o canto superior direito chanfrado, desenho nosso, nada de cartucho de fabricante). Na fita: nome, barra de
  4 px de progresso com o texto ao lado, data. A fita em uso tem o anel dourado e o selo "Em uso". A última é uma
  fita vazia tracejada: "Guardar como novo".
- **Trocar:** "Usar este" abre uma confirmação curta: "O arquivo em uso vira backup antes. Trocar?". A fita sobe e
  encaixa (240 ms; com menos movimento, só troca o anel).
- **Verso da caixa:** uma linha a mais, "Arquivo em uso: História".

### 4. `.recomp.json` e Handoff (fraca para a tela)
- Um selo "O projeto diz: jogável" ao lado dos selos do Shelfport seria confundido com o "Verificado". Mostrar só
  dentro da ficha do GitHub, como uma linha de texto: "Situação declarada pelo projeto: jogável". O ganho real é a
  conferência da cópia, que não precisa de visual novo.

### 5. Mesmo jogo, vários ports **[dupla]**
- **Na Comunidade:** um cartão por jogo, com duas lâminas finas deslocadas atrás da capa (4 px e 8 px, como cartas
  num maço) e o chip "3 ports".
- **Na página:** a capa à esquerda com as lâminas; à direita, as edições em lista, uma por linha, com selo (Versão,
  Pré-lançamento, Só código), última versão, data, tamanho, licença e o que você fornece. ↑ ↓ troca de edição, e a
  capa da frente vai para trás do maço em 220 ms. Nenhuma ordem de "melhor": a ordem é a data da última versão.
- Esboço: `esbocos/edicoes-empilhadas.svg`.

### 6. Projeto fora do ar **[dupla]**
- Faixa no tom **calmo** na página do jogo: um ícone de caixa fechada (desenho nosso), "O projeto saiu do GitHub em
  03/12. O que você instalou continua funcionando, e os saves estão no backup. Não haverá atualizações." Botões
  neutros: "Fazer backup agora" e "Abrir a pasta". Na estante, nada muda na caixa; no verso, "Projeto arquivado".

### 7. Steam Input atrapalhando **[dupla]**
- Faixa no tom **pede ação**, só quando a causa foi vista, dentro da explicação de fim de jogo que já existe. Os
  passos aparecem numerados, um por linha, em texto grande, e há um botão "Abrir na Steam". Sem desenho de controle
  de marca.

### 8. "Funcionou no meu PC?" **[dupla]**
- **Pedir:** a linha "Contar como foi" no resumo da sessão (ideia B, esboço `esbocos/resumo-da-sessao.svg`), com as
  regras da resposta 5.
- **Mostrar:** na página do port, um bloco "Em PCs como o seu" com até 3 relatos em cartões baixos: placa de vídeo
  em texto, um selo com palavra e cor ("Rodou", "Rodou com ajuste", "Não rodou") e a primeira frase do relato. O
  link leva à discussão. Os relatos da mesma marca de placa vêm primeiro, como o pesquisador propôs.

### 9. Link `shelfport://` (fraca para a tela)
- Quase invisível no programa, e está certo assim. No site, um botão secundário "Abrir no Shelfport" ao lado do
  link do GitHub; no programa, a página do port abre com um aviso curto "Aberto pelo site". Vale pela integração,
  não pelo visual.

### 10. Trazer a biblioteca de outro launcher (fraca sozinha, forte na primeira abertura)
- Como item de menu, quase ninguém acha. Dentro da primeira abertura (ideia G) vira um momento: "Achamos 6 ports em
  D:\Recomps. Adotar todos?", com as caixas entrando na estante. Fora disso, uma linha em Adicionar.

### 11. Protetor de tela **[dupla]**
- **Quando:** só no Modo TV, sem jogo aberto, com o Shelfport na frente, depois de 5 minutos parado (opção em
  Aparência: 2, 5, 10 minutos ou desligado; desligado por padrão, como o pesquisador quer).
- **O que passa:** a arte de fundo dos jogos jogados por último (opção: só favoritos), uma por vez, 14 s cada, com
  deslocamento lento de 3% e troca de 1,2 s. Embaixo, à esquerda: o nome em Archivo 900 e uma linha "2 h 11 min
  jogadas · Parei antes do chefe do templo". O recado do "Onde eu parei" é o que deixa isso nosso. Relógio
  pequeno no canto de baixo, à direita. Nenhum logo.
- **Sair:** qualquer botão ou tecla sai, e esse primeiro toque não faz mais nada (não abre jogo por engano). O foco
  volta no jogo que estava na tela: o protetor vira sugestão. Com menos movimento, só a troca, sem deslocamento.
  Depois de 30 minutos, a imagem escurece para 40% (tela OLED).
- **Inspiração:** o protetor do ES-DE (slideshow, só favoritos, abrir o jogo mostrado, https://docs.es-de.org/userguide/),
  o tempo ajustável e a prévia do Kodi (https://kodi.wiki/view/Settings/Interface/Screensaver) e, segundo o Codex,
  a atualização do Steam Big Picture de outubro de 2026, que trouxe slideshow de arte e protetor configurável (não
  conferi a nota).

---

## Ideias de visual e experiência

### A. O momento do Jogar
- **O que o jogador sente:** apertar Jogar vira um acontecimento. A caixa em foco cresce até a tela, a arte cobre
  tudo, e três linhas pequenas se confirmam uma a uma ("Arquivos conferidos", "Visual C++ ok", "Controle 1
  conectado"). Quando a janela do jogo aparece, tudo esmaece. Se o jogo não abrir, esta mesma tela vira a explicação
  do erro, sem pulo de tela.
- **Por que agora:** hoje o Jogar só troca o texto para "Abrindo…". As conferências da v0.27 já rodam, mas só
  aparecem quando algo falta. Um port leva de 2 a 10 s para mostrar a janela; esse tempo é de graça para o visual.
- **Inspiração:** a extensão Splash Screen do Playnite, que mostra a arte do jogo (ou um vídeo) ao iniciar
  (https://github.com/darklinkpower/PlayniteExtensionsCollection; só a ideia, nada de código).
- **Medidas:** fica no mínimo 600 ms e no máximo até a janela do jogo aparecer (ou 20 s). As linhas entram com 120 ms
  de diferença. Com menos movimento, só esmaecer. Não aparece ao abrir pela bandeja.
- **Esforço:** M.

### B. Resumo da sessão (o "Onde você parou?" crescido)
- **O que o jogador sente:** fechar o jogo deixa de ser só uma pergunta. Aparece um cartão: o tempo desta sessão em
  número grande, "+2 conquistas nesta sessão", "Backup feito" e o total no jogo; embaixo, os chips e o campo do
  recado; por último, para ports, "Contar como foi". É o fim de partida que o programa ainda não tem.
- **Por que agora:** os dados existem, mas espalhados: conquistas (aviso por cima do jogo), backup automático
  (v0.13), recado (v0.29). O diálogo de hoje mostra só a pergunta. E é a porta para a ideia 8 do pesquisador.
- **Inspiração:** as telas de fim de partida de jogos de corrida ou roguelike (ex.: Hades, Supergiant, 2020), que
  resumem o que mudou antes de seguir. Nenhum desenho copiado.
- **Esboço:** `esbocos/resumo-da-sessao.svg`. Sessões de menos de 2 minutos continuam sem cartão (regra que já existe).
- **Esforço:** M.

### C. Página do jogo em palco
- **O que o jogador sente:** da tela Início para a página do jogo, a sala continua a mesma. Hoje a página é um banner
  em cartão com tudo centralizado (`site/img/jogo.jpg`), e é a tela que mais parece site depois da decisão 103.
- **Proposta:** a arte em tela cheia por baixo da barra (os mesmos degradês do palco); a caixa à esquerda, mais
  baixa; nome em Archivo 900; a linha de números; Jogar e os círculos. Logo abaixo, uma fileira de **cartões de
  atividade**, cada um levando à sua aba: Onde você parou, Conquista mais perto, Último backup, Mods ligados,
  Capturas recentes. As abas viram o controle segmentado alinhado à esquerda (parte 3.8 do `DESIGN_CONSOLE.md`).
  A capa já "viaja" da estante para a página (decisão 80) e continua assim.
- **Por que agora:** é aqui que vão morar os ajustes do port, as fitas de save, as edições e os relatos. Arrumar a
  casa antes de mobiliar.
- **Inspiração:** o padrão de página do jogo com arte e cartões de atividade, comum a dashboards de console e ao
  modo Tela Cheia do Playnite (referências em `DESIGN_CONSOLE.md` 1.1 e 1.2).
- **Esforço:** G.

### D. Sala dos consoles (a tela Emuladores)
- **O que o jogador sente:** a integração com emuladores, de que o Gustavo mais gosta, ganha a vitrine que merece.
  Hoje é uma grade de cartões com listra colorida, botões em texto cinza e listas vermelhas do que falta
  (`site/img/emuladores.jpg`, `emu-falta.jpg`): cara de painel de servidor.
- **Proposta:** a mesma linguagem do Início. No palco, o console em foco com o fundo desenhado dele (o SVG da decisão
  102, grande e mais visível), o nome em Archivo 900, "Emulado pelo PCSX2 · versão 2.4", os números (jogos, horas) e
  uma **trilha de prontidão** de três passos: Emulador, BIOS/firmware, Jogos. Cada passo tem ponto e palavra; a cor
  só confirma o texto. Um botão dourado, que é **o próximo passo**: "Instalar o Xenia", "Abrir a pasta da BIOS" ou
  "Ver os 18 jogos". Embaixo, a fileira dos consoles: prontos primeiro, depois os que pedem algo, depois os de
  instalar (tracejados). O último tile é "Pastas e ajustes", que leva à caixa de pastas de hoje. O que falta de BIOS
  sai do vermelho e vai para o tom "pede ação", com a lista numa folha lateral.
- **Por que agora:** é o recurso que diferencia o Shelfport dos launchers de recomp, e o site também vai destacar.
- **Inspiração:** o carrossel de sistemas do ES-DE (programa MIT; os temas têm licenças próprias) e a coluna de
  sistemas do XMB do RetroArch (GPL, só referência), ambos em `EMULADORES_VISUAL.md`.
- **Esboço:** `esbocos/sala-dos-consoles.svg`.
- **Esforço:** M (o conteúdo e as ações já existem; muda a apresentação).

### E. Vista de lombadas
- **O que o jogador sente:** coleção grande parece coleção. Uma quarta densidade da estante mostra os jogos de lado,
  como numa prateleira de verdade: lombadas de 40 px com o nome na vertical, a cor tirada da capa e a sigla do
  console no alto. A lombada em foco desliza 24 px para fora e gira, mostrando a capa (reaproveita a caixa 3D da
  decisão 90).
- **Por que agora:** os emuladores trazem dezenas e centenas de jogos (18 só de PS2 na captura); as três densidades
  de caixa mostram de 12 a 24 jogos por tela. Com lombadas, cabem uns 30 por fileira em 1600 px. E o nome do
  programa é literalmente estante.
- **Inspiração:** prateleiras físicas de colecionadores; nenhum programa de referência.
- **Desempenho:** a lombada não carrega imagem (só a cor média da capa, guardada uma vez). Leve até com mil jogos.
- **Esforço:** M.

### F. O que chegou (novidades dentro do programa)
- **O que o jogador sente:** depois de atualizar, a primeira abertura mostra no palco um cartão "Shelfport 0.68
  chegou" com no máximo três novidades, cada uma com "Mostrar onde fica": o programa leva até lá e acende o lugar
  com o anel dourado duas vezes. Seções e abas com coisa nova ganham um ponto dourado de 6 px que some na primeira
  visita (ou em 14 dias). A lista inteira fica em Mais > Novidades, dentro do programa.
- **Por que agora:** saíram mais de 20 versões entre a 0.42 e a 0.67, e o `IDEIAS_E_DIVULGACAO.md` já dizia que o que foi
  feito "está invisível". Hoje "Ver novidades" abre o navegador.
- **Inspiração:** a sugestão do Codex de um cartão que aparece uma vez e fica guardado depois; as notas do Steam
  Deck, que se leem sem interromper (https://www.steamdeck.com/en/news, segundo o Codex).
- **Esforço:** M (pede um `novidades.json` por versão: três frases e o lugar de cada uma).

### G. Primeira abertura com a mão no controle
- **O que o jogador sente:** em vez de 8 telas de texto com espera de 2 s, três momentos vivos. (1) "Aperte qualquer
  botão": o controle desenhado da tela Testar controle (v0.49) acende o botão apertado, e o programa passa a mostrar
  as dicas do controle certo (ou do teclado). (2) "Procurando seus jogos": a estante vazia vai enchendo, caixa por
  caixa, com o que se acha na Steam, Epic, GOG, pastas de emuladores e de outros launchers (ideia 10), e um contador.
  (3) "Quem vai jogar?". Depois, o passo das chaves, como hoje. O tutorial em texto continua em Mais > Tutorial.
- **Por que agora:** é a primeira impressão de quem chega pela divulgação, e é cena de vídeo. O ES-DE começa por uma
  tarefa concreta (achar jogos) em vez de explicar (https://docs.es-de.org/userguide/, segundo o Codex).
- **Esforço:** M.

### H. Som: silêncio na janela, som no sofá, e o som diz onde você está
- **O que o jogador sente:** na janela o programa fica quieto (só o som de conquista); no Modo TV, os sons curtos de
  hoje continuam. Novidade: o tom de andar sobe um degrau de escala pentatônica a cada tile (até 5 degraus, depois
  repete), então o ouvido sabe se você está no começo ou no fim da fileira; nas pontas, um "toc" abafado. Na
  primeira abertura (ideia G), cada caixa que entra na estante faz um toque baixo.
- **Ajuste:** três chaves separadas em Aparência (navegação, confirmação, avisos), como o RetroArch separa os sons de
  menu (https://docs.libretro.com/guides/xmb-menu-map/, segundo o Codex).
- **Por que agora:** o `tvSound` já sintetiza tons próprios (sem arquivo de ninguém); falta dar regra a ele.
- **Esforço:** P.

---

## Top 5 da dupla (o que eu faria primeiro, em ordem)

1. **Protetor de tela** (ideia 11 do pesquisador, **[dupla]**). P. Barato, bonito, e é a cena de abertura do vídeo.
2. **Sala dos consoles** (minha D). M. A tela mais "painel" que sobrou, justo no recurso de que o Gustavo mais gosta.
3. **Resumo da sessão com "Contar como foi"** (minha B e a ideia 8 do pesquisador, **[dupla]**). M. Junta o que já
   existe num momento só e abre a porta para os relatos.
4. **Avisos em três tons: projeto fora do ar e Steam Input** (ideias 6 e 7 do pesquisador, **[dupla]**). P. Tira o
   vermelho de onde não é erro e dá confiança.
5. **Página do jogo em palco** (minha C). G. A casa onde vão morar os ajustes do port, as fitas de save, as edições e
   os relatos; vale fazer antes deles.

Logo depois: o momento do Jogar (A) e O que chegou (F). Antes de tudo, se der: a parte 4 do `DESIGN_CONSOLE.md`
(tokens de raio, sombra, anel de foco e botões), de que quase todas dependem.

Nada disto vira código sem o ok do Gustavo. Uma ideia aprovada de visual vira entrada em
`docs/ARCHITECTURE_DECISIONS.md` quando for feita.
