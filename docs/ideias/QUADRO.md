# Quadro de ideias

Todas as ideias das rodadas, com o que o Gustavo decidiu. Cada rodada tem a sua pasta (`docs/ideias/<data>/`), com
os arquivos de cada agente: `recomp.md` (pesquisador-recomp), `design.md` (designer) e `tecnico.md` (técnico).
Os detalhes (fontes, esboço, onde mexe no código) estão lá; aqui fica só o resumo e a decisão.

Situações: **proposta** (esperando o Gustavo), **aprovada**, **recusada**, **depois**, **feita** (com a versão).
Esforço: P (pequeno), M (médio), G (grande). **[dupla]**: fechada entre o designer e o pesquisador.

## Rodada de 16/12/2026

### Correção (não é ideia: é bug)

| # | O quê | De quem | Esforço | Situação |
|---|---|---|---|---|
| T1 | A escolha de placa de vídeo por jogo sobrescreve a configuração de gráficos do Windows daquele jogo e apaga o Auto HDR e as "Otimizações para jogos em janela" (`pcinfo.rs`, `set_gpu_preference`). O Codex confirmou | técnico | P | feita (branch top5, a5d6a0e) |

### Mais indicadas (o top 5 da dupla, com a viabilidade do técnico)

| # | Ideia | De quem | Esforço | Situação |
|---|---|---|---|---|
| R11 | Protetor de tela no Modo TV com a arte dos jogos e o recado "onde eu parei"; o primeiro toque só tira o protetor | [dupla] | P | feita (branch top5) |
| D-D | Sala dos consoles: a tela Emuladores com cara de Início, uma trilha de 3 passos (emulador, BIOS, jogos) e o botão do próximo passo | designer | M | feita (branch top5) |
| D-B + R8 | Resumo da sessão ao fechar o jogo: tempo, conquistas da sessão, backup feito, recado, e "Contar como foi" (relato de como rodou no seu PC) | [dupla] | M | feita (branch top5): o relato é copiado ou abre como rascunho de issue no GitHub do Shelfport, que está sem Discussions; nunca no do port. Juntar os relatos na página do port no site ficou para depois (decisão 110) |
| R6 + R7 | Avisos em três tons: "este port saiu do ar" (o jogo instalado e os saves continuam) e "o Steam Input está atrapalhando o controle", com passos | [dupla] | P | feita (branch top5): os três tons e o "saiu do GitHub" (só 404/451 do próprio repositório marcam). O aviso do Steam Input ficou de fora: não dá para detectar de fora do jogo, só lendo (decisão 108) |
| D-C | Página do jogo em palco: arte em tela cheia e cartões de atividade | designer | G | feita (branch top5): cartões de onde você parou, conquista mais perto, último backup, mods e capturas; abas em controle segmentado (decisão 111) |

### Ideias de recomp (pesquisador)

| # | Ideia | Esforço | Viabilidade (técnico) | Situação |
|---|---|---|---|---|
| R1 | Ajustes do port (resolução, FPS, controles) lendo o `settings` do recomplauncher.json; na tela, uma folha lateral [dupla] | M | com ressalva: nenhum port do catálogo confirmado com esse campo | proposta |
| R2 | Central de Mods para mais jogos (Harvest Moon 64, depois Dinosaur Planet) | P–M | viável | proposta |
| R3 | Slots de save com nome e progresso lido do save, como "fitas" na aba Saves [dupla] | M | com ressalva | proposta |
| R4 | Ler o `.recomp.json` (recomp.fyi) e mostrar o status do projeto numa linha da ficha | M | viável só com o `.recomp.json` | proposta |
| R5 | Vários ports do mesmo jogo, empilhados atrás da capa, com os selos do GitHub [dupla] | M | viável | proposta |
| R9 | Link `shelfport://` "Abrir no Shelfport" (só abre a página do port verificado, nunca instala sozinho) | M | com ressalva | proposta |
| R10 | Trazer a biblioteca de outro launcher de recomp, dentro da primeira abertura | M | viável | proposta |

### Ideias de visual e experiência (designer)

