# Ideias e divulgação (01/12/2026)

Feito com o Codex. Cada um escreveu as próprias ideias sem ver as do outro, depois houve um debate.
As divergências estão marcadas. Os números vêm do GitHub em 01/12/2026, e o cenário vem de pesquisa feita no mesmo dia.

## Onde estamos

| Item | Situação hoje |
| --- | --- |
| Estrelas no GitHub | 0 |
| Downloads somados de todas as versões | ~19 |
| Visitas ao repositório em 14 dias | 4 (de 3 pessoas, todas vindas do próprio GitHub) |
| Versões prontas e sem publicar | 15 (da 0.49 à 0.63); a última publicada é a 0.48 |
| README | Só em português e desatualizado: ainda fala de "Jogos da v1" (God of War III e Banjo) |
| Tópicos no GitHub | Nenhum. Sem eles, quem procura por "recompilation" ou "game launcher" não acha o projeto |
| Interface | Só em português |
| Instalador | Sem assinatura digital; o Windows mostra o aviso do SmartScreen |

**Diagnóstico (Claude e Codex concordam).** Falta de recurso não é o problema: o Black Flag já faz
mais que o RecompLauncher, que por enquanto é só um site, e mais que o Quiver. O que falta é alguém
de fora conseguir achar o programa, confiar nele e entender o que ele faz. A regra para os próximos
passos é parar de somar recursos e resolver essas três coisas.

## Três avisos antes de divulgar

### 1. O nome

O remake **Assassin's Creed Black Flag Resynced** saiu em 2026, e buscar "Black Flag" hoje só traz a
Ubisoft. "Black Flag" também é uma marca da Ubisoft em jogos. Há um terceiro ponto que pesou na análise: uma
bandeira pirata com caveira, num programa que abre jogos de console, sugere pirataria. É o contrário
do que o projeto defende ("sua cópia, conferida").

- **Codex:** trocar o nome antes da primeira divulgação.
- **Claude:** concordo depois do debate. Divulgar com o nome atual desperdiça a primeira impressão, e
  trocar depois custa mais (links, matérias, buscas).

Para a escolha, o nome novo precisa ser:

- fácil de achar no Google e no GitHub, sem outro jogo, banda ou programa com o mesmo nome;
- falável em português e em inglês;
- livre de tema pirata.

Ideias para começar a conversa, ainda sem pesquisa de disponibilidade:

- **Portshelf:** port + estante, que já é a cara do programa.
- **Cais:** onde os "ports" atracam.

O logo da bandeira pode ser redesenhado como estandarte ou flâmula sem caveira.

### 2. A comunidade de recomp rejeita projetos feitos com IA

A tensão é forte e recente:

- O Discord do N64Recomp não divulga nem dá suporte a projetos feitos com IA, e a lista
  awesome-recompilations segue essa regra.
- O decomp.dev fechou citando a IA.
- Devs do Zelda e do Banjo Recompiled criticaram em público os ports feitos com IA (Kotaku,
  GamesRadar, TechSpot).

As críticas miram os **ports**, mas a hostilidade alcança qualquer coisa ligada a IA. O Black Flag é
feito quase todo pelo Claude.

- **Os dois concordam:** declarar o uso de IA no README e no site, de forma clara. Explicar que o
  Black Flag não contém nem altera o código de nenhum port: só instala a versão oficial e dá o
  crédito.
- **Os dois concordam:** não postar onde a IA é recusada (Discord do N64Recomp, awesome-recompilations)
  e não abrir issues nos ports pedindo divulgação.
- **Os dois concordam:** não discutir para convencer ninguém. Se alguém criticar, responder com fatos
  e seguir em frente.

O público certo é o jogador comum de PC, que quer jogar sem mexer no GitHub. Os desenvolvedores da
cena de recomp são o público mais hostil.

### 3. O aviso do SmartScreen

Um instalador sem assinatura faz muita gente desistir na hora. A **SignPath Foundation** assina de
graça projetos de código aberto. O Codex achava que custava dinheiro e foi corrigido no debate.
Para entrar, o projeto precisa de:

- licença aprovada pela OSI (MIT serve);
- build automático no CI (já temos);
- autenticação em dois fatores na conta do GitHub;
- uma versão já publicada;
- a frase de crédito da SignPath no site.

Assinar também abre a porta para o **winget**, o instalador de programas do Windows.

## Ideias de produto (ordem final)

