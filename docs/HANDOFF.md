# Passagem de bastão (handoff)

Atualizado em 21/10/2026. Para quem pegar o projeto agora (pessoa ou Claude): onde estamos, o que já foi
feito, o que deu errado e o que falta.

## Onde estamos

- **Publicada em 29/12/2026:** v0.71.1, na Estante o fundo de um jogo que só tem capa ficou nítido (antes a capa era esticada e borrada). A página do jogo ainda borra nesse caso.
- **Publicada em 29/12/2026:** v0.71.0, a tela inicial virou uma estante com as cores de cada jogo (decisão 116). Fotos e vídeos da tela inicial no site refeitos.
- **Publicada em 29/12/2026:** v0.70.1, Emuladores: PCSX2, shadPS4, Ryujinx e Flycast mostram os jogos em grade; nada anda mais com o mouse (docs/EMULADORES_VISUAL.md).
- **Publicada em 20/12/2026:** v0.70.0, ideias vistas no Mango com código nosso (decisão 115): fechar o jogo com calma, backup antes de atualizar, disco desconectado, álbum de capturas e procurar a ROM nas pastas de Nintendo 64 do jogador.
- **Publicada em 18/12/2026:** v0.69.0, "Traga seu progresso" (decisão 112), página Emuladores com abas do lado e a arte de cada emulador (decisão 113) e jogar com convidados do Parsec, a etapa 1 do Sofá (decisão 114). As etapas 2 a 4 do Sofá estão em docs/ideias/2026-12-18/sofa.md e cada uma espera a aprovação do Likon.
- **Publicada em 16/12/2026:** v0.68.0, o bug da placa de vídeo por jogo e o top 5 da primeira rodada de ideias (decisões 107 a 111): protetor de tela no Modo TV, avisos em três tons com "o projeto saiu do GitHub", Sala dos consoles, resumo da sessão com "Contar como foi" e página do jogo em palco. Ideias e decisões do Likon em docs/ideias/QUADRO.md; agente tecnico no lugar do publicador.
- **Publicada em 15/12/2026:** v0.67.0, biblioteca mais enxuta e Modo TV com a arte em tela cheia e troca de jogo animada (decisão 106); site novo em página única (decisão 105, cuidado pelo agente site); plano de divulgação em docs/DIVULGACAO.md (agente divulgador). Agentes usam o Codex e o Gemini (pesquisar.sh, codex-revisar.sh, mesa.sh em C:\Users\User\Desktop\calude).
- **Publicada em 14/12/2026:** v0.66.0, Biblioteca abre como tela de console (decisão 103, medidas em docs/DESIGN_CONSOLE.md) e Comunidade sempre em dia pelo feed da branch `feed`, feito a cada 2 horas pelo workflow community-feed.yml, com as iscas escondidas (decisão 104). Agentes do projeto em .claude/agents: pesquisador-recomp (radar em docs/RADAR_RECOMPS.md), designer, verificador e publicador.
- **Publicada em 02/12/2026:** v0.65.0, biblioteca com a cara de cada emulador (decisão 102, pesquisa em docs/EMULADORES_VISUAL.md), também na Biblioteca ao filtrar Emulados por console.
- **Publicada em 02/12/2026:** v0.64.1, logo novo (decisão 101): a vitrine de caixas numa estante com o bichinho de pixel na capa.
- **Publicada em 01/12/2026:** v0.64.0, nome Shelfport, inglês e política de assinatura (decisão 100). O Likon decidiu ficar sem assinatura por enquanto; o pedido da SignPath está pronto em docs/SIGNPATH_PEDIDO.md para quando ele quiser (precisa de 2FA no GitHub).
- **Publicada em 01/12/2026:** v0.63.0 (junta da 0.49 à 0.63; a 0.63 traz o atalho do Your Gamer Profile, decisão 99). README novo em inglês (README.md) e português (README.pt-BR.md), com o uso de IA declarado. Ideias e plano de divulgação em docs/IDEIAS_E_DIVULGACAO.md. Falta resposta do site sobre API; a mensagem foi dada ao Likon para ele enviar.
- **Pronta para teste, não publicada (27/11/2026):** v0.62.0, Comunidade com busca por palavras, Em andamento e "Avisar quando sair" (decisão 98).
- **Pronta para teste, não publicada (25/11/2026):** v0.61.0, ports que se descrevem (decisão 97, manifest.rs, estudo em docs/RECOMPLAUNCHER.md). Testar com um port da Comunidade que traga recomplauncher.json.
- **Pronta para teste, não publicada (09/11/2026):** v0.60.0, saves em outros PCs (decisão 96, sync.rs). Precisa de teste de verdade com dois PCs e uma pasta do OneDrive: só foi testado por testes de unidade e na prévia com dados de exemplo.
- **Pronta para teste, não publicada (09/11/2026):** v0.59.0, prateleiras do jogador e verso com foto (decisão 95). Auditoria da v0.56 encerrada: o que não entrou está explicado na decisão 95.
- **Pronta para teste, não publicada (09/11/2026):** v0.58.0, busca geral (Ctrl+K), Retrospectiva do ano e relatório de problema em .zip (decisão 94).
- **Pronta para teste, não publicada (09/11/2026):** v0.57.0, itens de desempenho da auditoria (decisões 92 e 93): capas pequenas em cache, controle e estante mais leves, Modo TV com caixas de lado.
- **Pronta para teste, não publicada (09/11/2026):** v0.56.0, caixa de verdade que vira na estante com os dados no verso (decisão 91) e a auditoria em `docs/AUDITORIA_0.56.md` (primeiro item a fazer: capas por endereço e miniaturas, hoje vão em base64).
- **Pronta para teste, não publicada (08/11/2026):** v0.55.0, capas como caixas de jogo numa estante (decisão 90, ideias do Boxshelf sem código dele), capa gerada, verso da caixa e Modo TV como estante. CI com 132 testes; instalador em `Desktop\calude\instalador\Black Flag_0.55.0_x64-setup.exe`. As versões 0.49 a 0.54 também ainda não foram publicadas.
- **Versão publicada:** v0.25.0 (21/10/2026). Junta tudo desde a 0.20: variáveis de ambiente no modo administrador, Seu PC (compatibilidade, placa de vídeo, API gráfica, antivírus), contador de FPS (PresentMon), God of War III como SpartanPort com cache de shaders, e a aba Comunidade com .7z, .exe portátil, nome do jogo, tópicos novos e fotos. Publicada a pedido do Likon; as partes novas ainda não foram testadas por ele no Windows.
- **Pronta para teste, não publicada:** v0.26.0, com o diagnóstico de erro ("O jogo fechou com erro", "Procurar o erro", relatório para issue), o visual mais enxuto (menus no topo, página do jogo e Configurações em abas) e o tutorial de boas-vindas. O CI passou com 78 testes; o instalador está em `Desktop\calude\instalador`. Falta o Likon testar e autorizar a tag.
- **Publicada em 26/10/2026:** v0.48.0 (Release "Black Flag 0.48.0", inclui a 0.26 a 0.47; o site novo está no ar e baixa ela). A 0.48 traz o logo novo (decisão 81). A 0.47 traz o acabamento e as transições (decisão 80). A 0.46 põe as chaves das capas e do RetroAchievements num passo depois do tutorial, com aviso na biblioteca (decisão 79). A 0.45 traz as conquistas da Steam na página do jogo e no aviso por cima dele (decisão 78). A 0.44 traz conquistas lidas do save de Majora's Mask e Harvest Moon 64 (decisão 77). A 0.43 traz as conquistas do RetroAchievements do PCSX2 aparecendo por cima do jogo e na página dele (decisão 76). A 0.42 traz o visual novo de console em preto e dourado, com as seções no alto e Emuladores à vista (decisão 75). A 0.41 traz capas de PS1/PS2 pelo serial, pastas de jogos vigiadas e Ports/Emulados no Modo TV; a 0.40 traz os emuladores (decisão 73). A 0.35 traz o Desinstalar com aviso e as abas Steam, Epic e GOG. A 0.34 mostra a pasta de cada jogo abaixo do Jogar. A 0.33 fecha de vez no X, solta o controle quando o Black Flag não está na frente e traz mais ports para a Comunidade. A 0.32 busca as capas sozinha, põe a arte desfocada atrás das páginas, destaca o aviso da Comunidade e conserta o link do token do GitHub. A 0.31 centraliza as páginas, tira a aba Descobrir (a lista de ports ficou em Adicionar > Instalar um port) e refaz o tutorial: capas num passo especial e Próximo/Pular liberados só depois de 6 segundos. A 0.30 traz os perfis como na Netflix e a capa do perfil no alto da biblioteca; a 0.29 trouxe o perfil do seu jeito e o "Onde eu parei" (ideias em consenso com o Codex; lista em `Desktop\calude\ideias-black-flag.md`). Rumo novo: launcher geral, fases em `STATUS.md`; a 0.28 traz a fase 1 (jogos da Steam, Epic e GOG). Nome novo: Black Flag (já no programa, no instalador e no site; a organização e o repositório no GitHub mudam depois de publicar, decisão 63). O instalador vai para uma pasta nova: desinstalar o RecompHUB antigo, os dados ficam. A 0.27 trouxe com o "Antes de jogar" (DLLs que faltam, OneDrive, caminho longo, pasta sem permissão; Visual C++ e DirectX com 1 clique) e o programa inteiro com controle (botões ✕ ○ ou A B, LB/RB nas abas, Menu abre o Modo TV, segurar o botão Xbox/PS traz o Black Flag de volta). CI com 115 testes; instalador em `Desktop\calude\instalador\Black Flag_0.48.0_x64-setup.exe` (a 0.26.0, ainda sem publicar, vai junto). Falta o teste do Likon, principalmente com controle físico.
- **Catálogo remoto:** a revisão 7 já está no ar (o God of War III ganhou o campo `logs`; versões antigas ignoram).
- **Repositório:** público, licença MIT, na organização `recomphub-app`:
  https://github.com/recomphub-app/recomphub (o Likon é administrador).
