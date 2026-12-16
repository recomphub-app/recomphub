# Ideias do pesquisador-recomp, rodada de 16/12/2026

Feito em 16/12/2026. O QUADRO.md estava vazio (primeira rodada) e o arquivo do designer ainda não existia quando escrevi. Antes de propor li o README, STATUS.md, RADAR_RECOMPS.md (14/12), IDEIAS_E_DIVULGACAO.md (01/12), RECOMPLAUNCHER.md, `catalog.json` e `manifest.rs`/`mods.rs`/`community.rs`, para não repetir o que já existe (Comunidade por feed, "Avisar quando sair", Central de Mods para Majora e Banjo, backup e sincronização de saves, conquistas lidas do save, Modo TV, atualização do próprio app, Ctrl+K).

Fontes da pesquisa: `gh` (releases, issues e código públicos, consultas de 16/12/2026), a API pública da Thunderstore e o Codex pelo `pesquisar.sh` (as respostas brutas estão em `pesquisa/p1/codex.md` e `pesquisa/p2/codex.md`). O Gemini não respondeu desta vez (cota), então nada aqui depende dele. O que o Codex disse e eu não consegui confirmar na fonte primária está marcado como "não confirmei".

## O que mudou no mundo dos launchers (contexto, vale ler antes das ideias)

