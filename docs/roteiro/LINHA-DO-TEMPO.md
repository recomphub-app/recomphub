# Linha do tempo do Shelfport (para o vídeo)

Mantida pelo agente `roteirista`. Só fatos com prova: commit curto, release (`gh release view vX`) ou
documento. **Nota** = quanto rende em vídeo (0 nada, 1 pouco, 2 bom, 3 imperdível).
Última revisão: 20/12/2026 (até o commit `b82cd26`, v0.70.0).

## Números de referência (20/12/2026, conferir antes de gravar)

| O quê | Valor | Prova |
|---|---|---|
| Período | 19/10/2026 a 20/12/2026 (63 dias, contando o primeiro e o último) | `git log` |
| Commits | 183 no `main`, 187 com os quatro da 0.70 (muda quando ela for juntada) | `git rev-list --count` |
| Versões | 0.1 a 0.70 (a 0.36–0.39 não existem: da 0.35.1 pulou para a 0.40.0) | `git log` |
| Releases no GitHub | 14, da 0.18.0 à 0.69.0; 15 com a 0.70.0, que estava sendo publicada nesta revisão **[conferir]** | `gh release list` |
| Nomes | 3: RecompHUB, Black Flag, Shelfport | decisões 63 e 100 |
| Ícones do programa | 6 versões do `app-icon.png` | `git log -- app-icon.png` |
| Downloads somados | 42 (eram ~19 em 01/12 e 38 em 16/12) **[conferir]** | `gh api .../releases` (soma dos assets) |
| Estrelas | 0 **[conferir]** | `gh api repos/recomphub-app/recomphub` |
| Visitas ao repositório em 14 dias | 2, de 2 pessoas (eram 4, de 3 pessoas, em 01/12) **[conferir]** | `gh api .../traffic/views` |
| Testes automáticos | 177 | CI de `b82cd26` ("177 passed") |
| Emuladores / consoles | 16 / 24 | release v0.48.0, README |
| Ports verificados | 5 (God of War III, Banjo-Kazooie, Majora's Mask, Donkey Kong 64, Harvest Moon 64) | README |
| Jogos no site | ~600 na estreia da vitrine (26/11) | `f295f8a` |
| Projetos na Comunidade | ~2.000, pelo texto do site **[conferir]** | `site/index.html` |
| Dicionário do inglês | 1.790 entradas na 0.64, sem mexer nas 7 mil linhas que o `app.js` tinha | decisão 100 |
| Agentes do projeto | 7 | `.claude/agents/` |

## Fase 1: RecompHUB, a primeira noite (19 e 20/10/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 19/10 00:35 | 0.1 | Primeiro commit: biblioteca, instalar o port pelo GitHub do projeto, conferir os arquivos, Jogar, tempo de jogo. Ícone: um "R" laranja num quadrado escuro | Juntar num lugar só os ports nativos (recomps/decomps), cada um com o seu GitHub e as suas exigências | `91435f4` | 3 |
| 19/10 00:35 a 23:36 | 0.1 → 0.16 | **16 versões no primeiro dia.** Madrugada: monitor de processos (ideias do Hydra), capas no estilo do PCSX2, catálogo aberto (`catalog.json`), Modo TV, aba Comunidade. Noite: arrastar a ROM, SteamGridDB/IGDB, histórico e Estatísticas, saves automáticos, perfis, conquistas próprias, RetroAchievements só leitura | Plano em fases, cada uma num commit | `0b8f344` a `1d540cd` | 3 |
| 19/10 | 0.15 | Conquistas próprias com aviso por cima do jogo e som; Banjo-Kazooie pelo save (Jiggies, notas) | Os ports não avisam conquistas | `261a894`, decisões 32–35 | 2 |
| 19/10 | 0.15/0.16 | Primeiro build quebrado (erro de lifetime em Rust), corrigido na versão seguinte | O PC de desenvolvimento não tem Rust nem Node: tudo compila no GitHub Actions e o erro só aparece lá | `1d540cd`, HANDOFF ("Como o trabalho funciona") | 2 |
| 20/10 | 0.17 | Jogo que exige administrador abre pelo pedido do Windows (UAC) | Erro 740 do CreateProcess | `e247905`, decisão 38 | 0 |
| 20/10 | 0.18.0 | Central de Mods (Thunderstore) para Majora's Mask e Banjo. **Primeira versão pública** | | release v0.18.0 ("Primeira versão pública do RecompHUB") | 2 |
| 20/10 | site | Primeiro site, escuro: "Os ports nativos de jogos de console, num lugar só." Licença MIT e seção de doações por Pix (escondida enquanto não tem chave) | | `6d7164e`, `679c6b8` | 2 |
| 20/10 | 0.18.1 | Projeto vai para a organização `recomphub-app` | O endereço do site levava o nome da conta pessoal | `1ab2d6a`, HANDOFF ("O que deu errado") | 1 |
| 20/10 | bastidor | Histórico do git reescrito para tirar um e-mail pessoal dos commits | Dado pessoal aparecendo no GitHub | HANDOFF ("O que deu errado") | 1 |

## Fase 2: procurando uma cara (20 a 21/10/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 20/10 23:21 | site | Site com "visual de manual de jogo": papel e tinta preta, um vermelho, linhas finas, fonte Archivo larga, ficha técnica | "menos cara de modelo pronto" | `6feb77f` | 3 |
| 20/10 23:26 | 0.20 | O programa ganha o mesmo visual de manual: preto quente, um vermelho, linhas finas, Archivo nos títulos | Programa e site com a mesma cara | `ca2e1ab`, `c193c3a` | 2 |
| 21/10 | 0.21–0.23 | Seu PC (aviso de compatibilidade antes de instalar), contador de FPS (PresentMon da Intel; HWMonitor descartado), God of War III muda de port para SpartanPort sem perder instalações | Pesquisa nos issues dos ports | `935500d`, `8b67cc8`, `d543ecb` | 1 |
| 21/10 | 0.24–0.25 | Comunidade com fotos e nome do jogo ("iss_pc" vira inFAMOUS Second Son; 55 de 72 ports sem nome ganharam um) | | `1064629`, `d103aa7` | 1 |
| 21/10 | 0.26 | "O jogo fechou com erro": código de saída, registro do Windows, crash dump e log viram explicação com botões. Visual mais enxuto e primeiro tutorial | | `46e0f4d`, `8f36513` | 2 |

## Fase 3: vira outra coisa, o Black Flag (24 a 27/10/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 24/10 | 0.27 | "Antes de jogar" (DLLs que faltam, OneDrive, Visual C++ com 1 clique) e **o programa inteiro com controle**; segurar o botão Xbox/PS traz o programa de volta de dentro do jogo | | `9f59e7c`, `68da86f` | 2 |
| 24/10 | Modo TV | Modo TV novo com ideias do PS4 e do Xbox 360 (fileira, seções no LB/RB, barra de botões). Nada copiado; sons gerados pelo próprio programa | | `07d521b`, decisão 60 | 2 |
| 24/10 | 0.28 | **Rumo novo: launcher geral.** Jogos da Steam, Epic e GOG lidos do disco, sem login | Pedido do Likon: reconhecer jogos de vários lugares | `aa81a71`, decisão 61 | 3 |
| 24/10 | nome | **RecompHUB vira Black Flag.** Ícone: bandeira vermelha no quadrado preto. Nomes internos ficam (`recomphub.exe`, pasta de dados) para ninguém perder biblioteca nem saves | Escolha do Likon, "avisado de que é também o subtítulo de Assassin's Creed IV e o nome de uma banda" | `ce2ec0f`, decisão 63 | 3 |
| 24/10 | 0.29–0.30 | Perfil do seu jeito (foto, capa, cor), "Onde eu parei" (recado ao fechar o jogo), perfis "como na Netflix" | Ideias em consenso com o Codex | `d8ce8d2`, `bc819ab` | 2 |
| 25/10 | 0.31 | Sai a aba Descobrir; tutorial em que Próximo e Pular só liberam depois de 6 s (na 0.42, 2 s) | Quem pulava o tutorial nunca via o passo das capas (decisão 79) | `0918d6c`, decisões 67 e 75 | 1 |
| 25/10 | 0.33 → 0.40.1 | O X da janela passa a fechar o programa (0.33). Efeito colateral: fechar o aviso de conquista ou o contador de FPS fechava o programa inteiro. Corrigido na 0.40.1 | | `bc5db3b`, `b25e034` | 2 |
| 25/10 | 0.35.1 | As abas Steam, Epic e GOG ficavam sempre vazias: o código comparava "steam" com "Steam" | | `13182b2` | 1 |
| 25/10 03:27 | 0.40 | **Emuladores:** 16 emuladores para 24 consoles, baixados das páginas oficiais em modo portable; BIOS conferida, nunca baixada. Desenhado com o Codex (cada um sozinho, depois debate) | Fase 2 do launcher geral | `d0acbfd`, decisão 73 | 3 |
| 25/10 13:03 | 0.42 | **Visual de console em preto e dourado**, seções grandes no alto como os pivôs de um painel de console, capas que crescem e brilham | Pedido do Likon | `e47f8b8`, decisão 75 | 3 |
| 25 e 26/10 | 0.43–0.45 | Conquistas por cima do jogo vindas de três lugares: RetroAchievements no PCSX2 (lidas do log dele, na hora), saves de Majora's Mask e Harvest Moon 64, e arquivos da Steam (sem chave, sem login) | | `3ae7757`, `421b801`, `5915acb` | 2 |
| 26/10 | 0.44 | **Donkey Kong 64 fica sem conquistas de propósito**: o save é um fluxo de bits que a decompilação ainda não nomeou; "ler errado daria conquistas falsas" | Decisão difícil | decisão 77 | 2 |
| 26/10 | 0.47 | Acabamento com as skills de design: a capa "viaja" da grade até a página do jogo, o fundo segue o jogo em foco | | `42ea138`, decisão 80 | 2 |
| 26/10 | 0.48 | **Logo novo: a bandeira dourada com uma caveira cujos olhos são o direcional e os quatro botões de um controle.** Ideias geradas na OpenArt, redesenhado em vetor "sem a cara de IA" | Pedido do Likon | `0066b14`, decisão 81 | 3 |
| 26/10 | site | Site novo em quatro abas, preto e dourado: "A sua estante de jogos, com cara de console." Capturas com uma biblioteca de demonstração (jogos e capas fictícios: Maré Negra, Coroa de Ferro...) | | `6d2d7d5` | 3 |
| 26/10 | 0.48 publicada | Release "Black Flag 0.48.0" junta da 0.26 à 0.47 | | release v0.48.0 | 1 |
| 26/10 | site | **Capas de jogos no site, contra a regra que o próprio projeto tinha.** Escolha do Likon, sabendo do risco de pedido de remoção; cada imagem tem crédito e sai a pedido do dono | Para o site ficar como o recomplauncher.com, que faz o mesmo | `df1aab9`, decisão 86 | 2 |
| 26/10 | 0.49–0.51 | Testar controle (bateria, analógicos), atualizar pelo próprio programa (confere sha256), Instalar ports como vitrine; site com uma página por port | | `5d69fe1`, `aa3ca35`, `fc35abb`, `b1f6bbb` | 1 |
| 27/10 | 0.52 | Ideias do Selene: aba Capturas por jogo, Surpreenda-me, busca pelo controle. Bug: Hades e Hades II misturavam as capturas | | `4d85010`, `cf7176f` | 1 |

## Fase 4: a estante (07/11 a 27/11/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 07/11 | 0.53 | A Comunidade passa a achar ports novos (antes só pegava os mais estrelados) | | `eca9ff1` | 1 |
| 07/11 | 0.54 | Cada emulador com a sua cor, um desenho e uma aba própria | | `490ca62` | 1 |
| 08/11 | 0.55 | **Capas viram caixas de jogo de pé numa estante**, cada console com a sua caixa; capa gerada para jogo sem imagem; Modo TV vira estante com reflexo | Ideias do Boxshelf (GPL-3.0), nenhum código dele | `e0f97fb`, decisão 90 | 3 |
| 09/11 | 0.56 | **A caixa de verdade, que vira na estante** (botão, F ou Y) e mostra o verso com tempo de jogo, estado, gênero | Pedido do Likon | `5c922a0`, decisão 91 | 3 |
| 09/11 | 0.57–0.60 | Auditoria de design e desempenho; Ctrl+K; Retrospectiva do ano; prateleiras do jogador; saves que seguem o jogador de um PC para outro (nunca testado com dois PCs de verdade) | | `50cabbd` a `9cea4f4`, HANDOFF | 1 |
| 25/11 | 0.61 | Lê o `recomplauncher.json` que os ports trazem (formato público, nenhum código do RecompLauncher) | | `1331efe`, decisão 97 | 1 |
| 26/11 | site | Vitrine de jogos no site: ~600 jogos, uma página por jogo; capturas trocadas da biblioteca fictícia pela de verdade | | `f295f8a`, `8c8e035` | 1 |
| 27/11 | 0.62 | Comunidade acha ports sem tópico, marca "Em andamento", "Avisar quando sair" e alerta de golpe para projeto muito novo | | `c94351d` | 1 |
| 26/10 a 01/12 | — | **15 versões prontas e sem publicar** (0.49 a 0.63): a última publicada continuava sendo a 0.48 | | IDEIAS_E_DIVULGACAO.md ("Onde estamos") | 3 |

## Fase 5: o espelho e o nome novo (01 e 02/12/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 01/12 | diagnóstico | Relatório com o Codex (cada um escreveu sem ver o outro, depois debate): **0 estrelas, ~19 downloads, 4 visitas em 14 dias** (3 pessoas). "Falta de recurso não é o problema": falta alguém de fora achar, confiar e entender | | IDEIAS_E_DIVULGACAO.md | 3 |
| 01/12 | três avisos | (1) o nome colide com o remake Assassin's Creed Black Flag Resynced, de 2026, e a bandeira pirata sugere pirataria; (2) a comunidade de recomp rejeita projetos feitos com IA; (3) o aviso do SmartScreen | | IDEIAS_E_DIVULGACAO.md | 3 |
| 01/12 | README | README novo em inglês e português, com o uso de IA declarado logo de cara | Os dois concordaram: declarar, não discutir, não postar onde a IA é recusada | `8be77b5`, README | 2 |
| 01/12 | 0.63 publicada | Atalho para o Your Gamer Profile; só um link, porque os termos do site proíbem acesso automatizado. O caminho que usaria o cookie da conta do jogador foi recusado | | `8651c27`, decisão 99, release v0.63.0 | 1 |
| 01/12 22:23 | 0.64 | **Black Flag vira Shelfport.** Portshelf foi a primeira ideia, mas dois projetos de ports no GitHub já usavam o nome; Shelfport não tinha nenhum resultado. O instalador remove o Black Flag e mantém tudo; atalhos e Steam passam a abrir o programa novo. **Interface em inglês** | Nome e público de fora | `a6ccd63`, decisão 100, release v0.64.0 | 3 |
| 01/12 22:48 a 23:13 | 0.64.1 | **Logo novo em três passos na mesma noite:** duas caixas numa estante; a vitrine (escolhida pelo Likon entre quatro caminhos: estojo com disco, caixa em pé, vitrine, caixa com S); o bichinho de pixel (um cartucho com olhos) na capa. A 1ª versão do bichinho lembrava demais um alienígena de fliperama famoso e foi trocada | Pedido do Likon | `687c141`, `75a2ae3`, `a479a84`, decisão 101 | 3 |
| 01/12 | assinatura | Política de assinatura pronta para a SignPath; o Likon decidiu ficar sem assinatura por enquanto | | `c0690e0`, HANDOFF | 1 |
| 02/12 | 0.65 | Cada aba de emulador com biblioteca própria: 5 formatos, fundo desenhado na cor dele. Pesquisa do Codex, crítica do Gemini. A ideia de copiar a estética de um console foi recusada (marca) | | `4d2a6b5`, decisão 102 | 2 |

## Fase 6: cara de console e uma equipe de agentes (14 a 20/12/2026)

| Data | Versão | O que mudou | Por quê | Prova | Nota |
|---|---|---|---|---|---|
| 14/12 | 0.66 | **Comunidade sempre em dia:** o GitHub Actions faz 61 buscas a cada 2 horas e publica um feed. **Iscas escondidas:** ondas de "GTA 6 PC port" e dezenas de cópias com o mesmo texto vão para "Escondidos, parecem isca" | "a aba comunidade não atualiza quando vem algum recomp novo" (Likon) | `f91e50d`, decisão 104 | 3 |
| 14/12 | 0.66 | **Tela Início com cara de console:** a arte do jogo em foco ocupa a janela, Jogar dourado, os 10 últimos numa fileira | "o modo janela mais parecido com videogame", "requinte" (Likon) | `1c70700`, decisão 103 | 3 |
| 14/12 | agentes | Agentes do projeto em `.claude/agents`: pesquisador-recomp, designer, verificador, publicador; depois site e divulgador; em 16/12, o roteirista (este roteiro) | | `f91e50d`, `8d949c2`, `.claude/agents/` | 2 |
| 14/12 | site | Site em página única que "se conta rolando": "Seus jogos. Uma estante." | Inspirado em páginas de produto, nada copiado | `0cd6951`, decisão 105 | 3 |
| 15/12 | 0.67 | Biblioteca mais enxuta (as abas Steam, Epic e GOG, criadas na 0.35, viram uma só, Jogos de PC; "SLUS_216.78.DBZ BT3" vira "DBZ BT3"); Modo TV com a arte em tela cheia e troca de jogo animada | | `8d949c2`, `3fcfab5`, release v0.67.0 | 2 |
| 16/12 | 0.68 | **Primeira "rodada de ideias" entre agentes.** O designer e o pesquisador-recomp propõem em dupla, o agente técnico confere a viabilidade; o publicador foi apagado (agora são 7 agentes). As ideias ficam num quadro com a decisão do Likon. Ele aprovou o top 5 | Em vez de uma ideia solta por vez, uma rodada com quadro e decisão registrada | `docs/ideias/QUADRO.md`, `.claude/agents/` | 3 |
| 16/12 | 0.68 | **O bug que só o técnico achou:** escolher a placa de vídeo de um jogo sobrescrevia a configuração de gráficos do Windows e apagava o Auto HDR e as "Otimizações para jogos em janela". O Codex confirmou; corrigido na mesma versão | Correção, não ideia | `docs/ideias/QUADRO.md` (T1), `a5d6a0e`, release v0.68.0 | 3 |
| 16/12 | 0.68 | **Página do jogo em palco:** arte em tela cheia, caixa à esquerda, Jogar igual ao da tela inicial, e cartões (onde você parou, conquista mais perto, último backup, mods, capturas) | Ideia D-C do designer | `f7d39b4`, decisão 111, release v0.68.0 | 3 |
| 16/12 | 0.68 | **Resumo da sessão** ao fechar o jogo (tempo, conquistas da sessão, backup, recado) e **"Contar como foi"**: relato do seu PC, sem nenhuma pasta, para copiar ou abrir como rascunho no GitHub do Shelfport. Nada é enviado sozinho | Ideias B e 8 (dupla) | `41bd957`, decisão 110, release v0.68.0 | 3 |
| 16/12 | 0.68 | **Sala dos consoles:** a tela Emuladores vira um palco com o console em foco, na cor do emulador, uma trilha de três passos (emulador, BIOS, jogos) e um botão dourado que leva ao próximo passo; nada é instalado sem o botão | Ideia D do designer | `978901a`, decisão 109 | 3 |
| 16/12 | 0.68 | **Protetor de tela no Modo TV** com a arte dos jogos e o recado "onde eu parei"; desligado por padrão, o primeiro toque só o tira | Ideia R11 (dupla) | decisão 107, release v0.68.0 | 2 |
| 16/12 | 0.68 | **Avisos em três tons** (calmo, pede ação, erro): se o projeto de um port sai do GitHub, o programa diz com calma que o jogo instalado e os saves continuam e oferece o backup. Só 404/451 do próprio repositório contam; queda de internet nunca vira esse aviso. O aviso do Steam Input ficou de fora de propósito: não dá para detectar de fora do jogo | Ideias R6 e R7 (dupla) | `8832139`, decisão 108 | 2 |
| 16/12 | bastidor | Uma aba de prévia travada chegou a ocupar 13 GB de RAM durante o trabalho; passou a regra de fechar a aba depois de cada captura | Trabalho com agentes e capturas | memória do projeto (`fechar-abas-do-navegador`) | 1 |
| 16/12 | 0.68 publicada | Release v0.68.0, notas em português e inglês | | release v0.68.0 (`gh release view v0.68.0`) | 1 |
| 16/12 | site | Capítulo Emuladores ("Instala. Prepara. Joga."): cinco capturas novas (`emu-instala`, `emu-pronto`, `emu-falta`, `emu-estante`, `emu-estante-m`). As fotos de "Sua cópia" e "Antes de jogar" foram regravadas sem a pasta do PC (um caminho com nome de usuário aparecia) | Achado do próprio roteirista | `4256097`, `3ece048`, `docs/SITE-CAPTURAS.md` | 2 |
| 16/12 | site | Capítulo Conquistas com o aviso de verdade; vitrine nova (Descobrir, Todos os jogos, Novidades, página de jogo) | | `75666e1`, `72173db` | 1 |
| 12 a 16/12 | bastidor | **A recusa que mudou um recurso.** Em 12/12 a equipe do Zelda64Recomp fechou um pedido sobre um padrão de launcher e disse não querer um feito com IA. Por isso o "Contar como foi" nunca aponta para o GitHub dos ports, só para o do Shelfport | Respeitar quem não pediu relatos | decisão 110, `docs/ideias/2026-12-16/recomp.md` | 2 |
| 17 e 18/12 | site | **Oito ideias no site:** mini estante para testar com teclado ou controle, página principal em inglês, kit de imprensa, capa que viaja até a página do jogo, prints que ampliam, capítulo Baixar com SHA-256, "Feito por" com os autores dos ports, números ao vivo | | `48ca50a` a `2705d30`, `e201e84` | 2 |
| 17/12 | site | **O contador que se esconde:** os downloads só aparecem a partir de 1.000 e as estrelas a partir de 50. No dia eram 39 e 0, então a linha ficou escondida | | `86a7c88` | 3 |
| 17/12 | site | Nas Perguntas, "E o Playnite ou o LaunchBox?": o site diz que são ótimos, têm mais integrações, e que quem está contente não precisa trocar | | `346ab73` | 1 |
| 18/12 | ideias | **Rodada "ideias únicas".** Cerca de 20 ideias, 11 pesquisadas, 6 no quadro. "Única" quer dizer "procuramos e não achamos". Um concorrente parecido, o Irori, derrubou duas | O Likon pediu recursos que nenhum concorrente tem | `docs/ideias/2026-12-18/tecnico.md` | 2 |
| 18/12 | 0.69 | **Traga seu progresso:** o save de um emulador de Nintendo 64 continua no port, em Banjo-Kazooie, Majora's Mask e Harvest Moon 64. Só com clique, com o jogo fechado, backup antes e sem tocar no save do emulador | Ideia U1 do técnico. Mudou uma regra: até ali o programa só lia saves; o Likon autorizou a exceção | `b7a4638`, decisão 112, release v0.69.0 | 3 |
| 18/12 | 0.69 | **Emuladores com a arte deles:** abas do lado, uma cena por emulador e o ícone lido do programa instalado no PC do jogador, sem distribuir logos | Pedido do Likon: a página estava poluída e o fundo não lembrava o emulador | `f2773fd`, `3844fb2`, decisão 113 | 2 |
| 18/12 | 0.69 | **Jogar com convidados:** o Sofá, programa de controles do Likon, começa a entrar no Shelfport. Um convidado do Parsec podia virar o Jogador 1; agora quem está no PC vem primeiro. Até 4 no Dolphin (GameCube), 2 no PCSX2 e no DuckStation. O Likon testou e funcionou | Etapa 1 de 4; as outras esperam a aprovação dele | `f715ff2`, decisão 114, anotação de 18/12 | 3 |
| 18/12 | 0.69 publicada | Release v0.69.0, notas em português e inglês | | release v0.69.0 | 1 |
| 20/12 | 0.70 | **O Mango.** O Likon mandou o link de outro launcher de recomps, de código aberto (MIT), e pediu para comparar e trazer o que fosse bom, "mas usando o nosso código. Nada de copiar". O código dele foi só lido: nada instalado, nada copiado. O Claude e o Codex compararam | Aprender com outro projeto e dar o crédito | decisão 115; a frase e os bastidores: relato do Claude principal, 20/12 | 3 |
| 20/12 | 0.70 | **Backup antes de atualizar um port.** O Codex notou que faltava. Se o backup falhar, nada é instalado | | `47673ab`, decisão 115; quem notou: relato do Claude principal | 2 |
| 20/12 | 0.70 | **O erro nosso que apareceu no caminho:** a busca nas lojas podia tirar da biblioteca os jogos de um disco desconectado. Corrigido, e o jogo agora diz "Disco desconectado" | Achado ao fazer o aviso de disco desligado | `47673ab`, decisão 115 | 3 |
| 20/12 | 0.70 | **Fechar com calma:** antes o programa encerrava o jogo na hora. Agora pede, espera até 10 segundos, e só força com um segundo sim | | `47673ab`, `b82cd26`, decisão 115 | 2 |
| 20/12 | 0.70 | **Álbum** com as capturas de todos os jogos, por mês; e procurar a ROM do jogador também nas pastas de Nintendo 64 que ele já usa | | `47673ab`, `bbf1c6d`, decisão 115 | 1 |
| 20/12 | 0.70 | **O que ficou de fora:** emuladores de Switch e as chaves deles, cofre de DLLs de DLSS/FSR, preparo de dumps, catálogo grande sem conferência, prints das pastas dos emuladores | Decisão registrada | decisão 115 | 1 |
| 20/12 | 0.70 publicada | Release v0.70.0, em publicação nesta revisão. **Ainda sem relato de teste com jogos de verdade [conferir]** | | release v0.70.0 | 1 |

## Fora do vídeo de propósito (nota 0)

Commits só de handoff e docs; correções de build (feature do windows-sys, Mutex, barras invertidas); limites de
tamanho dos mods; token do GitHub; cache de shaders; placa de vídeo por jogo; capas pequenas em cache; o
coautor dos commits 0.56 a 0.60 ser outro modelo; o pulo da 0.35 para a 0.40 (sem motivo registrado);
a existência de outro projeto chamado RecompHub no GitHub (o nosso repositório ainda usa o nome antigo);
as ideias do quadro que continuam só como proposta.

## A roteirizar

(tudo até a v0.70.0 foi incorporado em 20/12/2026)

- **29/12/2026, v0.71.0:** o Likon achou a tela inicial "muito simples, muito preta" e pediu algo que fizesse a pessoa olhar e falar "cara, que coisa bonita". Saíram três protótipos (Estante, Mural e Cor) e ele escolheu a Estante: os jogos em pé numa prateleira, o escolhido vira de frente e a tela toma as cores dele. Bom antes e depois para o vídeo.