| # | Ideia | Esforço | Situação |
|---|---|---|---|
| D-A | Momento do Jogar: a arte cobre a tela e as conferências vão se confirmando; se o jogo falhar, a mesma tela explica o erro | M | proposta |
| D-E | Vista de lombadas: uma quarta densidade da estante, para coleções grandes | M | proposta |
| D-F | "O que chegou": as novidades da versão dentro do programa, com "Mostrar onde fica" | M | proposta |
| D-G | Primeira abertura com controle: a estante vai enchendo ao vivo, no lugar das 8 telas de texto | M | proposta |
| D-H | Som: silêncio na janela; no Modo TV, um tom por posição na fileira, com três chaves separadas | P | proposta |
| D-0 | Antes de tudo: levar para o `style.css` os tokens da parte 4 do DESIGN_CONSOLE.md (raio, sombra, foco, botões), de que quase todas as ideias dependem | M | proposta |

### Ideias técnicas (técnico)

| # | Ideia | Esforço | Situação |
|---|---|---|---|
| T2 | Backup dos saves dos emuladores (pastas portable já conhecidas) | M | proposta |
| T3 | RetroAchievements no DuckStation, PPSSPP e Dolphin, lido depois da sessão pela Web API (sem aviso na hora) | M | proposta |
| T4 | Ajustes rápidos por emulador (tela cheia, resolução, proporção) com o `ini_set` que já existe | M | proposta |
| T5 | Modo leve da interface enquanto o jogo roda (medir antes quanto economiza) | M | proposta |
| T6 | Atualização assinada (minisign): hoje só confere o sha256, que pega arquivo corrompido mas não arquivo trocado | M | proposta |
| T7 | Discord "Jogando… pelo Shelfport", opcional e desligado por padrão | P | proposta |
| T8 | O build avisa quando falta tradução em inglês de alguma frase | P | proposta |
| T9 | Dividir o `lib.rs` (5.988 linhas, 167 comandos) em módulos | M | proposta |

## Rodada de 18/12/2026: ideias únicas

Pedido do Gustavo: recursos que nenhum concorrente tem. "Única" quer dizer "procuramos e não achamos".
Detalhes, fontes e derrubadas em `2026-12-18/tecnico.md`. O Irori (github.com/irori-app/irori) entrou na comparação.

| # | Ideia | Esforço | Certeza de ser única | Situação |
|---|---|---|---|---|
| U1 | Traga seu progresso: achar o save do emulador, comparar e continuar no port (começa com Banjo, Majora's Mask e Harvest Moon 64) | M | alta | aprovada em 18/12/2026, com a gravação da cópia no port; em teste (branch traga-progresso, decisão 112) |
| U2 | O que mudou desde que funcionava: compara a falha com a última sessão boa e oferece desfazer | M | média | proposta |
| U3 | Emulador ou port?: compara as suas partidas do mesmo jogo nos dois jeitos | M | média | proposta: o FPS depende do S1 |
| U4 | Sessão de teste: ao fechar, guarda ou descarta o save e o tempo (só ports) | M | média | proposta |
| U5 | Pronto para viajar: confere vários jogos antes de ficar sem internet | M | média | proposta |
| U6 | Faxina sem arrependimento: separa o que a loja baixa de novo do que só existe neste PC | M | baixa a média | proposta |

## Pode sair? (o que o técnico achou demais)

| # | O quê | Por que sairia | O que se perde | Decisão do Gustavo |
|---|---|---|---|---|
| S1 | Contador de FPS | Steam, Game Bar, NVIDIA e AMD já mostram; e ele põe a conta num grupo do Windows que pede administrador. Codex e Gemini concordaram | Ver FPS sem abrir outro programa | proposta |
| S2 | Modo TV como tela separada | Fundir com a tela Início em tela cheia (antes, deixar a Início legível a 3 metros) | Um modo "só sofá" separado | proposta |
| S3 | Buscas da Comunidade em dois lugares | Manter a busca no PC só de reserva, juntar as listas num arquivo e mostrar a data do feed | Nada visível; é arrumação | proposta |
| S4 | Mais > Capas | Repete o que já é automático e confunde ao lado de "Capas e conquistas" | Um atalho para trocar capas em lote | proposta |
| S5 | As 6 conquistas gerais repetidas em cada jogo | Viram marcos do perfil, valendo uma vez só | Ganhar as mesmas 6 em cada jogo | proposta |