- **Site:** https://recomphub-app.github.io/recomphub/ (GitHub Pages; fica no ar com o PC desligado).
- **Árvore local:** sincronizada com o GitHub (nada pendente para enviar).
- **Etapa:** tudo de v0.10 a v0.18 está pronto e passa nos testes automáticos (50 testes), mas
  **ainda não foi testado pelo Likon no Windows**. O próximo passo é esse teste.

## Como o trabalho funciona

1. O Claude escreve o código neste PC (que não tem Rust nem Node; só git e gh).
2. O GitHub Actions (`windows-latest`) roda `cargo test --lib` e gera o instalador.
3. Uma tag `v*` faz o workflow publicar a Release; o site lê a Release mais recente sozinho.
4. O Likon testa no Windows e conta o que achou; o Claude corrige.

Erros de compilação só aparecem no CI: `gh run view --log-failed`.

## O que foi feito

| Versão | O que entrou |
| --- | --- |
| v0.1 a v0.9 | Biblioteca, instalação pelo GitHub de cada port, conferência de arquivos, tempo de jogo, saves, atalhos, capas, catálogo aberto (`catalog.json`), Modo TV, aba Comunidade |
| v0.10 | Arrastar e soltar a ROM ou o dump; botão "Procurar na pasta Downloads" |
| v0.11 | Capa, banner e descrição da SteamGridDB e da IGDB (com a chave do jogador), guardados no PC |
| v0.12 | Histórico de sessões, estado do jogo (jogando, zerado, 100%), anotações, página Estatísticas |
| v0.13 | Backup automático dos saves ao fechar o jogo (só se mudou), travar, restaurar com segurança; Ludusavi para jogos de PC |
| v0.14 | Perfis: progresso, histórico e saves separados por jogador; "Quem vai jogar?" também pelo controle |
| v0.15 | Conquistas próprias (por tempo de jogo e pelo save do Banjo-Kazooie), aviso por cima do jogo com som |
| v0.16 | RetroAchievements só leitura, por perfil, jogo achado pelo MD5 da ROM |
| v0.17 | Jogos que exigem administrador abrem pelo pedido de permissão do Windows (UAC); opção por jogo |
| v0.18.0 | Central de Mods (Thunderstore) para Majora's Mask e Banjo: dependências, ligar/desligar, mods por perfil, coleções |
| v0.18.1 | Projeto movido para a organização `recomphub-app`; aviso de versão e catálogo remoto apontam para lá |
| v0.20.0 | Visual novo do programa no estilo de manual do site (tema escuro, um vermelho, linhas finas, fonte Archivo embutida) |
| v0.19.0 | Token do GitHub (5.000 consultas por hora), Adicionar à Steam (jogo não Steam com capa), "Pular esta versão", limite de tamanho nos mods. Ideias do GithubLauncher; revisão pelo Codex |

