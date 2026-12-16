# Técnico, rodada de 16/12/2026

Primeira rodada do agente técnico. Li o README, o STATUS, as decisões de arquitetura, o `Cargo.toml`, os módulos
Rust, o `ui/app.js` (mapa das telas pelos comentários de seção), os 3 workflows e os testes. Pesquisa com o Codex
(3 perguntas, `pesquisar.sh`) e uma mesa Codex + Gemini (`mesa.sh -r 2`) para os "pode sair" mais difíceis. O
Gemini faltou nas 3 pesquisas (cota 429), mas respondeu na mesa. O QUADRO ainda está vazio: nada recusado antes.

## O programa em números (v0.67.0)

| O quê | Medida |
|---|---|
| Rust | 21.604 linhas em 38 arquivos; `lib.rs` sozinho tem 5.988 (28%) e os 167 comandos Tauri |
| Maiores módulos depois do `lib.rs` | `community.rs` 1.294, `emu.rs` 1.175, `play.rs` 931, `roms.rs` 868, `precheck.rs` 786 |
| Interface | `app.js` 7.961 linhas (341 funções), `style.css` 1.950, `i18n-en.js` 1.821 |
| Dependências diretas | 17 (Tauri e 3 plugins, reqwest, zip, image, sevenz-rust, sysinfo, windows-sys, 3 de hash…) |
| Testes | 152 `#[test]` (o README diz 144: desatualizado) |
| Instalador | `Shelfport_0.67.0_x64-setup.exe`, 4,4 MB (4.427.385 bytes), publicado em 16/12/2026 |
| Workflows | `build.yml` (testes + instalador a cada push), `community-feed.yml` (a cada 2 h), `site.yml` (diário) |

O instalador é pequeno e as dependências são enxutas: tamanho não é problema. O peso está na quantidade de
recurso e no `lib.rs` monolítico.

---

## Ideias técnicas

Ordem: primeiro o que é barato e certo, depois o que é maior. Três delas são de emuladores, como o Gustavo pediu.

### 1. Corrigir a placa de vídeo por jogo, que hoje apaga opções do Windows (bug)

- **O jogador ganha:** escolher "alto desempenho" no Shelfport deixa de desligar, sem aviso, as "Otimizações para
  jogos em janela" ou o Auto HDR que ele ligou no Windows para aquele jogo.
