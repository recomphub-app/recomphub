# Técnico, rodada de 18/12/2026: ideias únicas

Pedido do Gustavo: ideias que nenhum concorrente tenha. Pensei em cerca de 20, pesquisei 11 e ficaram 6.

**O que "única" quer dizer aqui:** procurei e não achei. Não é prova de que não existe. O que está marcado como
Irori, Quiver, RecompLauncher e mupen64plus foi lido nos arquivos deles (textos e código públicos), sem instalar
nem testar os programas. O Codex respondeu às duas pesquisas, feitas antes de eu conhecer o Irori. O Gemini faltou (cota 429).

**Concorrente novo: Irori** (https://github.com/irori-app/irori). É o mais parecido conosco: lojas, emuladores,
ports, mods, diário, estatísticas e diagnóstico. Derrubou duas ideias minhas. É GPL: olhar recursos pode, copiar
código não.

## Ordem final (única x útil x viável)

| # | Ideia | Certeza de ser única | Esforço |
|---|---|---|---|
| 1 | Traga seu progresso (do emulador para o port) | Alta, dentro de um launcher | M |
| 2 | O que mudou desde que funcionava | Média | M |
| 3 | Emulador ou port? | Média | M (P sem FPS) |
| 4 | Sessão de teste | Média | M |
| 5 | Pronto para viajar | Média | M |
| 6 | Faxina sem arrependimento | Baixa a média | M |

Recomendo fazer a 1 primeiro e a 2 em seguida. A 3 aproveita a ligação "mesmo jogo" criada na 1.

## 1. Traga seu progresso

- **O jogador vê:** ele tem Banjo-Kazooie pela metade no emulador de N64 e instala o port. A página do port diz:
  "Achei seu progresso no emulador: 45 Jiggies. O port está com 0. Continuar de onde parou?".
- **O mais parecido:** conversores avulsos, como https://github.com/ctgl1987/n64-to-soh (só Ship of Harkinian) e
  https://savefileconverter.com. O LaunchBox importa e restaura saves de emulador, mas não leva para um port
  (https://feedback.launchbox-app.com/help/articles/7589345-managing-save-games-and-states).
- **O que falta neles:** achar o save sozinho, mostrar o progresso dos dois lados e colocar no lugar com backup.
- **Há procura:** jogadores pediram isso em https://github.com/Zelda64Recomp/Zelda64Recomp/issues/143 e
  https://github.com/Zelda64Recomp/Zelda64Recomp/issues/330.
- **Dá certo?** No Banjo, um jogador relata que basta renomear o `.eep` para `.bin`
  (https://github.com/BanjoRecomp/BanjoRecomp/issues/164). No Majora's Mask, o save do Project64 precisa da ordem dos
  bytes invertida de 4 em 4 (issue 143), e o do RetroArch exige mais um passo (issue 330).
- **Já temos:** `files.rs` `n64_save_file` (onde o port guarda o save) e a conferência da ROM por hash;
  `achievements.rs` `read_bk_eeprom`, `read_mm_flash` e `read_hm64_sram` (leem o progresso); `autosave.rs` `make`
  e `restore`.
- **Onde mexe:** função nova que acha o save do RMG e do ares (`emu.rs`), testa as ordens de bytes e só aceita a que
  o leitor reconhece; comando novo em `lib.rs`; cartão na página do jogo em `app.js`.
- **Limites:** começa com 3 jogos: Banjo, Majora's Mask e Harvest Moon 64. Donkey Kong 64 não tem leitor de save.
  Save state não serve, só o save do próprio jogo.
- **Precisa da decisão do Gustavo:** a regra atual é "saves são só leitura". A fase 1 (achar e comparar) respeita a
  regra. A fase 2 grava uma cópia convertida na pasta do port: só com clique, jogo fechado e backup antes, sem
  tocar no save do emulador.
- **Testar antes:** nomes e pastas reais dos saves no RMG e no ares, e um save de verdade de cada jogo.
- **Tweet:** "Começou no emulador? O Shelfport acha o seu save, mostra quanto você já fez e continua no port de onde
  você parou."

## 2. O que mudou desde que funcionava

- **O jogador vê:** o jogo fechou com erro e a tela diz: "Ontem funcionou. De lá para cá mudaram 2 coisas: o driver
  da NVIDIA e o mod X, que você ligou hoje". Ao lado, "Desligar o mod" ou "Voltar para a versão anterior do port".
- **O mais parecido:** o diagnóstico do Irori explica a falha e oferece um conserto
  (https://github.com/irori-app/irori/blob/HEAD/crates/troubleshoot/src/analysis.rs). O GOG Galaxy volta a versão do
  jogo, escolhida à mão (https://docs.gog.com/gc-rollback/).
- **O que falta neles:** comparar com a última sessão boa. Nos textos e na análise do Irori não achei isso.
- **Já temos um pedaço:** `lib.rs` `remember_shader_driver` guarda o driver só depois de uma sessão que terminou bem, e
  `check_crash` avisa se ele mudou.
- **Onde mexe:** trocar esse campo por uma "foto" da última sessão boa (driver, versão do port, mods ligados, API
  gráfica, Windows), em `library.rs`; comparar em `lib.rs` `check_crash`; frases em `diagnose.rs` `findings`. Voltar a
  versão usa `install_game` com a tag; os mods usam `mods.rs` `enabled_in`.
- **Limites:** `check_crash` ignora jogos de emulador, então começa por ports e jogos de PC. Driver a gente só aponta,
  não troca. A versão antiga do port precisa continuar no GitHub.
- **Risco:** mudança não é prova de culpa. O texto deve dizer "mudou", nunca "foi isto".
- **Tweet:** "Ontem o jogo abria, hoje não. O Shelfport mostra o que mudou no seu PC entre um dia e outro."

## 3. Emulador ou port?

- **O jogador vê:** quem tem o mesmo jogo nos dois jeitos vê um quadro só: "No emulador: 12 h, conquistas do
  RetroAchievements. No port: 3 h, 60 FPS de média, 4 mods, fechou com erro 1 vez". E um botão Jogar em cada lado.
- **O mais parecido:** o GameActivity, do Playnite, guarda FPS por sessão e filtra por FPS
  (https://github.com/Lacro59/playnite-gameactivity-plugin). O LaunchBox junta versões na mesma ficha.
- **O que falta neles:** não achei quem ligue o emulado ao port e compare os dois no PC do jogador.
- **Onde mexe:** ligação "mesmo jogo" pelo hash da ROM (`files.rs`); tempo por sessão em `history.rs`; requisitos em
  `pcinfo.rs` `check`; quadro em `app.js`. Falhas precisam de um contador novo.
- **FPS:** hoje `fps.rs` só mostra na tela, não guarda. Seria preciso somar no `Meter` e gravar no `Record`. Depende
  do contador de FPS ficar (item S1 do QUADRO) e pede permissão de administrador uma vez. Sem FPS, o esforço é P.
- **Limite:** só serve para quem tem os dois. Não declarar vencedor: resolução e limite de FPS mudam a conta.
- **Tweet:** "Emulador ou port nativo? O Shelfport compara os dois no seu PC, com as suas partidas."

## 4. Sessão de teste

- **O jogador vê:** ele escolhe "Jogar sem valer" para testar um mod ou deixar um amigo jogar. Ao fechar, aparece:
  "Guardar ou descartar esta sessão?". Se descartar, o save volta como estava e o tempo não conta.
- **O mais parecido:** o modo visita do Onion, sistema de um portátil, com perfil e saves separados
  (https://onionui.github.io/docs/apps/guest-mode). No PC, o `wrap` do Ludusavi restaura antes e faz backup depois
  (https://github.com/mtkennerly/ludusavi/blob/master/docs/cli.md).
- **O que falta neles:** perguntar no fim se vale, e devolver também o tempo de jogo. Nenhum é launcher de PC com isso.
- **Onde mexe:** `lib.rs` `play` (backup travado antes, com `autosave::make_again`); `play.rs` `remember` e `credit` (não
  contar); `lib.rs` `backup_after_session` (esperar a resposta antes de mandar para outros PCs); `autosave::restore`.
- **Limites:** só ports no começo, porque `save_sources` devolve vazio para emulados e para a maioria dos jogos de loja.
  Conquista já ganha na Steam ou no RetroAchievements não volta atrás.
- **Risco:** se o PC desligar no meio, a pergunta precisa aparecer na próxima abertura. O padrão é guardar, nunca
  descartar sozinho. Também grava saves, como o Restaurar que já existe.
- **Tweet:** "Seu primo quer jogar no seu save? Deixa. No fim, o Shelfport pergunta: guardar ou descartar?"

## 5. Pronto para viajar

- **O jogador vê:** ele marca 5 jogos e toca em "Vou ficar sem internet". A lista responde: "3 prontos. Zelda: 2
  arquivos só na nuvem, baixar agora. Jogo da Epic: abra uma vez antes de sair".
- **O mais parecido:** o Irori tem filtro "Works offline" e avisa quando você já está sem internet
  (https://github.com/irori-app/irori/blob/HEAD/crates/feature-library/locales/en.json). A Steam manda abrir cada jogo antes
  (https://help.steampowered.com/en/faqs/view/0e18-319b-e34b-b2c8).
- **O que falta neles:** conferir vários jogos antes de sair, olhando nuvem, DLL, BIOS e save juntos.
- **Já temos:** `precheck.rs` `scan` e `missing_dlls`, `emu.rs` `needs_status`, `lib.rs` `hydrate_game`, `sync.rs` `status`.
- **Onde mexe:** um comando que roda tudo em lote e uma tela de lista em `app.js`.
- **Limite:** não dá para garantir jogo de loja com proteção. O texto diz "confira", nunca "garantido".
- **Tweet:** "Vai viajar com o notebook? O Shelfport confere antes quais jogos estão prontos para abrir sem internet."

## 6. Faxina sem arrependimento

- **O jogador vê:** "Precisa de 40 GB? Estes 2 jogos da Steam estão parados há 8 meses e dá para baixar de novo. Este
  aqui é cópia sua: não achei outra, guarde antes de apagar".
- **O mais parecido:** o Irori mostra tamanho, última vez jogado e "nunca jogados"
  (https://github.com/irori-app/irori/blob/HEAD/crates/feature-settings/src/storage/games_view.rs). O GameCleaner faz parecido
  na Steam (https://gamecleaner.netlify.app/).
- **O que falta neles:** separar o que a loja baixa de novo do que só existe naquele PC. É uma diferença pequena.
- **Onde mexe:** `lib.rs` `folder_size` e `uninstall_info`, `last_played` e `store` em `library.rs`, tela nova em `app.js`.
- **Risco:** apagar é sério. Para jogo de loja, abrir a loja; para arquivo do jogador, só abrir a pasta. Jogo de loja
  também pode ter save só no PC, então avisar.
- **Tweet:** "Disco cheio? O Shelfport separa o que dá para baixar de novo do que só existe no seu PC."

## Derrubadas

| Ideia | Quem já tem |
|---|---|
| Avisar que um jogo seu tem port | Irori, "Ready in your library" (https://github.com/irori-app/irori) |
| Escolher pelo tempo livre, com a duração das suas sessões | Irori: coleção com a regra "Average session" em minutos, e o sorteio pode usar uma coleção (https://github.com/irori-app/irori/blob/HEAD/crates/services/src/smart_categories/mod.rs). Só sobraria a pergunta "quanto tempo você tem?" |
| Resumo "no episódio anterior" | Perto demais do diário do Irori e do GamePilot (https://moz91.itch.io/gamepilot), e os cartões da nossa página do jogo já mostram quase tudo |
| Modo visita simples | Onion (link na ideia 4). Virou a Sessão de teste |
| Abrir pelo disco original | EmuDiscer e ShadowMoses (achado do Claude principal, não conferi) |
| Rodízio de controle no sofá | Couch Pals (idem) |
| Alerta de queda de FPS contra a média | fx-launcher (idem; procurei e não achei a página) |
| Cartão de controles por jogo | launchbox-dynamic-controls (idem) |

**Cortadas sem pesquisar a fundo**, por serem óbvias, repetidas ou fracas: pausar um jogo para abrir outro, cartucho
físico por NFC, conquistas somadas entre versões, série em ordem, mudança de PC, receita para compartilhar, aviso de
bateria pela duração da sessão, herança de save entre perfis, save com progresso no nome (já é a R3 do QUADRO).

## O que não consegui confirmar

- Onde o RMG e o ares gravam os saves na instalação feita pelo Shelfport. Sei as extensões: o núcleo mupen64plus usa
  `.eep`, `.sra` e `.fla`; o ares usa `.eeprom`, `.ram` e `.flash`.
- Se um save de emulador de Harvest Moon 64 funciona no port. Não achei relato.
- Se algum plugin pequeno do Playnite ou do LaunchBox faz a 2, a 3 ou a 4. Busquei por nome e por problema, mas não
  li o catálogo inteiro de plugins.
- GameHub, RetroDECK, EmuDeck e Pegasus: só pela pesquisa do Codex, que não achou nada. Não abri o código deles.
