# Capturas do site

O site novo (`site/`) usa prints e clipes do próprio Shelfport. Todos seguem as regras de
`SITE.md`: nada de capa de jogo, logo ou arte de outras empresas.

## O que já está gravado

Feitos numa biblioteca de demonstração: dez jogos fictícios ("Maré Negra", "Coroa de Ferro",
"O Faroleiro"...) com arte abstrata desenhada para isso, rodando a interface real do programa
em 1600×1000.

| Arquivo | Onde aparece no site | O que mostra |
|---|---|---|
| `img/biblioteca.jpg` | capa do vídeo da Visão geral, Recursos > Biblioteca, imagem de compartilhamento | A biblioteca com "Continuar jogando" |
| `video/foco.webm` | Visão geral (topo), Galeria | O cursor passando pelos jogos e o fundo mudando para a arte de cada um |
| `video/abrir-jogo.webm` | Recursos > Biblioteca, Galeria | Clicar num jogo: a capa vai até a página dele e volta |
| `video/modo-tv.webm` | Visão geral ("Do sofá"), Galeria | O Modo TV andando pelas setas e trocando de seção |
| `img/modo-tv.jpg` | Recursos > Modo TV, Galeria | O Modo TV parado |
| `img/jogo.jpg` | Recursos > Saves, Galeria | Página de um jogo com o recado de onde parou |
| `img/antes-de-jogar.jpg` | Visão geral, Recursos > Antes de jogar, Galeria | Página de um jogo de PS2: o quadro do emulador (PCSX2 achado, BIOS ok) e a linha "Seu PC". Sem a linha "Pasta do jogo" (mostra o caminho do PC) |
| `img/sua-copia.jpg` | Segurança | Port verificado (Banjo-Kazooie) pedindo a ROM da sua cópia. Gravado na vitrine (`capturas-site/copia.mjs`), nunca com port da Comunidade nem caminho do PC |
| `img/emuladores.jpg` | Fora da página (fica para o kit de imprensa) | Os cartões dos consoles, tela inteira |
| `img/emu-instala.jpg` | Emuladores, passo 01 | Cartão do Nintendo 64: escolha RMG/ares, "não está neste PC", botão Instalar |
| `img/emu-falta.jpg` | Emuladores, passo 02 | Cartão do Xbox: xemu instalado pelo Shelfport e os arquivos do console que faltam |
| `img/emu-pronto.jpg` | Emuladores, passo 03 | Cartão do PlayStation 2: o PCSX2 que já estava no PC, BIOS e RetroAchievements em ordem |
| `img/emu-estante.jpg`, `img/emu-estante-m.jpg` | Emuladores, "Cada emulador, uma estante" (a `-m` no celular) | A fileira de caixas da aba do PCSX2, sobre a cor e o desenho dele |
| `img/perfis.jpg` | Recursos > Perfis, Galeria | "Quem vai jogar?" com três perfis |
| `img/conquista.png` | Recursos > Conquistas, Galeria | O aviso de conquista dourado |

## O que só dá para gravar com o programa de verdade

Estas mostram o Shelfport junto do mundo real (um jogo rodando, o controle na mão). Têm lugar
reservado na Galeria (comentário no fim dela em `index.html`).

1. **`video/jogo-com-conquista.webm`**: um jogo rodando e o aviso dourado de conquista subindo
   no canto. Use um jogo grátis e de código aberto (por exemplo SuperTuxKart, adicionado como Jogo
   de PC) ou um port com as conquistas do próprio Shelfport. Evite jogos de grandes empresas,
   porque a imagem do jogo é deles. Para forçar o aviso sem jogar até a conquista: Configurações >
   Conquistas > Testar aviso.
2. **`video/controle-na-mao.webm`**: filmado com o celular, de lado e um pouco por cima, a TV ou o
   monitor com o Modo TV e as mãos no controle trocando de jogo. Luz baixa no quarto e a tela clara
   ficam bonitas; deixe a tela ocupar dois terços da imagem.
3. **`video/instalar-emulador.webm`**: em Emuladores, clicar em "Instalar o DuckStation" e ver a
   barra até "pronto". Corte a espera do meio se passar de 10 segundos.
4. **`video/voltar-do-jogo.webm`** (opcional): dentro de um jogo, segurar o botão Xbox/PS e o
   Shelfport voltar para a frente.

## Como gravar

- **Janela:** o Shelfport maximizado numa tela de 1920×1080, com a escala do Windows em 100%. Para
  os prints, 1600×1000 também serve. Feche o resto, esconda os ícones da área de trabalho.
- **Programa:** OBS Studio (grátis) em 60 quadros por segundo, ou a Xbox Game Bar (Win + Alt + R).
  O site aceita WebM (melhor) ou MP4. Sem som.
- **Tamanho:** de 5 a 10 segundos, até uns 6 MB cada. Comece e termine na mesma tela, para o vídeo
  dar a volta sem pular.
- **Privacidade:** use um perfil de teste. Nada de nome de usuário em caminhos de pasta, conta da
  Steam, e-mail ou chave de API na imagem.
- **Prints:** PNG para imagens pequenas com texto (como o aviso de conquista), JPG de qualidade 85
  a 90 para telas inteiras.

Depois de gravar, coloque o arquivo em `site/video/` (ou `site/img/`) e adicione o botão na
Galeria seguindo os que já estão lá: `data-full` é o arquivo que abre ampliado.

## Capítulo Emuladores (`capturas-site/emuladores.mjs`)

As cinco fotos `img/emu-*.jpg` saem da vitrine (porta 4190) com os emuladores **de verdade deste PC**:
`capturas-site/emu-state.js` lê `src-tauri/src/emu.rs` (consoles e emuladores), `emulators.json`, a biblioteca e
as pastas de BIOS, e repete as regras do programa (`locate`, `pick`, `needs_status`). O que não está no PC aparece
como não instalado; nenhum caminho do PC é enviado (o quadro "Pasta do Shelfport" fica fora dos cortes). O nome
da conta do RetroAchievements é trocado pelo nome do perfil da vitrine ("Principal").

Para regravar:

1. `SHOWCASE=1 node capturas-site/serve-ui.js <caminho absoluto>/recomphub/ui 4190`
2. `node capturas-site/emuladores.mjs <pasta>` (`--debug` grava também as telas inteiras)
3. Recomprima para o site: `ffmpeg -i <pasta>/emu-estante.jpg -q:v 4 site/img/emu-estante.jpg` (o mesmo para as outras).

Os três cartões saem do mesmo tamanho (380×279 em escala 2, com 10 px do fundo escuro em volta). Se o estado do
PC mudar (um emulador instalado, uma BIOS posta na pasta), os cartões mudam junto: confira se o texto do
capítulo ainda bate com eles. Evite o cartão do PlayStation 3: ele diz onde baixar o firmware.