Fora do programa:

- **Site** em `site/` (página única, baixa o instalador da Release mais recente, lista os ports do
  `catalog.json`, mostra as novidades das Releases). Detalhes em `SITE.md`.
- **Licença MIT** e **seção de doações (Pix)** no site, escondida enquanto a chave estiver vazia.
- **Histórico do git reescrito** para tirar o e-mail pessoal: os commits usam
  `240055676+genriquesento-ops@users.noreply.github.com`.
- **Post no X** sobre o programa: rascunho com imagem preparado; publicar é um clique do Likon.

## O que deu errado (e como foi resolvido)

| Problema | Causa | Solução |
| --- | --- | --- |
| Patches grandes de JS quebravam no terminal | Aspas e `$` do shell em heredoc / `node -e` | Escrever o script de patch num arquivo e rodar com `node arquivo.js` |
| Build da 0.15 falhou (E0106) | `for_game` devolvia referência sem lifetime | `for_game<'a>(defs: &'a Defs, ...) -> (..., Option<&'a GameSet>)` |
| Build da 0.17 falhou | `SHELLEXECUTEINFOW` só existe com a feature `Win32_System_Registry` do windows-sys | Feature adicionada no `Cargo.toml` |
| Build da 0.18.0 falhou (E0597) | Guarda temporária do Mutex dentro da tupla no fim do bloco | Guardar `keep` e `sources` em `let` antes |
| Empréstimos `&mut` duplos nas configurações | Dois `&mut` pela mesma guarda | `let s: &mut Settings = &mut guard;` |
| Patch do catálogo não achava os jogos | O campo é `ports`, não `games` | Corrigido no script |
| Checagem de domínio dos mods muito frouxa | `https_on` aceitava nomes parecidos | Exige o domínio exato ou um subdomínio `.dominio` |
| Jogo com administrador não abria | `CreateProcess` dá erro 740 | Cai para `ShellExecuteExW` com "runas"; erro 1223 = o jogador cancelou |
| Jogo elevado sem tempo contado | O Windows esconde o caminho do processo elevado | O jogo é achado pelo nome do programa |
| E-mail pessoal aparecia no GitHub | Commits antigos com o Gmail | Histórico reescrito; nunca commitar com o Gmail |
| Endereço do site com o nome da conta pessoal | Pages fica em `<conta>.github.io` | Organização grátis `recomphub-app`; o endereço antigo agora dá 404 (esperado) |
| Doações não apareciam no site | `site/doacoes.json` está com a chave Pix vazia | De propósito: a seção aparece quando a chave for preenchida |
| Limite da API de busca do GitHub | Muitas consultas seguidas | Esperar; a aba Comunidade guarda cache de 12 h |