- **O problema:** `pcinfo.rs`, `set_gpu_preference` grava o valor inteiro como `GpuPreference=N;` e, no 0, apaga o
  valor inteiro. Esse valor do registro (`HKCU\Software\Microsoft\DirectX\UserGpuPreferences`, nome = caminho do
  exe) guarda outras opções separadas por `;`; o próprio teste do código lê `SwapEffectUpgradeEnable=1;GpuPreference=1;`.
  O Codex conferiu e confirmou a perda (fonte do formato: https://learn.microsoft.com/en-us/answers/questions/3938578/managing-the-list-of-apps-on-multiple-videocards).
- **Onde mexe:** `pcinfo.rs` (ler o valor, trocar só a parte `GpuPreference`, apagar o valor só se ficar vazio) e um teste novo.
- **Esforço:** P. **Risco:** baixo. **Depende de fora:** não.
- **Depois, se quiser:** um interruptor de Auto HDR / jogos em janela por jogo no mesmo lugar. O Codex não achou
  documentação oficial do formato por programa (só o global `DirectXUserGlobalSettings`), então isso só depois de
  testar num Windows 11 de verdade.

### 2. Backup dos saves dos emuladores (Fase 4 do STATUS)

- **O jogador ganha:** o cartão de memória do PS2, os saves do PSP e do GameCube entram no mesmo backup automático
  dos ports, com restaurar, travar e a pasta sincronizada para outro PC. Hoje só ports e jogos de PC têm isso.
- **Por que é barato:** o Shelfport instala os emuladores em modo portable, então as pastas são conhecidas. Pastas
  (Codex, com fontes): PCSX2 `memcards/` (https://pcsx2.net/docs/configuration/memcards/), DuckStation `memcards/`,
  Dolphin `User/GC/` e `User/Wii/` (https://github.com/dolphin-emu/dolphin/wiki/User-and-Data-Folders), PPSSPP
  `memstick/PSP/SAVEDATA/` (https://www.ppsspp.org/docs/faq/), RPCS3 `dev_hdd0/home/00000001/savedata/`, Cemu
  `mlc01/usr/save/` (https://wiki.cemu.info/wiki/Folder_structure). Save states ficam de fora (são grandes e
  presos à versão do emulador).
- **Onde mexe:** `emu.rs` (campo novo `saves` ao lado do `keep` de cada emulador), `autosave.rs` e `sync.rs`
  (a unidade de backup passa a ser o emulador, não o jogo), `lib.rs` `backup_after_session` (ao fechar um jogo
  emulado), página do emulador em `app.js`.
- **Esforço:** M. **Risco:** médio-baixo. A NAND do Wii e o savedata do RPCS3 podem ser grandes: limite de tamanho
  como o dos mods. xemu, Azahar e shadPS4 ficam para depois (o Codex não confirmou um layout portable estável).
- **Depende de fora:** não.

### 3. Conquistas do RetroAchievements também no DuckStation, PPSSPP e Dolphin

- **O jogador ganha:** a página do jogo de PS1, PSP e GameCube mostra as conquistas e o progresso, como já mostra
  no PCSX2 (v0.43) e nos ports de N64.
- **Caminho simples, sem hash nem log:** ao fechar o jogo emulado, pedir `API_GetUserRecentlyPlayedGames` (usuário +
  chave, até 50 itens; traz `GameID`, `LastPlayed`, `NumAchieved`) e pegar o jogo cujo `LastPlayed` cai dentro da
  sessão; guardar o `GameID` no jogo da biblioteca e daí em diante usar `API_GetGameInfoAndUserProgress`.
  Conferi a página: https://api-docs.retroachievements.org/v1/get-user-recently-played-games.html. Os quatro
  emuladores têm RA nativo (Codex, com fontes no código de cada um).
- **O que não dá:** o aviso "na hora", por cima do jogo, como no PCSX2. Só o PCSX2 escreve no log o que precisa;
  o próprio projeto SteamAchievementNotifier diz que o log do DuckStation não serve para isso
  (https://github.com/SteamAchievementNotifier/SteamAchievementNotifier/blob/master/RA.md).
- **Onde mexe:** `ra.rs` (as duas chamadas e o cache do GameID), `play.rs`/`lib.rs` (depois da sessão), `app.js`
  (a lista de conquistas que já existe na página do jogo). Login continua dentro do emulador.
- **Esforço:** M. **Risco:** baixo; a única falha é casar o jogo errado se o jogador jogou outro em paralelo
  (aí fica sem conquistas, não quebra). O RA não publica limite de consultas: guardar em cache.
- **Depende de fora:** sim, da Web API do RetroAchievements, que o programa já usa.

### 4. Ajustes rápidos de cada emulador (primeira fatia da Fase 3)

- **O jogador ganha:** na página do emulador, três escolhas sem abrir o emulador: tela cheia ao abrir, resolução
  interna (1x, 2x, 3x, 4x) e proporção. Com "Voltar ao que estava".
- **Por que agora:** a base já existe: `emu.rs` tem `ini_set`, `ini_get` e `write_keys`, e o `prepare` já escreve no
  `PCSX2.ini`, no `settings.ini` do DuckStation e nos ini do Dolphin. Combina com a ideia 1 do pesquisador
  (ajustes do port): o mesmo desenho de tela serve para os dois.
- **Onde mexe:** `emu.rs` (tabela de chaves por emulador, cópia do ini antes de gravar), `lib.rs` (2 comandos),
  `app.js` (aba Ajustes na página do emulador).
- **Esforço:** M (só os 3 emuladores "completos"); G se for para todos e por jogo.
- **Risco:** médio: os nomes das chaves mudam entre versões. Cada chave tem que ser conferida no código-fonte do
  emulador, com o arquivo e a linha anotados, como já é feito no `prepare`. Não confirmei as chaves nesta rodada.
- **Depende de fora:** não.

### 5. Modo leve enquanto o jogo roda

- **O jogador ganha:** menos memória e CPU do Shelfport enquanto ele joga (a janela fica parada atrás do jogo).
- **Como:** ao começar uma sessão, pedir ao WebView2 `MemoryUsageTargetLevel = Low` (ICoreWebView2_19) e, com a
  janela escondida na bandeja, `TrySuspend`; voltar ao normal quando o jogo fecha ou a janela volta. No Tauri 2,
  pelo `with_webview` (o `webview2-com` já vem junto do Tauri). Fontes: https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_19
  e https://docs.rs/tauri/latest/x86_64-pc-windows-msvc/tauri/webview/struct.Webview.html. No `app.js`, parar
  relógio, laço do fundo e animações com `visibilitychange`.
- **Onde mexe:** `play.rs` (início e fim da sessão), `lib.rs` (setup), `app.js`. A janela do aviso de conquistas
  (`overlay.html`) não pode entrar nisso.
- **Esforço:** M. **Risco:** médio-baixo; a Microsoft chama as duas coisas de "melhor esforço" e não há número
  público de economia. **Medir antes** (memória dos processos `msedgewebview2` com um jogo aberto) e só fazer se der
  diferença.
- **Depende de fora:** não.

### 6. Atualização assinada

- **O jogador ganha:** a garantia de que o "Atualizar agora" só roda um instalador feito pelo Gustavo.
- **Hoje:** `lib.rs` (perto da linha 1460) confere o sha256 que o próprio GitHub dá para o arquivo da release. Isso
  pega download corrompido, mas não um arquivo trocado: quem troca o arquivo na release troca o hash junto. Uma
  assinatura minisign, com a chave pública dentro do programa, fecha essa porta (Codex, com
  https://v2.tauri.app/plugin/updater/). Importa mais enquanto a assinatura da SignPath não sai.
- **Onde mexe:** `build.yml` (assinar o .exe com a chave privada guardada como segredo), `lib.rs` (conferir antes de
  rodar). Dá para usar o `tauri-plugin-updater` inteiro ou só a crate `minisign-verify` (MIT) no fluxo que já existe.
- **Esforço:** M. **Risco:** perder a chave privada = sem atualização automática; a primeira versão assinada precisa
  aceitar também o caminho antigo.
- **Depende de fora:** não (só um segredo novo no GitHub).

### 7. Discord: "Jogando … pelo Shelfport" (opcional, desligado por padrão)

- **O jogador ganha:** o status do Discord mostra o port ou o jogo emulado que ele está jogando, com o tempo.
  Para o projeto, cada amigo vê o nome Shelfport: divulgação sem custo.
- **Como:** IPC local com o Discord aberto, crate `discord-rich-presence` (MIT,
  https://github.com/vionya/discord-rich-presence). Precisa de um "Application ID" do Discord criado pelo Gustavo
  (é público, não é segredo). Não mostrar para jogos da Steam, que já fazem o próprio.
- **Onde mexe:** módulo novo pequeno, `play.rs` (início e fim), Configurações em `app.js`.
- **Esforço:** P. **Risco:** baixo. Como manda o nome do jogo para o Discord, só com o jogador ligando a opção.
- **Depende de fora:** do cliente do Discord, se o jogador tiver.

### 8. Conferir a tradução no CI

- **O jogador ganha:** o programa em inglês sem frases soltas em português.
- **Hoje:** `i18n.js` troca o texto português pelo inglês na hora de mostrar, pelo dicionário de `i18n-en.js`.
  Qualquer frase mudada em `app.js` perde a tradução sem ninguém perceber (o `misses` só existe ligando à mão).
- **Como:** um script Node em `tools/` que tira os textos de `app.js` e `index.html` e lista os que faltam no
  dicionário; roda no `build.yml` como aviso, sem travar o build.
- **Esforço:** P. **Risco:** nenhum (o script pode errar uma frase montada; por isso só avisa).
- **Depende de fora:** não.

### 9. Dividir o `lib.rs`

- **O jogador ganha:** indiretamente, menos versões quebradas. Os 167 comandos e o estado do programa estão num
  arquivo de 5.988 linhas: toda mudança mexe nele, e a IA precisa ler pedaços grandes para não pisar em nada.
- **Como:** mover os comandos para `commands/<área>.rs` (biblioteca, emuladores, saves, comunidade, perfis…), sem
  mudar comportamento; os testes do CI conferem.
- **Esforço:** M (mecânico). **Risco:** baixo-médio; fazer numa versão sem recurso novo.
- **Depende de fora:** não.

**Pesquisei e não recomendo agora:** protocolo `shelfport://` só para abrir jogo (os atalhos e o Stream Deck já usam
`recomphub.exe --play <id>`, `shortcut.rs`); `.m3u` de jogos de vários discos (já existe, `lib.rs` `m3u_dir`);
lojas EA, Ubisoft, Amazon e Xbox (o Codex não achou forma documentada e estável de ler os instalados sem login;
itch.io é a única com caminho claro, mas tem pouco a ver com ports e emuladores).

---

## Pode sair?

Só avisos: nada foi tirado. As três primeiras passaram pela mesa (Codex e Gemini, duas rodadas).

### 1. Contador de FPS (v0.22)

- **O que é:** `fps.rs` (453 linhas), `fps.html`/`fps.js` e a opção na página do jogo. Baixa o PresentMon da Intel
  e, por uma cópia do Shelfport com administrador, põe a conta do jogador no grupo "Performance Log Users" do
  Windows, para sempre.
- **Por que parece demais:** Steam, Xbox Game Bar, NVIDIA App e AMD Adrenalin já mostram FPS, e o Game Bar pede o
  mesmo acesso. É o único recurso que muda um grupo de segurança do Windows, e a janela some em tela cheia exclusiva.
- **Ganha tirando:** menos 450+ linhas, uma elevação de administrador a menos, um download de programa de fora a menos
  (e menos chance de antivírus reclamar, lembrou o Gemini).
- **Perde:** o número de FPS do próprio Shelfport para quem não usa nenhum outro overlay.
- **Mesa:** Codex e Gemini disseram **tirar**, os dois. O Codex foi contra só esconder em "avançado": o custo fica.

### 2. Modo TV como segunda interface de console

- **O que é:** o Modo TV (≈850 linhas de `app.js`, mais CSS) tem fileira, seções no LB/RB, filtros LT/RT,
  Surpreenda-me, teclado na tela, guia e sons próprios. Desde a v0.66 a tela Início (decisão 103) já é uma tela de
  console na janela normal, e o programa inteiro funciona com controle desde a v0.27.
- **Por que parece demais:** são duas telas de console fazendo o mesmo papel; cada mudança de visual tem que ser
  pensada duas vezes (na 0.66 a Início ganhou a arte do jogo em foco; na 0.67 o Modo TV ganhou a mesma coisa à parte).
- **Proposta:** fundir: Modo TV = tela Início em tela cheia, levando para ela o teclado na tela, os filtros e o
  Surpreenda-me. Não é apagar o Modo TV.
- **Ganha:** uma interface de console só para manter e para o designer cuidar.
- **Perde:** o desenho próprio do Modo TV, por um tempo. O Gemini alertou: a Início não foi medida para ser lida a
  3 metros; letras e foco têm que crescer na tela cheia antes de fundir.
- **Mesa:** os dois disseram **fundir**, com essa ressalva.

### 3. Buscas da Comunidade em dois lugares

- **O que é:** desde a v0.66 o GitHub Actions faz as buscas e publica o feed, mas `community.rs` (`refresh`,
  `SEARCHES`, `QUERIES`) ainda tem as mesmas buscas para o PC do jogador, e as listas de tópicos e palavras existem
  em dois arquivos (`community.rs` e `tools/community-feed.mjs`), mantidos à mão (o `.mjs` já tem tópicos que o app não tem).
- **Por que não tirar de vez:** o GitHub desliga workflow agendado de repositório público depois de 60 dias sem
  atividade (https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/disabling-and-enabling-a-workflow);
  a busca no PC é a reserva. Não confirmei se o push do próprio workflow na branch `feed` conta como atividade.
- **Proposta:** manter a reserva, mas com as listas num JSON só, lido pelos dois, e a Comunidade dizendo "lista de
  dd/mm" quando o feed passar de um dia.
- **Ganha:** as buscas deixam de se desencontrar; um lugar só para ajustar. **Perde:** nada para o jogador.
- **Mesa:** os dois concordaram.

### 4. Mais > Capas

- **O que é:** a página `renderCovers` em `app.js`, com "Baixar capas que faltam", "Buscar na SteamGridDB e IGDB" e
  uma caixa para endereços de capa próprios (`${serial}`, `${title}`).
- **Por que parece demais:** desde a v0.32 as capas são buscadas sozinhas, e desde a v0.46 a chave nova já dispara a
  busca. O menu Mais tem "Capas" e "Capas e conquistas" lado a lado, o que confunde.
- **Ganha:** um item a menos no menu e uma tela a menos. Os endereços próprios podem ir para Configurações, em
  "avançado". **Perde:** o botão de buscar tudo de novo à mão (dá para deixá-lo em Capas e conquistas).

### 5. As 6 conquistas gerais em cada jogo

- **O que é:** `achievements.json`, bloco `generic` ("Primeiros passos", "Uma hora de aventura", "Maratona"…).
  `achievements.rs` `for_game` coloca as seis em todo jogo, inclusive Steam e emulados, e `play.rs` as confere ao
  fechar cada jogo, com aviso por cima.
- **Por que parece demais:** cada jogo novo solta "Primeiros passos" de novo; num jogo da Steam elas aparecem ao lado
  das conquistas de verdade e diluem o que vale. Com 50 jogos são 300 conquistas inventadas.
- **Proposta:** virar marcos do perfil (uma vez só, na Estatística), não por jogo.
- **Ganha:** avisos que significam algo. **Perde:** um pouco de "jogo" em ports sem conquistas próprias.

**Pequenas arrumações, não precisam de decisão:** README diz 144 testes (são 152); no STATUS, v0.49 a v0.51 têm
acentos quebrados e o texto da v0.51 repetido; o artefato do `build.yml` ainda se chama `RecompHUB-instalador`.

---

## Viabilidade das ideias de recomp

| # | Ideia do pesquisador | Veredito | Por quê |
|---|---|---|---|
| 1 | Ajustes do port | viável com ressalva | `manifest.rs` só guarda `has_settings`; falta ler o `settings` e gravar TOML guardando comentários (crate `toml_edit`, MIT/Apache, nova). Nenhum dos 5 ports do catálogo traz o arquivo: medir antes. Mesmo desenho de tela da minha ideia 4. |
| 2 | Mods do HM64 | viável | É dado: uma chave `mods` no `catalog.json` (hoje só `banjo` e `mm`). Conferir antes que os pacotes são `.nrm`/`.rtz` (`mods.rs`, `MOD_EXTS`). |
| 3 | Slots de save | viável com ressalva | `autosave.rs` já faz backup e restaura com segurança. Travar a troca com o jogo aberto, e decidir como fica com os saves por perfil e a pasta sincronizada (três coisas mexendo na mesma pasta). |
| 4 | `.recomp.json` e Handoff | viável (só `.recomp.json`) | Ler no `tools/community-feed.mjs`, que tem token, e passar no feed: o PC do jogador não faz consulta a mais. Handoff só depois do 1.0, como ele mesmo diz. |
| 5 | Vários ports do mesmo jogo | viável | Campo `game` no catálogo e o `guess_game` que já existe. O agrupamento da Comunidade erra em nomes parecidos: deixar o jogador ver de onde veio. |
| 6 | Port que saiu do ar | viável com ressalva | Hoje `check_releases` (`community.rs`) joga fora qualquer erro (`continue`), não separa 404/451 de falha de rede. É P mudando isso, mas só cobre ports da Comunidade; os do catálogo precisam do mesmo na checagem de atualização. |
| 7 | Aviso do Steam Input | viável com ressalva | Saber que o jogo veio de um atalho da Steam: o Shelfport recebe `--play <id>` e pode ver se o processo pai é o `steam.exe`. Não confirmei que isso basta em todos os casos; começar só pelo texto com os passos. |
| 8 | "Funcionou no meu PC?" | viável com ressalva | O token do workflow lê Discussions pela GraphQL (permissão `discussions: read`); uma leitura por dia é folgada. Spam e moderação ficam com o Gustavo. Mostrar o texto no Shelfport antes de abrir o navegador, porque o link já leva os dados do PC para o GitHub. |
| 9 | `shelfport://` | viável com ressalva | `tauri-plugin-deep-link` existe. Abrir jogo já existe por `--play`; o ganho real é o botão do site. Só abrir página, nunca instalar sozinho, como ele propôs. |
| 10 | Trazer biblioteca de outro launcher | viável | "Aponte a pasta" usa o que já existe (`recomplauncher.json`, catálogo, `find_executables`). Sem ler banco de outro programa. |
| 11 | Protetor de tela | viável | P de verdade. Se o Modo TV for fundido com a Início (Pode sair 2), fazer só uma vez, na tela fundida. |