| # | Ideia | Por quê | Esforço | Quem defende |
| --- | --- | --- | --- | --- |
| 1 | **Publicar a 0.63 e passar a publicar sempre.** Uma versão a cada lote testado, sem acumular 15. | Ninguém usa o que não foi publicado. Tudo o que foi feito desde outubro está invisível. | Baixo | Os dois |
| 2 | **Interface em inglês** (dicionário pt-BR/en; espanhol depois). README e site bilíngues. | Multiplica o público. Sem isso, a divulgação lá fora traz gente que desinstala em 1 minuto. | Médio | Os dois |
| 3 | **Assinatura digital (SignPath) e winget.** | Tira o aviso que derruba os downloads, e o winget é uma vitrine de confiança. | Médio (burocracia) | Os dois |
| 4 | **Página "Por que confiar"** no site e no README: o que o programa baixa, de onde, o que confere (SHA-256, sua cópia) e o que nunca faz. | Responde a primeira pergunta de quem chega, ainda mais com o aviso do Windows. | Baixo | Codex |
| 5 | **"Funcionou no meu PC?"**: depois de jogar, um toque abre no GitHub Discussions um relato já preenchido (port, versão, placa de vídeo, processador, deu certo ou não). A página do port mostra o resumo. | Ajuda a decidir se um port roda antes de baixar. Usa o GitHub, sem servidor próprio nem conta nova. | Médio | Codex (Claude propôs o formato sem servidor) |
| 6 | **Modo portátil** para ROG Ally, Legion Go e MSI Claw: Modo TV ajustado para tela de 7 a 8 polegadas, abrir direto nele e navegação só com o controle. | Esses aparelhos rodam Windows e o Black Flag como está. É um público que procura launcher para controle, e quase nada já está pronto. | Baixo a médio | Os dois |
| 7 | **Imagem para compartilhar**: a estante, a caixa de um jogo ou a Retrospectiva do ano viram PNG com a marca discreta do programa. | Cada post de um usuário vira propaganda grátis. É o recurso mais visual que temos. | Baixo | Claude (o Codex deixaria para depois) |
| 8 | **"Lançamentos da semana" no site, com feed RSS**, gerado pelo script que já roda todo dia. | Dá um motivo para voltar ao site e traz gente pelo Google, porque ports novos saem toda semana. | Baixo | Claude (o Codex deixaria para depois) |

**Depois, se o uso crescer:**

- instalar vários ports de uma vez;
- link "Abrir no programa" nas páginas do site (`blackflag://port/...`);
- fase 3 dos emuladores (configurar pelo programa).

**Fica de fora por enquanto (os dois concordam):**

- **Android e Linux/Steam Deck:** o esforço é alto, e o programa é muito ligado ao Windows.
- **Marcar ports "feitos com IA" na Comunidade:** num programa feito com IA, isso soaria
  hipócrita. Se entrar um dia, deve ser só informativo e baseado no que o próprio projeto declara.

**Parar de fazer:**

- acumular versões sem publicar;
- integrações periféricas: o Codex sugeriu tirar o atalho do Your Gamer Profile, o Claude acha que
  pode ficar porque não atrapalha;
- divulgar recursos que nunca foram testados de verdade, como os saves entre dois PCs.

## Plano de divulgação (30 dias)

### Semana 0: arrumar a casa (nada é divulgado ainda)

1. Decidir o nome novo e aplicar em tudo: programa, repositório, site e logo.
2. Publicar a versão estável com notas claras.
3. Escrever o README novo, em português e inglês. Ele deve ter:
   - um GIF da caixa virando na estante;
   - 3 capturas;
   - os requisitos;
   - o que o programa faz e o que ele **não** faz;
   - a nota sobre o uso de IA.
4. Configurar o GitHub:
   - tópicos: `game-launcher`, `recompilation`, `native-ports`, `n64recomp`, `emulation`, `tauri`, `windows`;
   - descrição em inglês.
5. Gravar um vídeo de 60 a 90 segundos do programa funcionando: instalar um port, conferir a cópia,
   jogar, virar a caixa e abrir o Modo TV. Uma versão vertical serve para Shorts, Reels e TikTok.

### Semana 1: Brasil

- **Imprensa:** pauta para o **Critical Hits** (cobre ports nativos com frequência e já falou do
  RecompLauncher), o **Canaltech**, o **Gameoverdrive** e o blog da **Terabyte**. O ângulo:
  "brasileiro faz launcher grátis que instala ports nativos e confere a sua cópia, sem ROMs".