## O que falta

1. **Ouvir o retorno de quem usa** a 0.19 e a 0.20 e corrigir o que aparecer.
   perfis, backup automático, conquistas do Banjo (aviso por cima do jogo), Central de Mods e um jogo
   que exige administrador.
2. **Chave Pix** em `site/doacoes.json` (`pix.chave` e `pix.nome`). A chave fica pública: usar chave
   aleatória ou e-mail, não CPF nem telefone. Pode editar direto no GitHub ou mandar para o Claude.
3. **Post no X**, se ainda não foi publicado.
4. Mais ports no catálogo (dados sempre conferidos no código-fonte do port; veja `CATALOG.md`).
5. Mais tarde, se quiser:
   - trocar o nome, porque existe outro projeto parecido em github.com/recomphub/RecompHub (não é nosso);
   - assinatura digital do instalador, para tirar o aviso do Windows.

## Regras que continuam valendo

- Textos e respostas em português do Brasil.
- Nunca baixar, procurar ou indicar ROMs ou repacks.
- RetroAchievements só leitura: nunca desbloquear nada lá.
- Commits com o e-mail noreply e terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- O Claude não faz login nem digita senhas pelo Likon; publicar no X é clique dele.
- Decisões de arquitetura: `ARCHITECTURE_DECISIONS.md` (até a 41). Marcos e testes: `STATUS.md`.