- **RecompLauncher** (https://github.com/elripalda/RecompLauncher, 6.191 estrelas, atualizado em 16/12/2026) lançou a 0.95 beta 1 em 03/12/2026 e a beta 2 em 12/12/2026: Android, conquistas com perfis e rankings, "um jogo, várias edições", "críticas de PCs parecidos com o seu primeiro", links `recomplauncher://` para outros programas, protetor de tela com a arte dos jogos, e um Big Picture com Cover Flow. Notas: https://github.com/elripalda/RecompLauncher/releases
- **Quiver Launcher** 4.3.0 saiu em 11/12/2026, com avaliações por plataforma e "compartilhar o seu setup" (4.2.0): https://github.com/QuiverLauncher/quiver-launcher/releases
- Dois padrões abertos concorrem com o `recomplauncher.json`: o **Handoff** (rascunho 0.1, https://github.com/ensapra/handoff-spec, 5 estrelas, 12/12/2026) e o **`.recomp.json`** do recomp.board (https://recomp.fyi/spec, proposto em 27/09/2026 em https://github.com/N64Recomp/N64Recomp/issues/191).
- Aviso de clima: em 12/12/2026 a equipe do Zelda64Recomp fechou o pedido de suporte ao Handoff dizendo que não quer padrão de launcher de terceiros, "especialmente de um launcher feito com IA" (https://github.com/Zelda64Recomp/Zelda64Recomp/issues/743). Qualquer ideia abaixo que toque em projetos de recomp deve ser feita **só lendo** o que o projeto já publica; nada de abrir issue pedindo suporte ao Shelfport (regra já em IDEIAS_E_DIVULGACAO.md).

---

## Ideias de recomp para o programa

### 1. Ajustes do port na página do jogo (resolução, FPS, controles)

- **O jogador ganha:** muda resolução, limite de FPS, tela cheia e controles sem abrir o menu do port nem editar TOML/INI à mão.
- **Por que agora:** é o item nº 1 da fila "fica para depois" em `docs/RECOMPLAUNCHER.md`, e o `manifest.rs` já lê o campo `settings` mas só guarda `has_settings` (linha 130). O RecompLauncher já faz isso e o schema dele lista `settings`, `config` e `groups` (https://github.com/elripalda/RecompLauncher/blob/main/docs/recomplauncher.schema.json). Os jogadores pedem ajustes que hoje ficam escondidos: HUD redimensionável (https://github.com/Zelda64Recomp/Zelda64Recomp/issues/735), sensibilidade do giroscópio separada por eixo (https://github.com/Zelda64Recomp/Zelda64Recomp/issues/738), vibração no motor esquerdo (https://github.com/BanjoRecomp/BanjoRecomp/issues/297), saturação de cor no God of War III (https://github.com/FelipePrado0/SpartanPort/issues/1465). Sinal de que o formato está vivo: em 15/12/2026 apareceu o `To-Recomp/overlay`, um overlay de ajustes dentro do jogo "guiado pelo recomplauncher.json" (https://github.com/To-Recomp/overlay, 0 estrelas, novo).
- **Esboço:** aba "Ajustes" na página do jogo; só aparece quando o port traz o arquivo. Mostrar controles desenhados a partir do `settings` (interruptor, lista de opções, controle deslizante), gravar no arquivo do port com cópia antes e botão "Voltar ao que estava". Preservar comentários do TOML/INI.
- **Esforço:** M.
- **Ressalva honesta:** não consegui confirmar que algum dos 5 ports do catálogo traga `recomplauncher.json` hoje (a busca de código do GitHub não achou). O ganho vem para os ports da Comunidade que adotarem o arquivo. Antes de construir, o técnico deve medir quantos ports do radar de 14/12/2026 trazem o arquivo (https://github.com/elripalda/RecompLauncher/blob/main/docs/ADD-SUPPORT.md mostra o que eles pedem aos autores).

### 2. Central de Mods para mais jogos (Harvest Moon 64 primeiro)

- **O jogador ganha:** mods e texture packs do Harvest Moon 64, do Dinosaur Planet e de outros recomps na mesma tela que já existe para Zelda e Banjo, com dependências, ligar/desligar e atualização.
- **Por que agora:** a Thunderstore já tem pelo menos 12 comunidades de recomp (consulta de 16/12/2026 em https://thunderstore.io/api/experimental/community/). Número de pacotes (https://thunderstore.io/c/<comunidade>/api/v1/package/): Zelda 64 218 pacotes e ~933 mil downloads; Banjo 72 e ~209 mil; Starfox 64 13 e ~12,8 mil; Def Jam FFNY 15 e ~5,1 mil; Harvest Moon 64 12 e ~8 mil; Dinosaur Planet 6 e ~11,5 mil. O Shelfport cobre só as duas primeiras (no `catalog.json`, só `banjo` e `mm` têm a chave `mods`). O HM64 já está no catálogo e fica sem a chave: é a vitória mais fácil.
- **Esboço:** HM64 é dado, não código: acrescentar `"mods": {"thunderstore": "harvest-moon-64-recompiled", "game_id": "..."}` no `catalog.json` e confirmar que os pacotes usam `.nrm`/`.rtz` (o `mods.rs` só aceita esses). Depois, nos jogos que o catálogo ganhar (Dinosaur Planet é candidato: GPL-3.0, 344 estrelas, release Windows `DinosaurPlanetRecompiled-v0.3.1-beta3-Windows-x64.zip` de 06/12/2026, https://github.com/DinosaurPlanetRecomp/dino-recomp), repetir. Acréscimo útil: filtro "Texturas" e "Traduções" (há pedido de pacote de tradução italiano para Banjo, https://github.com/BanjoRecomp/BanjoRecomp/issues/324, e pedido de "um botão para trocar o texture pack", https://github.com/N64Recomp/N64Recomp/issues/173). O formato dos pacotes de textura está documentado em https://github.com/rt64/rt64/blob/main/TEXTURE-PACKS.md (`.rtz` com `rt64.json`, DDS ou PNG).
- **Esforço:** P para o HM64; M se entrar filtro de tipo e prévia.

### 3. Slots de save com nome e progresso

- **O jogador ganha:** vários "arquivos" do mesmo jogo (um para treino de uma fase, outro para a história), cada um com data, tamanho e o progresso lido do save (por exemplo "Jiggies 62/100"), trocando de um para o outro com um botão.
- **Por que agora:** o Shelfport já tem backup automático, travar backup, restaurar com segurança, sincronização entre PCs e conquistas lidas dos saves de Banjo, Majora e HM64. Falta só dar nome e tornar o backup "ativo". O pedido existe no Zelda64Recomp: "ver o progresso e ter mais slots no launcher" (https://github.com/Zelda64Recomp/Zelda64Recomp/issues/312), e o RecompLauncher mostra save por computador na 0.95 beta 2.
- **Esboço:** na aba de saves da página do jogo, "Salvar como slot" (nome livre) e "Usar este slot", que faz um backup do atual antes de trocar (o `autosave.rs` já sabe fazer). O resumo vem dos leitores de conquista que já existem; sem leitor, mostra só data e tamanho. Não escreve dentro do formato do save, só troca a pasta, então não depende do port.
- **Esforço:** M.

### 4. Ler os dois formatos abertos novos: `.recomp.json` e `handoff.json`

- **O jogador ganha:** a Comunidade passa a dizer, com a palavra do próprio projeto, qual jogo é, em que pé está e qual cópia ele espera (região, revisão, SHA-1 da ROM). Menos "não sei se esta é a minha versão".
- **Por que agora:** o `.recomp.json` diz `game`, `system`, status e a ROM esperada, e o recomp.board lê todo dia (https://recomp.fyi/spec, esquema https://recomp.fyi/schema/v1.json, licença CC BY 4.0). Pelo menos 19 projetos do N64Recomp estavam no quadro em 27/09/2026 (https://github.com/N64Recomp/N64Recomp/issues/191). O Handoff (https://github.com/ensapra/handoff-spec) descreve iniciar, preparar, `--ready` e exportar/importar saves por comando; o autor diz que o Quiver planeja suportar. É a mesma lógica que o Shelfport já aplicou ao `recomplauncher.json` na v0.61 (ler formato público é interoperabilidade).
- **Esboço:** o feed (`tools/community-feed.mjs`) tenta ler `.recomp.json` na raiz do repositório e coloca `status`/`rom_sha1` no item; a página do port mostra "O projeto diz: jogável / em andamento / pausado". A conferência da cópia usa o SHA-1 declarado, o que cobre jogos que o Shelfport ainda não confere (Switch, Xbox 360). Handoff fica só como leitura do `launch` e do `ready`, depois que o formato passar do rascunho 0.1 ("os campos congelam no 1.0", segundo o README deles).
- **Esforço:** M (leitura do `.recomp.json` e exibição); G se o Handoff entrar de verdade.
- **Cuidado:** são formatos de um autor só cada um, jovens. Começar por leitura e não prometer suporte nas páginas do site. Não confirmei quantos projetos já publicam o `.recomp.json`.

### 5. "Mesmo jogo, vários ports": comparar antes de instalar

- **O jogador ganha:** vê numa linha quais ports existem do mesmo jogo, qual está estável, qual é nightly, a licença, a última versão e o que pede de cópia, e escolhe sem abrir três páginas.
- **Por que agora:** só em Wind Waker o radar de 14/12/2026 achou três projetos vivos (Revivedx/SavageWindRecomp, chrissotraidis/bluewake, ZeldaWWHDRecomp/ZeldaWWHDRecomp, tabela 1 do `RADAR_RECOMPS.md`), e o RecompLauncher lançou "um jogo em várias edições" em 12/12/2026. O `catalog.json` tem o campo `family` (hoje só o console), mas não "este port e aquele são o mesmo jogo".
- **Esboço:** um campo `game` no catálogo e, na Comunidade, um agrupamento pelo nome do jogo que o `guess_game` do `community.rs` já tenta adivinhar. Na página do port: "Outros ports deste jogo" com a mesma ficha do GitHub que já existe (versão, tamanho, estrelas, licença). Sem ranking nem veredito do Shelfport, só dados.
- **Esforço:** M.

### 6. "Este port saiu do ar": o que acontece com o que você instalou

- **O jogador ganha:** se um projeto some do GitHub (DMCA, dono apagou), o Shelfport avisa com calma que a instalação continua funcionando, que os saves já estão em backup e que não haverá atualização, em vez de uma tela de erro de download.
- **Por que agora:** o radar de 14/12/2026 achou projetos com milhares de estrelas e DMCA em dias (https://github.com/github/dmca/blob/master/2026/12/2026-12-03-take-two-4.md, `mandy` e `leonida` da Take-Two, 03/12/2026) e um `Odrannnn/MetroidPrimePort` que passou de 678 estrelas a 404. Hoje o cache da Comunidade mantém esses itens por 90 dias.
- **Esboço:** a checagem de lançamentos que o `community.rs` já faz (`check_releases`) distingue 404 e 451 de falha de rede; o item sai da Comunidade e, se estiver instalado, a página do jogo ganha uma faixa "Projeto indisponível no GitHub desde dd/mm" com os botões Fazer backup agora e Abrir a pasta. Nunca dizer "ilegal"; só o fato.
- **Esforço:** P.

### 7. Steam Input atrapalhando o port: aviso e correção guiada

- **O jogador ganha:** quando o port abre sem controle, ou com o teclado virtual da Steam na cara, o Shelfport explica e diz onde desligar o Steam Input daquele jogo.
- **Por que agora:** o mesmo problema aparece em quatro projetos diferentes: Zelda64Recomp (https://github.com/Zelda64Recomp/Zelda64Recomp/issues/727), Banjo (https://github.com/BanjoRecomp/BanjoRecomp/issues/317), Unleashed (https://github.com/hedge-dev/UnleashedRecomp/issues/1778) e N64Recomp no Bazzite (https://github.com/N64Recomp/N64Recomp/issues/188). O Shelfport tem o "Adicionar à Steam" desde a v0.19, então o atalho que ele cria é um candidato natural a sofrer disso.
- **Esboço:** o `diagnose.rs` já transforma o fim do jogo em explicação com botões. Acrescentar uma causa "Steam Input" quando o jogo foi aberto por um atalho da Steam e o controle não foi visto (o `pad.rs` já lê o XInput). A correção é texto com passos (Steam > Propriedades > Controle) e um botão que abre a página da Steam; não mexer nos arquivos de configuração da Steam.
- **Esforço:** P.

---

## Ideias gerais

### 8. "Funcionou no meu PC?" com PCs parecidos primeiro **[dupla com o designer, se ele aceitar]**

- **O jogador ganha:** antes de baixar 200 MB, vê relatos de gente com placa de vídeo parecida: rodou, rodou com ajuste, não rodou, e o que fez.
- **Por que agora:** dois concorrentes lançaram isso nas últimas semanas: o Quiver 4.2 tem avaliações por plataforma (https://github.com/QuiverLauncher/quiver-launcher/releases) e o RecompLauncher 0.95 beta 2 coloca "críticas de PCs como o seu primeiro", pela placa de vídeo (https://github.com/elripalda/RecompLauncher/releases). A ideia já foi desenhada em `IDEIAS_E_DIVULGACAO.md` (nº 5, 01/12/2026) e não saiu do papel.
- **Esboço (sem servidor, como a decisão 96 pede):** depois de fechar o jogo, um botão "Contar como foi" abre no navegador um relato do GitHub Discussions já preenchido com port, versão, placa e processador (o `pcinfo.rs` já sabe tudo isso; nada é enviado pelo programa, o jogador revê o texto e clica Publicar). A página do port no site junta os relatos pelo script diário que já gera as fichas. Mostrar primeiro os relatos com a mesma marca de placa.
- **Esforço:** M.
- **Pergunta para o técnico:** a leitura de Discussions pelo Actions precisa de token; o limite de consultas e a moderação de spam são o ponto fraco.

### 9. Link "Abrir no Shelfport" (esquema `shelfport://`)

- **O jogador ganha:** clica num botão na página do port no site, ou numa notícia, e o Shelfport abre já na página do port; também permite que Playnite ou o Steam abram um jogo da biblioteca.
- **Por que agora:** o RecompLauncher entregou isso em 12/12/2026 (`recomplauncher://` para abrir, instalar e desinstalar, a pedido de usuários do Playnite, https://github.com/elripalda/RecompLauncher/releases), e já estava listado como "depois" em `IDEIAS_E_DIVULGACAO.md`. As páginas de cada port verificado no site já existem desde a v0.51, então o botão tem onde viver. Um add-on de Playnite para recomps apareceu na comunidade (RecompNite, https://www.reddit.com/r/playnite/comments/1ygkyr4/addon_drop_recompnite_a_pc_recomp_tracker_and/), o que mostra que há quem queira os dois programas lado a lado.
- **Esboço:** protocolo registrado pelo instalador; só `abrir port` e `abrir jogo da biblioteca` no começo. **Instalar de fora nunca roda sozinho**: sempre cai na página do port com o botão Instalar, e só para ports do catálogo verificado, para um link malicioso não instalar nada.
- **Esforço:** M (o plugin de deep link do Tauri 2 existe; o trabalho é a segurança do que o link pode fazer).

### 10. Trazer a biblioteca de outro launcher de recomp

- **O jogador ganha:** quem já instalou 10 ports no RecompLauncher ou no Quiver não reinstala nada; o Shelfport acha as pastas e adota.
- **Por que agora:** o Quiver 4 oferece um assistente para trazer a biblioteca do Quiver 3 (https://github.com/QuiverLauncher/quiver-launcher/releases), então esse gesto é esperado nessa categoria; e o Shelfport já tem a base: ele reconhece instalações pela pasta e pelo `recomplauncher.json` (v0.61).
- **Esboço:** em Adicionar, "Procurar jogos de outro launcher": o jogador aponta a pasta de jogos dele; o Shelfport acha executáveis com `recomplauncher.json` ou conhecidos do catálogo e oferece "Adotar" (não move nem altera nada; só passa a abrir e contar tempo). Não confirmei onde cada launcher guarda a lista dele, então começar por "aponte a pasta".
- **Esforço:** M.

### 11. Protetor de tela com a arte dos jogos **[dupla, visual]**

- **O jogador ganha:** a TV ou o handheld parado vira uma vitrine com a arte em tela cheia, que sai com qualquer botão.
- **Por que agora:** o RecompLauncher lançou "protetor de tela que mostra a arte dos jogos em 4K" na 0.95 beta 2 (https://github.com/elripalda/RecompLauncher/releases). O Shelfport já tem a arte em tela cheia no Modo TV (v0.67) e o fundo que muda com o jogo em foco (v0.47), então o custo é baixo e é a parte mais bonita de mostrar em vídeo para a divulgação.
- **Esboço:** depois de N minutos parado no Modo TV (opção em Aparência, desligada por padrão), a arte passa devagar com o nome do jogo e o tempo jogado; respeita "menos movimento". Também é uma boa cena para o roteirista e para o site.
- **Esforço:** P.

---

## Já no radar, mas não são ideias novas

Não entram na lista acima porque já estão em `RADAR_RECOMPS.md` de 14/12/2026: levar ao catálogo MarathonRecomp, ShadowRecomp, MHGURecomp e Dragon's Crown Pro; e os ajustes do filtro de iscas. Um acréscimo desta rodada para o catálogo: **Dinosaur Planet: Recompiled** (ver ideia 2), que não estava no radar anterior; faltam a revisão manual de README e licença.

## O que eu não recomendo agora

- **Compartilhar "o setup que funcionou" como o Quiver 4.2** (https://github.com/QuiverLauncher/quiver-launcher/releases): se o setup inclui os arquivos do jogo, vira distribuição de cópia. Fere a regra "sua cópia, conferida". Só serviria se compartilhasse as configurações do port, sem arquivo do jogo.
- **Conta e nuvem próprias, e rankings de conquistas** como o RecompLauncher (decisão 96, e o Shelfport escolheu não ter servidor).
- **Android:** o RecompLauncher e o Quiver já têm; o Shelfport é Windows por escolha (fica de fora desde `IDEIAS_E_DIVULGACAO.md`).
- **Ports de Switch 2 e PS5** (Mario Kart World, etc.): risco jurídico maior, como o radar já disse.

## Para o designer

1. **Ajustes do port (1) e slots de save (3):** como mostrar controles de ajuste em estilo console, sem parecer um painel de Configurações do Windows? Sugestão de partida: três grupos grandes (Imagem, Controle, Áudio) navegáveis com LB/RB, cada controle legível a 3 metros no Modo TV, e um botão Voltar ao que estava sempre visível no rodapé.
2. **Slots de save como caixas de fita:** cada slot poderia ser uma "fita" ou cartucho na estante, com a mesma linguagem de caixas, mostrando o progresso (Jiggies, corações) como barra fina em vez de número. Como ficaria no verso da caixa, que já mostra dados do jogo?
3. **Comparar ports (5):** o verso da caixa virado já mostra a ficha do jogo. Dá para mostrar vários ports do mesmo jogo como "edições" empilhadas atrás da capa, com um selo Estável/Beta/Nightly, em vez de uma tabela?
4. **Faixa de projeto fora do ar (6) e de aviso do Steam Input (7):** tom calmo, sem vermelho de erro (o projeto sumiu, não quebrou). Qual é o estado visual de "tudo certo, só avisando"? Há como reaproveitar a faixa de "O jogo fechou com erro" com outra cor?
5. **Protetor de tela (11) e relatos (8):** o protetor pode ser uma cena para o vídeo do site; e o botão "Contar como foi" pede um momento certo (logo depois de fechar o jogo, sem atrapalhar o recado "Onde eu parei"). Que forma tem esse momento?
