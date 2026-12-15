# Shelfport com cara de console (pesquisa e especificação, 14/12/2026)

Pedido do Gustavo: o modo janela (Biblioteca) parece "simples, meio arcaico". Ele quer a sensação de um
videogame de mesa moderno, com requinte, no espírito das telas iniciais de PS4/PS5, Xbox Series, Switch e
Steam Big Picture. Tudo original: nada de interface, ícone, som, fonte ou logo de Sony, Microsoft, Nintendo
ou Valve. O Modo TV, a estante de caixas e o visual por emulador (decisão 102) ficam como estão.

Este documento tem quatro partes: a pesquisa, o diagnóstico do que temos, a especificação da tela
**Início** e uma lista de refinamentos globais. As medidas foram pensadas para janelas de 1280x720 e
1600x900.

---

## 1. Pesquisa

### 1.1 Consoles e lojas (proprietários: só observar o padrão)

| Referência | O que faz bem | Fontes |
|---|---|---|
| **PS5, tela inicial de 2020** | Duas camadas. No alto, uma barra fina: Jogos/Mídia à esquerda e busca, ajustes, perfil e relógio à direita. Uma fileira horizontal de ícones pequenos e quadrados; o jogo em foco cresce, o nome aparece ao lado dele e a arte do jogo ocupa a tela inteira atrás. Ao descer aparecem o botão Jogar e os cartões de atividade (o "hub" do jogo). A equipe disse que buscava algo mais "sutil que chamativo", com metas medidas em milissegundos. | [GSMArena](https://m.gsmarena.com/sony_finally_shows_off_playstation_5_ui_and_new_software_features-news-45817.php), [Tom's Guide](https://www.tomsguide.com/news/ps5-ui-revealed-and-it-actually-looks-next-gen), [Tom's Guide, "no pixel untouched"](https://tomsguide.com/news/ps5-interface-design), [HotHardware](https://hothardware.com/news/ps5-ux-detalis), [MobileSyrup](https://mobilesyrup.com/2020/11/13/ps5-ui-breakdown-sony-vp-hideaki-nishino/), [The Next Web (crítica: poluída)](https://thenextweb.com/news/playstation-5-ui-looks-cooler-than-ps4-but-cluttered) |
| **PS5 Welcome hub (atual)** | O fundo vira algo do jogador (galeria, slideshow, modo vitrine em tela cheia quando o console fica parado), com widgets. | [PlayStation Support](https://www.playstation.com/en-us/support/account/welcome-hub/) |
| **PS4** | Fileira de quadrados com o eleito maior e a arte dele atrás; uma fileira de funções acima. É a base do nosso Modo TV. | conhecimento geral; Modo TV atual |
| **Xbox Series, Home de 2023** | Os recentes foram para a **parte de baixo** e os tiles ficaram **menores**, para sobrar espaço à arte de fundo, que muda conforme o jogo em foco ("responsive game art"). No alto, ícones pequenos: biblioteca, loja, Game Pass, busca e ajustes. Crítica posterior: ficou poluída de tiles e propaganda. | [Winaero](https://winaero.com/the-new-xbox-dashboard-is-now-available-for-xbox-series-xs-and-xbox-one), [Pureinfotech](https://pureinfotech.com/xbox-new-home-releases-series-x-s-one/), [Windows Central](https://www.windowscentral.com/gaming/xbox/shaped-by-player-feedback-the-xbox-dashboard-is-getting-a-new-home-experience), [TechRadar (crítica)](https://techradar.com/news/new-xbox-series-x-homepage-layouts-are-rolling-out-and-fans-arent-happy) |
| **Switch** | Velocidade acima de tudo: menu com menos de 200 KB, animações curtas e só as que ajudam a navegar, botões numa fileira só para o cursor ser previsível, som casado com cada ação, nenhuma música de fundo, opção padrão sempre na escolha provável. Crítica: é sem graça, só uma fileira num mar de vazio. | [Nintendo Everything (CEDEC 2018)](https://nintendoeverything.com/?p=567179), [Nintendo Life](https://www.nintendolife.com/news/2018/08/the_switchs_home_menu_uses_less_than_200_kb_of_resources_for_super-fast_load_times), [Kotaku (crítica)](https://kotaku.com/switch-2-review-best-things-list-hate-love-nintendo-1851783873/9) |
| **Steam Big Picture (interface do Deck)** | A tela inicial abre em "Jogos recentes", uma prateleira horizontal com o foco maior. O "Big Art Mode" põe a arte do jogo em foco em quase a tela toda e deixa os outros em janelinhas embaixo, no estilo do PS5. | [PC Gamer](https://pcgamer.com/at-long-last-the-steam-deck-ui-has-replaced-steams-big-picture-mode), [GameSpot](https://www.gamespot.com/articles/steams-big-picture-mode-finally-gets-steam-deck-inspired-update/1100-6511094/), [KitGuru (Big Art)](https://www.kitguru.net/gaming/joao-silva/new-steam-client-beta-adds-big-art-mode-and-screensaver-options/), [PC Gamer (Big Art)](https://www.pcgamer.com/software/platforms/steams-new-big-art-mode-is-a-lovely-visual-upgrade-for-my-living-room-setup/) |

As páginas da GameSpot e da TweakTown sobre o PS5 recusaram a leitura automática (403). O que está acima
sobre o PS5 vem das matérias que abriram e do conhecimento geral da interface.

### 1.2 Front-ends abertos (podemos estudar; copiar código só se for MIT/BSD/Apache, e com a licença anotada)

| Projeto | O que faz bem | Licença conferida |
|---|---|---|
| [ES-DE](https://gitlab.com/es-de/emulationstation-de) | Carrossel de sistemas e lista de jogos com arte; o tema decide a composição inteira. | **MIT** (arquivo LICENSE lido em 14/12/2026). Cada tema tem a sua licença (ex.: [linear-es-de](https://gitlab.com/es-de/themes/linear-es-de), [art-book-next](https://github.com/anthonycaccese/art-book-next-es-de), [epic-noir-revisited](https://github.com/anthonycaccese/epic-noir-revisited-es-de)). |
| [Pegasus Frontend](https://github.com/mmatyas/pegasus-frontend) + tema [gameOS](https://github.com/PlayingKarrde/gameOS) | O gameOS faz fileiras horizontais ao estilo tvOS/Netflix, com um "herói" grande no topo, a arte do jogo em foco e trilhos de "Continuar", "Favoritos" e "Recentes". É a referência mais próxima do que queremos. | Pegasus **GPLv3**; gameOS **GPLv3** (LICENSE lido). Só referência visual. |
| [Playnite](https://github.com/JosefNemec/Playnite) (modo Tela Cheia) e o tema [Mythic](https://github.com/darklinkpower/Mythic) | Lista horizontal com detalhes e fundo do jogo; temas trocam a composição. | Playnite **MIT**; Mythic **MIT** (os dois LICENSE lidos). As fontes do modo Tela Cheia **não** podem ser redistribuídas. |
| [RetroArch](https://github.com/libretro/RetroArch) XMB / Ozone | O XMB cruza categorias na horizontal com itens na vertical: dois eixos sem ambiguidade. O Ozone é a versão de mesa, com barra lateral. | **GPLv3** (COPYING lido). Só referência. |
| [Kodi / Estuary](https://kodi.wiki/view/Add-on%3AEstuary) | Trilhos horizontais de widgets, fanart de fundo, foco claro à distância. | Kodi **GPLv2** (LICENSE lido); Estuary GPL-2.0-or-later e parte em CC BY-SA 4.0. Só referência. |

Nenhuma linha de código desses projetos entra no Shelfport. A especificação abaixo foi desenhada do zero.
A pesquisa anterior sobre os temas por emulador está em `docs/EMULADORES_VISUAL.md`.

### 1.3 O que torna essas telas "premium"

1. **A arte é a protagonista.** Ocupa a tela inteira, nítida, e troca quando o foco anda (PS5, Xbox 2023,
   Big Art). A interface fica por cima, protegida por degradês, sem caixas em volta.
2. **A moldura some.** Barra de cima fina, transparente, com ícones pequenos; o relógio e o perfil ficam à
   direita, discretos. Nada de linha separadora nem de faixa sólida.
3. **Um foco só, e inconfundível.** O tile em foco cresce de 1,3x a 1,6x, ganha anel e sombra; os outros
   ficam menores e um pouco apagados. Nunca há dois "acesos" ao mesmo tempo.
4. **Composição ancorada à esquerda.** Título grande à esquerda, fileira na base, ar livre à direita para a
   arte respirar. Nada centralizado como página de site.
5. **Uma ação principal por tela.** Um botão Jogar grande, com uma ou duas ações secundárias discretas.
6. **Ritmo curto e regular.** O foco anda em 150 a 250 ms, com curva que desacelera; a arte cruza em 400 a
   600 ms, mais devagar que o foco, e é isso que dá a sensação de calma. A saída é mais rápida que a
   entrada.
7. **Pouco texto nos tiles.** O nome vai para o bloco de informações, não para baixo de cada capa.
8. **Som curto e casado com a ação** (Switch). Sem música de fundo.
9. **Velocidade.** O Switch prova que um menu instantâneo parece caro. A crítica a ele prova que só a
   velocidade não basta: é preciso arte.

---

## 2. Diagnóstico: por que o Shelfport parece simples ou arcaico

Base: as capturas `site/img/biblioteca.jpg`, `jogo.jpg` e `emuladores.jpg` e o código de `ui/style.css`.

1. **O herói é um banner de site, e o protagonista é o perfil, não o jogo.** `.lib-hero` (linhas
   769-790) é um cartão com borda de 1px, `border-radius: 18px` e `min-height: 210px` dentro da página.
   O maior espaço dele vai para "Boa noite, Principal" com o avatar de 72px; o jogo aparece num cartãozinho
   de vidro de 420px à direita (`.lib-hero-go`) com um Jogar pequeno (`button.primary`, 7x15px de
   espaçamento). Nos consoles é o contrário: o jogo ocupa a tela e o perfil é um detalhe no canto.
2. **O fundo é uma mancha, não arte.** `.backdrop` usa `filter: blur(42px)` e `opacity: .34` (linhas 814
   e 913). Nas capturas isso vira uma névoa marrom e cinza. O "momento autoral" da decisão 80 (o jogo em
   foco acende a sala) quase não se percebe.
3. **Moldura pesada e plana.** `.topbar` é sólido (`rgba(8,8,10,.97)`), tem `border-bottom: 1px` e duas
   linhas (`.sysbar` e `.nav`), cerca de 100px de cromo. As seções (`.nav button`) são abas de texto
   centralizadas com sublinhado de 3px na largura toda, como o menu de um site.
4. **Ações demais com o mesmo peso no alto.** Adicionar (dourado cheio), Modo TV, Mais, engrenagem,
   relógio (com `border-left`) e perfil disputam o olho. O dourado cheio do Adicionar compete com o Jogar,
   que deveria ser a única ação dourada da tela.
5. **Filtros e busca com cara de formulário.** `.tabs` são pílulas soltas com contagem miúda, e a busca
   (`.toolbar #search`, linha 800) é um campo de 380px com o texto "Buscar nesta aba (Ctrl+K busca em
   tudo)". Tudo centralizado em coluna (`.tabs, .toolbar { justify-content: center }`, linha 799).
6. **Tudo centralizado.** `#lib-title`, `.tabs`, `.toolbar`, `.grid` (`justify-content: center`, linha
   804). Com 4 jogos, a estante flutua no meio. Em 900px de altura ela começa perto de y=510; em 720 mal
   aparece.
7. **Botões que parecem links.** `button.ghost` é texto cinza sem fundo ("Ver o jogo", "Escolher capa",
   "Copiar caminho", "Já tenho", "Pasta de jogos"), e `.emu-card .row` é uma fileira desses textos.
8. **Raios e sombras sem sistema.** Há raio de 6, 8, 10, 12, 14, 16, 18 e 999px; `.box` tem fundo
   translúcido `rgba(18,18,21,.85)` e quase nenhuma sombra. Não existe escala de elevação, então tudo
   fica no mesmo plano.
9. **Foco de navegador.** `:focus-visible { outline: 2px solid var(--red); outline-offset: 2px }` desenha
   um retângulo que ignora o raio do elemento; os cartões usam outro brilho (`--glow`). São duas
   linguagens de foco.
10. **Seleção tímida.** `.card:hover` só dá `scale(1.035)`. Na estante, a caixa gira, o que é bonito, mas
    não existe um momento de "este é o escolhido" com a força de um console.
11. **Listras coloridas de painel administrativo.** `.emu-card { border-top: 3px }` e `.emu-card.on/.warn`
    (linhas 864-867) lembram um dashboard de servidor.
12. **Barra de rolagem de Windows.** `::-webkit-scrollbar` com 10px de largura e trilho preenchido (linhas
    561-563) fica sempre visível na borda direita. Console nenhum mostra isso.
13. **Fonte de formulário no corpo.** Os textos usam "Segoe UI" a 14px (linha 44), o visual de qualquer
    programa de Windows; o Archivo só aparece nos títulos.
14. **Vazio seco.** `#empty` é um parágrafo cinza centralizado.

---

## 3. Especificação: a tela Início

### 3.1 Ideia

A Biblioteca abre com um **palco** da altura da janela: a arte do jogo em foco atrás de tudo, nítida, o
título dele grande à esquerda, tempo jogado, um botão **Jogar** grande e, na base, a fileira dos jogos
recentes, com o tile em foco maior. A barra de cima fica transparente por cima da arte. Ao rolar (mouse,
↓ ou controle), o palco esmaece e aparece a **estante de caixas** atual, inteira, com os filtros num
cabeçalho alinhado à esquerda.

O palco substitui o `.lib-hero`. A saudação ao perfil vira uma linha pequena, e o perfil fica no canto
superior direito.

### 3.2 Camadas (de trás para a frente)

```
#home.home  (position: relative; height: 100svh; margin-top: calc(-1 * var(--topbar-h)))
├─ .home-art.a / .home-art.b   duas camadas de arte, absolutas, cruzam com opacidade
├─ .home-scrim                 degradês (um elemento, vários backgrounds)
├─ .home-info                  kicker, título/logo, metadados, botões   (à esquerda, acima da fileira)
├─ .home-row[role=listbox]     fileira de tiles recentes                 (na base)
└─ .home-cue                   "Sua estante" + seta, centro-base, leva à estante
```

A barra de cima (`.topbar`) continua `position: sticky`. Por cima do palco ela é transparente; ganha o
fundo sólido quando a página rola (ver 3.7).

**Arte (`.home-art`)**
- `position: absolute; inset: 0; background: center 22% / cover no-repeat;` com `filter: saturate(1.06)`.
- Fonte: `g.background` (16:9); sem ela, o **modo pôster**: a capa desfocada enche o fundo
  (`blur(28px) brightness(.5) scale(1.15)`) e a capa nítida fica à direita, com 34% da largura,
  `right: 6vw`, a 12% do topo e 22% da base, raio de 14px e `--shadow-3`, com
  `mask-image: linear-gradient(90deg, transparent, #000 18%)`.
- Sem arte nenhuma: o fundo é o degradê dourado de `html` (linha 820), um pouco mais forte, com a marca
  do Shelfport a 6% de opacidade e 40vh de altura à direita.
- Troca (crossfade): a camada nova entra com `opacity 0→1` em `var(--d-art)` = **480ms**,
  `cubic-bezier(.4,0,.2,1)`, e ao mesmo tempo `transform: scale(1.045)→scale(1)` em **1400ms**
  `var(--ease-out)`. A antiga sai em 480ms. Só começa depois de `img.decode()` da URL nova (sem piscar).
  Pré-carregar a arte dos dois vizinhos do foco com `new Image()`.
- Espera antes de trocar: 160ms com o mouse (o que `setFocusArt` já faz) e 90ms com teclado ou controle.

**Degradês (`.home-scrim`, um único elemento com quatro camadas)**
```css
background:
  linear-gradient(180deg, rgba(8,8,10,.78) 0, rgba(8,8,10,0) 150px),                 /* barra de cima legível */
  linear-gradient(90deg, rgba(8,8,10,.94) 0%, rgba(8,8,10,.74) 30%, rgba(8,8,10,.18) 62%, rgba(8,8,10,0) 78%),
  linear-gradient(0deg, var(--bg) 0%, rgba(8,8,10,.86) 16%, rgba(8,8,10,0) 52%),  /* funde com a estante */
  radial-gradient(60% 55% at 0% 100%, color-mix(in srgb, var(--accent) 13%, transparent), transparent 70%);
```
Na faixa de 0 a 40% da largura, onde fica o texto, o véu é de pelo menos .74, o que garante AA para
`--text` e `--text-2`.

### 3.3 Medidas

Tokens (no `:root`, todos novos salvo indicação):

```css
--topbar-h: 96px;                                   /* sysbar 52 + nav 44 */
--stage-x: clamp(32px, 4.5vw, 80px);                /* margem esquerda do palco */
--tile-h: clamp(128px, 18.7vh, 200px);              /* tile normal, retrato 2:3 */
--tile-w: calc(var(--tile-h) * 2 / 3);
--tile-grow: 1.36;                                  /* o eleito */
--tile-gap: clamp(12px, 1vw, 18px);
--title-xl: clamp(38px, calc(3.2vw + 12px), 76px);
--btn-play-h: clamp(48px, 6.2vh, 60px);
```

| Elemento | 1280x720 | 1600x900 |
|---|---|---|
| Barra de cima | 92px (52+40) | 96px (52+44) |
| Palco | 720px (arte por baixo da barra) | 900px |
| Margem esquerda `--stage-x` | 58px | 72px |
| Tile normal (L x A) | **90 x 135** | **112 x 168** |
| Tile em foco (x1,36) | **122 x 183** | **152 x 229** |
| Espaço entre tiles | 13px | 16px |
| Distância da fileira à base | `clamp(28px, 5vh, 56px)` = 36px | 45px |
| Distância entre o bloco de info e a fileira | 24px | 32px |
| Título (Archivo 900, largura 125%) | 53px, até 2 linhas, máx. 12em | 63px |
| Kicker | 13px | 14px |
| Metadados: rótulo / valor | 12px / 18px | 12.5px / 21px |
| Botão Jogar (altura x largura mínima) | 48 x 168px, fonte 18px | 56 x 200px, fonte 20px |
| Botão Detalhes (círculo) | 48px | 56px |
| Indicação "Sua estante" | 12px do fundo, 13px | 16px, 13.5px |

Conta de altura em 720: fileira 183 + base 36 + indicação 28 = 247; sobram ~380px acima para kicker (20)
+ título de 2 linhas (106) + metadados (46) + botões (48) + espaços (3x16), cerca de 270px. Cabe, com folga
abaixo da barra.

Abaixo de 600px de altura útil (janela muito baixa), o palco passa para `height: auto` com
`min-height: 520px` e o título perde a segunda linha (`-webkit-line-clamp: 1`).

### 3.4 Bloco do jogo em foco (`.home-info`)

Posição: `position: absolute; left: var(--stage-x); bottom: calc(fileira + 32px); max-width: min(46vw, 720px)`.

1. **Kicker**: "Continuar jogando" no primeiro tile; nos outros, a origem: "Port de N64", "Steam",
   "Emulado: PS2". Segoe/Archivo 600, `color: var(--accent)`, frase em caixa normal (decisão 80).
   Antes dele, opcionalmente, a saudação "Boa noite, Principal ·" em `--text-2`.
2. **Título**: `font: 900 var(--title-xl)/.95 var(--wide); font-stretch: 125%; letter-spacing: -.012em;`
   `text-wrap: balance; text-shadow: 0 2px 24px rgba(0,0,0,.45)`. Se um dia houver `g.logo` (logo
   transparente do SteamGridDB, endpoint de logos), ele toma o lugar do título: `max-height: 22vh;
   max-width: 38vw; object-fit: contain; filter: drop-shadow(0 6px 24px rgba(0,0,0,.6))`. É a fase 2,
   porque pede um campo novo no backend.
3. **Metadados** numa linha, separados por filetes de 1px `rgba(255,255,255,.14)` com 24px de padding:
   Tempo de jogo · Última vez · Conquistas (se houver) · progresso. O rótulo em `--text-2` e o valor em
   Archivo 750 com largura 112%, `font-variant-numeric: tabular-nums`. "Nunca jogado" quando for o caso.
   Se houver nota de retomada (`g.resume`), ela vai numa linha abaixo, em itálico `--text-2`, entre aspas,
   máx. 60ch.
4. **Botões**: `Jogar` (ou "Mostrar o jogo" quando `running`, com um ponto pulsando a 1,6s; o ponto
   não pulsa com movimento reduzido) e um círculo "Detalhes" (ícone de informação SVG, `aria-label`).
   Um terceiro círculo opcional: estrela de favorito. Espaço de 12px entre eles.
   - Jogar: `background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 72%, #fff) -30%, var(--accent) 48%, color-mix(in srgb, var(--accent) 84%, #000));`
     `color: var(--accent-ink); border: 0; border-radius: 14px; font: 800 20px var(--wide); font-stretch: 115%;`
     `box-shadow: inset 0 1px 0 rgba(255,255,255,.4), 0 8px 24px color-mix(in srgb, var(--accent) 30%, transparent);`
     Um ícone de "play" desenhado por nós, de 18px, à esquerda do texto.
   - Hover: `filter: brightness(1.06)`, sombra 0 10px 32px a 42%. Pressionado: `scale(.97)` em 100ms.
   - Foco (teclado ou controle): `--ring` mais a sombra.
   - Círculos secundários: `background: rgba(255,255,255,.10); border: 1px solid rgba(255,255,255,.14)`,
     ícone em `--text`; no hover o fundo vai a .16.
5. **Troca de conteúdo quando o foco muda**: o bloco antigo some em 90ms (`opacity`); o novo entra com
   `opacity 0→1` e `translateY(8px)→0` em 220ms `var(--ease-out)`, um atraso de 30ms por linha (kicker,
   título, metadados, botões; no máximo 90ms de atraso). Com movimento reduzido fica só a opacidade, em
   120ms.

### 3.5 Fileira de recentes (`.home-row`)

- **Conteúdo**: os jogos da biblioteca, não ocultos, por `last_played` decrescente, até 10. Se houver menos
  de 5 jogados, completa com favoritos e depois com os adicionados por último. O último tile é sempre
  **"Toda a estante"**: um tile do mesmo tamanho, `background: rgba(255,255,255,.06)`, um ícone de grade
  de 28px e o texto em Archivo 700 15px; ele leva à estante.
- **Layout**: `position: absolute; left: 0; right: 0; bottom: clamp(28px, 5vh, 56px);`
  `display: flex; align-items: flex-end; gap: var(--tile-gap);`
  `padding-inline: var(--stage-x); overflow-x: auto; scrollbar-width: none; scroll-padding-inline: var(--stage-x);`
  `height: calc(var(--tile-h) * var(--tile-grow) + 24px)` (24px para sombra e anel).
  Alinhamento pela **base** (os tiles crescem para cima, como no PS5).
- **Tile**: `width: var(--tile-w); height: var(--tile-h); flex: none; border-radius: 10px; overflow: hidden;`
  `background: var(--panel-2); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06), var(--shadow-2);`
  A imagem é a capa (`object-fit: cover`); se a proporção for muito diferente de 2:3, usar o recurso de
  capa inteira sobre uma cópia desfocada (`fitArt`). Sem capa, o `genCover` (preto e dourado) que já existe.
  Imagem com `loading="lazy" decoding="async"` e fade de 240ms ao carregar.
  **Sem legenda** sob o tile: o nome vai para o bloco de info. Um `aria-label` com o nome.
- **Tile em foco** (`[aria-selected=true]`):
  `width: calc(var(--tile-w) * var(--tile-grow)); height: calc(var(--tile-h) * var(--tile-grow)); border-radius: 14px;`
  `box-shadow: 0 0 0 2px var(--bg), 0 0 0 5px var(--accent), 0 22px 48px rgba(0,0,0,.6), 0 0 40px color-mix(in srgb, var(--accent) 32%, transparent);`
  Um brilho diagonal atravessa a capa uma vez ao ganhar o foco: um pseudo-elemento com
  `linear-gradient(105deg, transparent 35%, rgba(255,255,255,.22) 50%, transparent 65%)`, que vai de
  `translateX(-120%)` a `120%` em 650ms `var(--ease-out)`. Reaproveita a ideia de `.gbox-glare`.
- **Os outros**, quando a fileira tem o foco: `filter: brightness(.78) saturate(.9)` em 200ms. Com o mouse
  fora e sem foco de teclado, todos a 100%.
- **Animação do crescimento**: `width`, `height` e `border-radius` em **240ms**
  `cubic-bezier(.2,.9,.3,1.12)` (um leve passar do ponto, original e discreto). Quem perde o foco encolhe
  em **180ms** `var(--ease-out)`. Animar `width` e `height` é aceitável aqui porque a fileira tem no máximo
  11 itens; os vizinhos se afastam sozinhos, como nos consoles. Não usar `transform: scale`, que não
  empurra os vizinhos.
- **Rolagem da fileira**: a fileira só rola quando o foco por teclado ou controle passa do penúltimo tile
  visível: `el.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })`. O mouse
  nunca faz a fileira rolar sozinha. A roda do mouse rola a página, não a fileira; a fileira aceita
  Shift+roda.
- **Indicadores** (iguais aos do Modo TV): "Jogando" num selo no canto superior esquerdo
  (`--accent`, 11px, raio de 6px) e a barra de progresso de 4px na base do tile.

### 3.6 Indicação da estante e a estante embaixo

- `.home-cue`: centro-base, `"Sua estante"` com 13.5px e `--text-2`, mais uma seta SVG de 14px; botão
  sem fundo, com `--ring` no foco. Ao clicar, faz `scrollIntoView` do cabeçalho da estante
  (`behavior: smooth`; `auto` com movimento reduzido).
- Logo abaixo do palco, o **cabeçalho da estante** (`.shelf-head`), alinhado à esquerda por
  `--stage-x`:
  `Sua estante` (Archivo 800 com largura 112%, 24px) + a contagem em `--muted`; à direita, na mesma
  linha, o controle segmentado de filtros (3.8) e o botão de busca. Depois, a `#grid` atual sem mudança
  nenhuma de conteúdo (as caixas, a prateleira, as densidades).
- A grade passa a alinhar à esquerda: `justify-content: start` com `padding-inline: var(--stage-x)`.
  Com poucos jogos ela não flutua no meio.
- **O palco esmaece ao rolar**, sem ouvir o evento de scroll: um `IntersectionObserver` sobre o `#home`
  com `threshold: [0, .25, .5, .75, 1]` escreve `--home-vis` (0 a 1); a arte usa
  `opacity: calc(.15 + .85 * var(--home-vis))` com `transition: opacity 200ms linear`. Quando o palco sai
  da tela, o `.backdrop` borrado de hoje assume o fundo da estante, como já faz.

### 3.7 Barra de cima

- **Sobre o palco**: `background: transparent; border-bottom-color: transparent; backdrop-filter: none`.
  O primeiro degradê do `.home-scrim` garante a leitura.
- **Depois de rolar**: um sentinela de 1px no topo do `<main>`, observado por `IntersectionObserver`,
  põe `.topbar.solid`: o fundo atual (`rgba(8,8,10,.92)`) mais `box-shadow: 0 1px 0 rgba(255,255,255,.06), 0 8px 24px rgba(0,0,0,.35)`,
  em 200ms. `backdrop-filter: blur(10px)` só nesse estado.
- Em outras páginas (Emuladores, Jogo, Estatísticas) a barra já nasce `.solid`.
- **Lado direito, nesta ordem**: busca (círculo de 40px, abre a paleta do Ctrl+K), Modo TV (círculo de
  40px com ícone e tooltip), Mais, ajustes, **relógio**, **perfil**.
  - Relógio: `font: 650 17px var(--wide); font-stretch: 105%; tabular-nums`, sem o `border-left`, com
    16px de espaço. Data curta ("dom., 14 dez.") só no `title`.
  - Perfil: avatar de 32px com anel de 2px `var(--accent)` e 2px de folga `var(--bg)`, nome em 14px peso
    600; sem fundo de pílula, ou com `rgba(255,255,255,.06)` só no hover.
  - **Adicionar** deixa de ser dourado cheio: vira pílula fantasma (`rgba(255,255,255,.08)`, borda
    `rgba(255,255,255,.12)`) com o "+" em `var(--accent)`. O dourado cheio fica reservado ao Jogar.
- **Seções (`.nav`)**: continuam centralizadas, mas o ativo fica em `--text` peso 800 e os inativos em
  `--text` a 60% de opacidade (não `--muted`, que é marrom-acinzentado). O sublinhado de largura total
  sai e entra **um único indicador**: uma barra de 24 x 3px, raio de 3px, `var(--accent)`, centrada sob o
  ativo, que **desliza** entre as seções com `transform: translateX()` e `width` em 260ms
  `var(--ease-out)`. Os ícones das seções caem para 16px a 70%.
- Abaixo de 1040px valem as regras atuais (sem ícones, sem relógio).

### 3.8 Filtros e busca da estante

- `.tabs` vira um **controle segmentado**: o contêiner tem `display: inline-flex; padding: 4px; gap: 2px;`
  `background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.07); border-radius: 999px; height: 40px`.
  - Item: `height: 32px; padding: 0 14px; border: 0; background: transparent; color: rgba(244,241,233,.66); font-weight: 600`.
  - Ativo: um fundo único que desliza (`.seg-ind`, `position: absolute`, 260ms `var(--ease-out)`) com
    `background: color-mix(in srgb, var(--accent) 18%, transparent)`, texto em `var(--accent)` e
    `box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent)`.
  - Contagem: 11px, `tabular-nums`, opacidade de .6, depois do nome.
  - As prateleiras do jogador (`.tab-shelf`, decisão 95) ficam depois de um filete vertical de 1px.
- **Busca**: um círculo de lupa de 40px que se abre num campo de 280px (220ms `var(--ease-out)`) no
  clique ou no "/". Placeholder curto: "Buscar na estante". O Ctrl+K continua abrindo a busca geral.

### 3.9 Teclado e controle

Na fileira, foco "itinerante": só o tile eleito tem `tabindex="0"`; os outros têm `-1`. O `Tab` passa
então fileira, Jogar, Detalhes, Sua estante, e daí para a estante.

| Entrada | No palco |
|---|---|
| ← / → (D-pad, analógico) | Anda na fileira. No primeiro e no último tile, para (não dá a volta), com um "encosto" de 6px (`translateX` e retorno em 160ms) que some com movimento reduzido. |
| Home / End | Primeiro e último tile. |
| ↑ (na fileira) | Vai ao Jogar. ← / → alternam entre Jogar, Detalhes e Favorito. |
| ↓ (nos botões) | Volta à fileira, no tile eleito. |
| ↓ (na fileira) | Vai à estante: rola até `.shelf-head` e foca o primeiro cartão da grade. ↑ na primeira linha da grade volta à fileira. |
| Enter / A | No tile: **Jogar**, se o jogo está pronto (`ready`), como num console; se não, abre a página do jogo. No Jogar ou no Detalhes, faz o que o botão diz. |
| I / Y | Detalhes do jogo eleito (abre a página com a View Transition da capa que já existe). |
| Esc / B | No palco não faz nada (já é a raiz). Na estante, volta ao palco e foca o tile eleito. |
| LB / RB | As seções do alto (Biblioteca, Emuladores...), como hoje quando não há abas. No palco, `padTab` deve ignorar o `#tabs` (que é da estante). Na estante, LB/RB trocam os filtros. |
| Menu / Start | Modo TV (como hoje). |

Implementação: em `padPoll`, se `document.activeElement` está dentro de `#home`, mandar `dx/dy/ok/y` para
um `homeMove()` próprio antes do `padMove` genérico (que é espacial e pularia tiles com `tabindex=-1`). O
mesmo `homeMove()` atende ao `keydown` das setas dentro do `#home`.

**Primeiro foco**: ao abrir o programa, o primeiro tile fica "eleito" (`aria-selected=true`, arte no
fundo), mas sem roubar o foco do DOM. O primeiro ↓, →, Enter ou botão do controle já começa dali.

**Som**: reaproveitar `tvSound` (tons sintetizados por nós): `move` ao andar na fileira e `ok` ao Jogar,
com ganho 30% menor que no Modo TV, **só** com teclado ou controle (`body.pad-on` ou a última entrada foi
tecla), nunca no hover do mouse, e respeitando `look.sounds` do perfil.

### 3.10 Movimento reduzido e desempenho

Com `@media (prefers-reduced-motion: reduce)` ou `body.no-motion`:
- O tile muda de tamanho **sem transição**; o anel e a sombra mudam na hora.
- A arte cruza só a opacidade, em 200ms linear, sem o `scale` lento.
- Sem o brilho diagonal, sem o "encosto" nas pontas, sem o ponto pulsando, sem o deslocamento de 8px no
  bloco de info (só opacidade, em 120ms).
- `scrollIntoView` com `behavior: 'auto'`.

Desempenho:
- No máximo duas camadas de arte no DOM. `will-change: opacity, transform` só durante a troca
  (adicionar e tirar uma classe).
- Nenhum `backdrop-filter` no palco nem na fileira (só na barra `.solid`).
- Sem animação infinita além do ponto de "Jogando".
- O palco não renderiza de novo quando muda o filtro da estante: `renderHome()` roda só quando muda a
  lista de recentes (compare uma chave de ids, como `gridEl._shelf` faz).

### 3.11 Onde fica no código

- `ui/index.html`: `<section id="home" class="home" aria-label="Início"></section>` no início de
  `#library`, no lugar do `#lib-hero`; `<div id="shelf-head">` antes do `.tabs`. O `#lib-title` continua
  só para Catálogo e Comunidade.
- `ui/app.js`: `renderHome()` (substitui `renderLibHero`), `homeSelect(i, { via })`, `homeMove(dx, dy)`,
  o observador do palco e o da barra. `backdropArt()` passa a ignorar `focusArt` enquanto o palco está
  visível (o palco tem a arte nítida dele).
- O palco só aparece na Biblioteca sem catálogo nem comunidade. Quando a aba vira um emulador temático
  (decisão 102, `lib-themed`), o palco continua em cima e a estante temática fica embaixo, sem mudança.
- A opção do perfil `look.banner_home === false` passa a significar "abrir direto na estante": sem palco,
  com o `.shelf-head` no topo.
- Textos novos em português (Início, Continuar jogando, Toda a estante, Sua estante, Detalhes, Jogado
  por último, Nunca jogado, Buscar na estante...) precisam de entrada em inglês (`en-extra.txt` e rebuild,
  ou direto em `ui/i18n-en.js`).
- Vira a **decisão 103** em `docs/ARCHITECTURE_DECISIONS.md` quando for implementado.

---

## 4. Refinamentos globais (pequenos, alto impacto)

Em ordem de impacto por esforço.

1. **Uma ação dourada por tela.** Só Jogar (e o botão principal de diálogos) é dourado cheio. Adicionar,
   Instalar, "Já tenho" etc. viram botões neutros com o ícone em `--accent`.
2. **Escala de raios** (tokens): `--r-xs: 6px` (selos), `--r-sm: 8px` (campos), `--r-md: 12px` (botões,
   tiles, cartões pequenos; = `--radius`), `--r-lg: 16px` (caixas `.box`, cartões de emulador),
   `--r-xl: 22px` (diálogos), `999px` só para pílulas e controles segmentados. Trocar os 10, 14 e 18px
   soltos por esses tokens.
3. **Escala de elevação**:
   `--shadow-1: 0 1px 2px rgba(0,0,0,.4), 0 2px 8px rgba(0,0,0,.25)` (botões, selos),
   `--shadow-2: 0 6px 18px rgba(0,0,0,.45)` (tiles, cartões),
   `--shadow-3: 0 24px 60px rgba(0,0,0,.6)` (diálogos, capa em destaque),
   e um realce de borda de cima em todos os painéis: `inset 0 1px 0 rgba(255,255,255,.05)`.
4. **Um anel de foco para tudo**: `--ring: 0 0 0 2px var(--bg), 0 0 0 4px var(--accent)`.
   `:focus-visible { outline: none; box-shadow: var(--ring), <a sombra do elemento>; }` segue o raio do
   elemento. Os cartões da estante mantêm o brilho próprio deles.
5. **Botões que parecem botões.** `button.ghost` ganha `background: rgba(255,255,255,.06);
   border-color: rgba(255,255,255,.08)` e altura fixa por token: `--h-sm: 32px`, `--h-md: 40px`,
   `--h-lg: 48px`, `--h-xl: 56px`. O `button.link` sublinhado fica só para links de verdade (abrir site,
   pasta).
6. **Painéis sólidos e calmos**: `.box` e `.emu-card` com `background: var(--panel)` sólido (hoje é
   translúcido), `border: 1px solid rgba(255,255,255,.06)`, `--r-lg` e `--shadow-2`. Sai a listra de 3px
   do topo do `.emu-card`; o estado (instalado, falta algo) vira um ponto de 8px com a cor ao lado do
   nome, mais o texto que já existe.
7. **Novo tom de texto** `--text-2: #c9c4b8`, para textos secundários sobre arte e sobre painéis (o
   `--muted #949086` fica para legendas pequenas sobre o fundo preto).
8. **Barra de rolagem de overlay**: `scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent;`
   e, no `::-webkit-scrollbar`, 8px, trilho transparente e polegar com raio de 99px que acende para .28 no
   hover. No palco, nenhuma barra.
9. **Imagens que entram, não pipocam**: `img` de capa com `opacity: 0` até o `load` e depois 240ms
   `var(--ease-out)`. Enquanto carrega, o fundo do tile/caixa é `var(--panel-2)` com um degradê estático,
   sem shimmer infinito.
10. **Troca de seção com direção**: ao ir de uma seção para outra no `.nav`, o conteúdo novo entra 16px
    pelo lado da seção escolhida (para a direita, se ela está à direita), em 240ms `var(--ease-out)`, e
    o antigo sai em 140ms. Reaproveita o padrão `slide-r/slide-l` do Modo TV e a View Transition atual.
11. **Cabeçalhos de página à esquerda**: Emuladores, Estatísticas e Comunidade com título Archivo 800
    32px alinhado por `--stage-x`, subtítulo em `--text-2` e ações à direita na mesma linha. Hoje
    `#lib-title` e as abas ficam centralizados.
12. **Vazios compostos**: `#empty` vira um painel de 520px de largura máxima, centrado, com a marca do
    Shelfport em 72px a 14% de opacidade, um título Archivo 800 24px ("Sua estante está vazia"), uma
    linha de texto e **um** botão principal ("Adicionar jogos") mais um secundário ("Instalar um port").
    No palco, sem jogos, a fileira mostra três tiles fantasmas (`rgba(255,255,255,.04)`, borda tracejada
    de 1px) e o bloco de info diz "Comece pela estante" com o botão Adicionar dourado (aqui sim, porque é
    a única ação).
13. **Corpo em Archivo** (a testar): `body { font: 450 14.5px/1.5 var(--wide); font-stretch: 100%; }`.
    Tira o ar de "programa de Windows" do Segoe UI e unifica com os títulos. Conferir a legibilidade em
    12px nos selos antes de adotar; se ficar ruim, manter o Segoe só para `.chip` e `.meta`.
14. **Tooltips próprios** para os botões de ícone (Modo TV, ajustes, busca): bolha `var(--panel-2)`, 12px,
    raio de 8px, aparece após 400ms em 120ms. Substitui o `title` nativo, que tem cara de Windows 7.
15. **Menus** (`.menu-list`): raio `--r-lg`, `--shadow-3`, itens com 40px de altura e ícone de 16px à
    esquerda, hover em `rgba(255,255,255,.06)` com raio de 8px. A animação atual de 180ms fica.
16. **Toast**: pílula de 44px de altura, ícone de estado à esquerda, `--shadow-3`, na base com 24px de
    margem; a entrada de 280ms fica.

---

## 5. O que NÃO mudar

- **A estante de caixas** (decisões 90 e 91): as caixas 3D, a prateleira (`.shelf-slot::after`), o virar a
  caixa (F/Y), as três densidades, a capa gerada (`genCover`). O palco fica **acima** da estante; não a
  substitui.
- **O visual por emulador** (decisão 102): fundos SVG (`.emu-bg`), os cinco formatos (grade, fileira,
  vitrine, duas áreas, trilho), os jeitos de foco (`data-focus` lift/tilt/edge/rise), a cor `--emu`, inclusive
  quando a Biblioteca filtra um console (`#library.lib-themed`).
- **O Modo TV**: `.tv*` e `renderTv` ficam intactos. O palco do modo janela é parente dele, mas com medidas
  próprias para janela, sem rodapé de botões e com o mouse como cidadão de primeira classe.
- **O mapa do controle**: A, B, Y, LB/RB, Menu, a página do jogo e o "Testar controle".
- **A identidade**: preto `--bg #08080a`, dourado `--gold #d9b45a` como acento, a cor do perfil podendo
  tomar o lugar do acento (`--red`/`--accent`), o Archivo embutido (OFL, `ui/fonts/OFL-Archivo.txt`), a
  marca do Shelfport.
- **A View Transition da capa** até a página do jogo (decisão 80) e o fundo borrado (`.backdrop`) fora do
  palco.
- **EN/PT**: todo texto novo entra com tradução.
- **Originalidade**: nada de "Games/Media", botões com símbolos de controle de console, sons de console,
  ícones de marca ou disposição pixel a pixel de qualquer dashboard. O que se toma é o padrão (arte
  protagonista, fileira na base, foco que cresce), não o desenho.