- **Comunidades:** r/jogatina e r/gamesEcultura, e grupos de PC gamer e emulação, sempre lendo as
  regras de cada um antes de postar.
- **Vídeo curto:** nas redes do projeto e no X. Publicar é um clique seu.

### Semana 2: lá fora (só com a interface em inglês pronta)

- **Reddit:** r/pcgaming e r/emulation, respeitando a regra de autopromoção de cada um.
- **Handhelds:** r/ROGAlly e r/LegionGo, com o modo portátil.
- **Técnico:** r/rust e r/tauri, contando como o app foi feito, inclusive com IA.
- **AlternativeTo:** cadastrar como alternativa ao Playnite, ao LaunchBox e ao RecompLauncher.

### Semanas 3 e 4: imprensa de fora e retorno

- **Imprensa:** pauta individual em inglês, com o vídeo e o uso de IA declarado, para TweakTown,
  Notebookcheck, HotHardware e KitGuru. Todos cobriram o RecompLauncher, o que mostra interesse no
  assunto, mas não garante matéria.
- **YouTubers:** convidar canais pequenos e médios de PC, emulação e handhelds, sem pedir opinião
  positiva.
- **Retorno:** responder tudo, corrigir rápido e publicar um "o que mudou com o retorno de vocês".
  Isso costuma render um segundo post.

### Medir

Antes de cada post, anotar visitas, downloads e estrelas, para saber qual canal trouxe gente.
Estrela não é a única medida: quem baixa e volta vale mais.

### O que nunca fazer

- Usar "Black Flag" ou arte da Ubisoft para pegar buscas do Assassin's Creed.
- Esconder o uso de IA ou dizer que foi "feito à mão".
- Dizer que roda no Steam Deck sem ter testado.
- Postar o mesmo texto em vários lugares, mandar mensagem em massa para jornalistas ou comprar estrelas.
- Qualquer coisa que pareça indicar onde baixar jogos, ROMs ou BIOS.
- Usar capas ou logos de jogos nos anúncios: só capturas do próprio programa.

## Fontes

- Cobertura do RecompLauncher: [TweakTown](https://www.tweaktown.com/news/114334/recomplauncher-catalogs-200-plus-fan-made-console-ports-for-windows-linux-and-macos-with-desktop-app-planned/index.html), [Notebookcheck](https://notebookcheck.net/From-Zelda-to-Sonic-New-website-brings-console-classics-to-PC-without-emulation.1435071.0.html), [Critical Hits](https://criticalhits.com.br/games/recomplauncher-promete-facilitar-jogos-classicos-de-console-no-pc/), [Canaltech](https://canaltech.com.br/games/nova-plataforma-reune-classicos-de-zelda-e-sonic-rodando-nativo-no-pc-sem-emulador/), [Gameoverdrive](https://gameoverdrive.com.br/recomplauncher-ports-pc/), [Terabyte](https://www.terabyteshop.com.br/blog/recomplauncher-catalogo-de-jogos-de-console-portados-para-pc)
- Quiver Launcher: [AlternativeTo](https://alternativeto.net/software/quiver-launcher/about/)
- IA na cena de recomp: [Dot Esports](https://dotesports.com/general/news/ai-vibe-coded-game-recompilations-pc), [Kotaku](https://kotaku.com/zelda-and-banjo-recompiled-devs-go-to-war-with-ai-vibe-coded-slopcomps-2000739936), [GamesRadar](https://www.gamesradar.com/games/the-community-aspect-of-decompilation-has-been-broken-by-a-wave-of-low-effort-ai-slop-and-now-a-major-community-tool-is-shutting-down/), [TechSpot](https://www.techspot.com/news/114118-banjo-kazooie-pc-port-developer-blasts-ai-vibe.html)
- Recomps em alta: [PC Gamer](https://www.pcgamer.com/gaming-industry/if-youre-not-paying-attention-to-retro-game-recompilations-youre-missing-the-most-exciting-thing-in-gaming-right-now/)
- Nome: [Ubisoft, AC Black Flag Resynced](https://news.ubisoft.com/en-us/article/3TjOFiv6BDHwziF06nW4O8/assassins-creed-black-flag-resynced-everything-you-need-to-know-for-launch)
- Assinatura grátis: [SignPath Foundation](https://signpath.org/), [condições](https://signpath.org/terms)
