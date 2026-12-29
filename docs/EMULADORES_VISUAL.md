# Visual por emulador (pesquisa de 02/12/2026)

Pesquisa feita pelo Codex (com busca na web), crítica do Gemini e plano do Claude. O que entrou no programa está na decisão 102.

## Pesquisa do Codex


A ideia mais útil encontrada nesses projetos é tratar cada sistema como um **ambiente de navegação**: a identidade pode vir da composição, do ritmo e do jeito de apresentar a coleção, sem precisar de marcas ou assets oficiais. A proposta abaixo mantém as capas existentes e desenha fundos e ornamentos próprios para o Shelfport.

## Referências pesquisadas

| Projeto | O que faz bem para dar identidade | Licença e cuidado |
|---|---|---|
| [ES-DE](https://github.com/rr-retroroot/emulationstation-de) | Organiza a experiência por sistema e permite que temas variem composição, proporção de tela e apresentação da biblioteca. É uma referência forte para pensar em um tema como linguagem visual de um sistema inteiro. | O programa é MIT, segundo o [FAQ do projeto](https://github.com/rr-retroroot/emulationstation-de/blob/master/FAQ.md). **Cada tema tem sua própria licença**; conferir o repositório antes de reutilizar qualquer coisa. |
| [Pegasus Frontend](https://pegasus-frontend.org/docs/) | Separa conteúdo e apresentação: temas podem construir layouts próprios para coleções, com foco em personalização e desempenho. A [galeria de temas](https://pegasus-frontend.org/tools/themes/) ajuda a observar diferentes ritmos de navegação. | O programa é GPL-3.0-or-later ([licença](https://github.com/mmatyas/pegasus-frontend/blob/master/LICENSE.md)). Licenças de temas variam; usar como referência visual, sem copiar código ou assets. |
| [RetroArch](https://www.retroarch.com/interface.html) | Mostra como a mesma biblioteca pode servir diferentes contextos: XMB privilegia navegação por controle, Ozone oferece uma interface geral e Material UI atende interação por toque. É útil para estudar hierarquia e navegação por foco. | O projeto é GPLv3 ([repositório](https://github.com/libretro/RetroArch)). O Shelfport deve se inspirar nos padrões, sem transpor código, assets ou reproduzir interfaces associadas a marcas. |
| [Batocera](https://www.batocera.org/themes) | Seus temas mostram como fundos, painéis, metadados e layouts por sistema podem mudar o clima da coleção. A documentação explica como os temas de EmulationStation são estruturados. | A distribuição agrega componentes com licenças variadas; o código próprio da equipe é LGPLv3 segundo a [página de licenças](https://wiki.batocera.org/license). **Temas também variam**; alguns têm assets grandes ou restrições próprias. |
| [RetroBat](https://github.com/RetroBat-Official/retrobat) | Traz a lógica de uma experiência de sala de estar para Windows e uma coleção de temas voltados à navegação por controle. É uma boa referência para foco visível e leitura a distância. | O código da equipe é LGPLv3; o conteúdo gráfico do projeto está sob CC BY-NC-SA 4.0, conforme a [licença do projeto](https://github.com/RetroBat-Official/retrobat/blob/main/license.txt). Não reutilizar conteúdo gráfico no Shelfport. |
| [Playnite](https://github.com/JosefNemec/Playnite) | Combina visualizações desktop e tela cheia, com temas que podem mudar bastante a apresentação da biblioteca. A documentação de temas mostra como separar aparência e dados. | O programa é MIT ([licença](https://github.com/JosefNemec/Playnite/blob/master/LICENSE.md)); temas comunitários têm licenças próprias. |
| [Lakka](https://www.lakka.tv/doc/Home/) | A interface integrada ao RetroArch é uma referência para navegação direta por listas e controle, com pouca distração ao redor da seleção atual. | Lakka usa RetroArch e inclui outros componentes; as licenças variam. Sua [FAQ](https://www.lakka.tv/doc/FAQ/) também alerta que alguns emuladores incluídos têm licença não comercial. |
| [Kodi / Estuary](https://kodi.wiki/view/Add-on%3AEstuary) | Estuary organiza uma tela de TV em trilhos horizontais, com contexto visível e foco claro. Vale observar como acomodar metadados sem deixar a navegação pesada. | Estuary é GPL-2.0-or-later para código e CC BY-SA 4.0 para parte do conteúdo, conforme a [ficha oficial](https://kodi.wiki/view/Add-on%3AEstuary). Não copiar código ou imagens. |

**Licença do tema não é necessariamente a licença do programa.** Para estudar qualquer tema específico — especialmente os distribuídos por catálogos do Batocera ou ES-DE — é preciso verificar seu repositório e os direitos de cada imagem, fonte e outro asset. Aqui, as referências servem para observar padrões; a implementação sugerida é desenhada do zero.

## Propostas para as 16 bibliotecas

As descrições de fundo são de padrões geométricos autorais para CSS ou SVG, sem logotipos ou imagens de marca. “Caixa” refere-se à capa 3D já usada pelo Shelfport.

1. **DuckStation — PlayStation**  
   Fundo com arcos concêntricos finos e pontos, como uma superfície óptica abstrata. Grade compacta de capas; a selecionada avança ligeiramente e revela título e ano. Archivo com títulos médios em peso 600; realce em âmbar e um brilho circular discreto.

2. **PCSX2 — PlayStation 2**  
   Faixas horizontais largas, com blocos verticais lembrando colunas de luz, em CSS. Fileira de capas maiores, com lombada bem visível; o movimento de seleção é uma subida curta e suave. Archivo em pesos 400/700; detalhe: linha de progresso segmentada para jogos recentes.

3. **RPCS3 — PlayStation 3**  
   Fundo em planos facetados, azul frio sobre preto, com linhas diagonais espaçadas. Grade em duas zonas: seleção grande à esquerda e títulos próximos em grade à direita. Archivo com algarismos tabulares para tempo e contagem; detalhe de uma moldura facetada no foco.

4. **shadPS4 — PlayStation 4**  
   Fundo com faixas inclinadas e campos de cor translúcidos, sempre em contraste baixo. Fileira horizontal com capa ampliada ao centro e vizinhas parcialmente visíveis; navegação lateral por controle. Archivo em peso 500; transição com deslizamento de 180 ms e sem parallax.

5. **PPSSPP — PSP**  
   Fundo de pequenas grades diagonais e molduras retangulares finas, sem imitar um aparelho. Capas em uma grade de cartões mais estreitos, com uma coluna lateral de favoritos e filtros. Archivo condensada por escala horizontal evitada: usar tamanho menor e espaçamento ajustado; detalhe de etiqueta textual para região ou formato.

6. **Dolphin — GameCube / Wii**  
   Fundo com ondas largas em contorno, como círculos se propagando. Grade espaçosa de caixas; foco faz uma rotação quase imperceptível em torno do eixo vertical. Archivo arredondada no ritmo, mas sem trocar a família; detalhe de pequenos marcadores circulares de plataforma.

7. **Cemu — Wii U**  
   Fundo em painéis retangulares sobrepostos, com divisão sutil entre tons de azul e cinza. Capas em prateleiras horizontais por coleção, com painel lateral de detalhes para o jogo selecionado. Archivo em 400 para metadados e 600 para título; detalhe: miniaturas de coleção em quadros alinhados.

8. **Ryujinx — Switch**  
   Fundo de retângulos arredondados deslocados, abstratos e sem silhuetas de controle. Fileira de capas com foco central e lista secundária de instalados ou favoritos. Archivo em 600, números de versão em 400; detalhe: selo de estado em texto (“instalado”, “favorito”), sem depender só de cor.

9. **xemu — Xbox**  
   Fundo de elipses amplas que se cruzam em verde escuro, sem reproduzir símbolos conhecidos. Grade de capas em cartões largos; a selecionada mostra uma faixa inferior com metadados. Archivo em 500; detalhe: trilha de navegação em forma de linha contínua que conecta filtros e seleção.

10. **Xenia — Xbox 360**  
    Fundo de linhas paralelas e curvas abertas em verde acinzentado. Prateleiras de capas com alternância entre fileira de recentes e grade completa. Archivo em peso 700 para títulos curtos e 400 para detalhes; detalhe: animação de foco por expansão de borda, não por escala grande.

11. **RMG — Nintendo 64**  
    Fundo de quadrados desalinhados e planos poligonais simples em tons de roxo e âmbar. Grade de caixas com lombadas coloridas por categoria, sem usar paleta ou iconografia de marca. Archivo em 600; detalhe: ao mover o foco, a capa se desloca alguns pixels e mostra a classificação textual.

12. **ares — sistemas clássicos variados**  
    Fundo editorial com linhas finas e círculos incompletos em cobre, configurável por sistema. Vista de catálogo: fileiras compactas com capa, título e ano; seleção abre um painel lateral. Archivo em 400/600; detalhe: etiqueta discreta com o nome da plataforma em texto.

13. **mGBA — Game Boy / Game Boy Advance**  
    Fundo de quadrícula larga com retângulos em verde suave e carvão. Grade densa de capas; opção alternativa de lista para bibliotecas grandes ou uso em tela menor. Archivo em 600 para títulos, 400 para plataforma; detalhe: marcador de progresso como pequenos quadrados preenchidos.

14. **melonDS — Nintendo DS**  
    Fundo dividido em dois campos retangulares, com uma costura visual horizontal entre eles. Grade de capas em cartões duplos, com metadados em um painel inferior que lembra uma segunda área de leitura. Archivo em 500; detalhe: foco percorre uma moldura de dois segmentos, sem reproduzir o hardware.

15. **Azahar — Nintendo 3DS**  
    Fundo com triângulos e polígonos em perspectiva leve, em rosa queimado e carvão. Capas em uma grade que abre espaço para uma seleção grande à direita e jogos vizinhos à esquerda. Archivo em 600; detalhe: pequenos pontos de profundidade no fundo, sem animá-los continuamente.

16. **Flycast — Dreamcast**  
    Fundo de arcos e linhas curvas em coral escuro, com bastante espaço vazio. Fileira horizontal de caixas com lombadas visíveis; ao focar, a capa se ergue e revela o tempo jogado. Archivo em 500; detalhe: uma linha curva acompanha a navegação, desenhada por CSS/SVG.

## O que evitar e ordem de implementação

- **Marcas e cópias:** não usar logotipos, nomes estilizados, ícones, fontes, sons, capturas de tela ou padrões de interface reconhecíveis dos fabricantes ou emuladores. Evitar copiar um tema específico mesmo que o código esteja disponível. As propostas acima usam associações abstratas de forma e ritmo.
- **Acessibilidade:** identidade não pode depender só da cor. Dar foco visível, contraste suficiente, alvos de controle confortáveis, navegação previsível por teclado e controle, e alternativa de lista. Respeitar `prefers-reduced-motion`; preservar seleção e posição ao alternar modos.
- **Desempenho:** para centenas de capas, virtualizar ou paginar a grade, carregar imagens sob demanda e evitar blur, sombras grandes, filtros e animação contínua. Limitar movimento à seleção atual e usar CSS transform/opacity.
- **Ordem sugerida:** começar com um sistema representativo de cada forma de navegação — Dolphin (grade), Flycast (fileira), Cemu (painel lateral) e melonDS (área dupla). Criar tokens e componentes reutilizáveis para fundo, capa e foco; depois aplicar variações aos demais sistemas. Por último, testar redimensionamento, teclado/controle, movimento reduzido e bibliotecas grandes em 1600×880 e em telas menores.

### Fontes

Licenças e documentação: [ES-DE](https://github.com/rr-retroroot/emulationstation-de/blob/master/FAQ.md), [Pegasus](https://github.com/mmatyas/pegasus-frontend/blob/master/LICENSE.md), [RetroArch](https://github.com/libretro/RetroArch) e [interfaces do RetroArch](https://www.retroarch.com/interface.html), [Batocera](https://wiki.batocera.org/license) e [temas Batocera](https://www.batocera.org/themes), [RetroBat](https://github.com/RetroBat-Official/retrobat/blob/main/license.txt), [Playnite](https://github.com/JosefNemec/Playnite/blob/master/LICENSE.md) e [documentação de temas](https://github.com/Playnite/Docs/blob/main/docs/manual/features/themesSupport/installingThemes.md), [Lakka](https://www.lakka.tv/doc/Home/) e [Estuary/Kodi](https://kodi.wiki/view/Add-on%3AEstuary).

## Plano do Claude

Plano do Claude para o visual por emulador (a partir da pesquisa do Codex):

Em vez de 16 telas feitas à mão, 5 formatos de biblioteca reaproveitáveis + 16 fundos desenhados + 4 jeitos de foco:

Formatos:
- grade: a estante de caixas de hoje (com densidade própria: compacta ou espaçosa).
- fileira: uma linha horizontal rolável, a caixa em foco maior, as vizinhas menores (como o Modo TV).
- vitrine: à esquerda o jogo em foco grande (capa, título, tempo, botão Jogar); à direita a grade. Passar o
  mouse ou o controle num jogo troca a vitrine.
- duas áreas: em cima o jogo em foco, uma costura horizontal, embaixo a grade (para o DS).
- trilho: uma fileira dos jogados há pouco e, abaixo, a grade completa.

Fundo: um padrão em SVG nosso, fixo atrás da página, na cor do emulador e com pouco contraste (arcos,
faixas, facetas, faixas inclinadas, grade diagonal, ondas, painéis, pílulas, elipses, linhas, quadrados,
linhas editoriais, quadrícula, campos divididos, triângulos, curvas). Nada animado em loop.

Foco: subir (lift), inclinar (tilt), borda acesa (edge) ou erguer com detalhe (rise), sempre com
transform/opacity e desligado em "menos movimento".

Mapa:
DuckStation grade compacta, arcos, lift | PCSX2 fileira, faixas, rise | RPCS3 vitrine, facetas, edge |
shadPS4 fileira, inclinadas, lift | PPSSPP grade compacta, grade diagonal, edge | Dolphin grade espaçosa,
ondas, tilt | Cemu vitrine, painéis, lift | Ryujinx fileira, pílulas, lift | xemu grade, elipses, edge |
Xenia trilho, linhas, edge | RMG grade, quadrados, rise | ares grade (catálogo), editorial, edge |
mGBA grade compacta, quadrícula, lift | melonDS duas áreas, campos divididos, lift | Azahar vitrine,
triângulos, lift | Flycast fileira, curvas, rise.

Controle e teclado continuam pelo foco dos cartões (a fileira rola sozinha até o cartão em foco). Com mais
de 300 jogos a fileira vira grade.

## Crítica do Gemini (gemini-3.1-flash-lite)

### 1. Onde concorda
- **Reutilização inteligente:** Reduzir 16 telas manuais a 5 layouts base evita duplicação absurda de código e mantém a consistência da aplicação.
- **Desempenho e Acessibilidade:** O uso de SVGs estáticos de baixo contraste e o respeito à preferência de "menos movimento" nas animações evitam poluição visual e problemas de acessibilidade.

### 2. Onde DISCORDA e por quê
- **A regra dos 300 jogos:** Discordo da cláusula *"Com mais de 300 jogos a fileira vira grade"*. Isso quebra a promessa de identidade visual do emulador para colecionadores hardcore (público-alvo principal), que facilmente ultrapassam essa marca. O formato (`fileira`, `trilho`) deve ser mantido com virtualização de lista, e não descartado por volume.

### 3. Onde falha
- **Usabilidade:** O formato `vitrine` (RPCS3, Cemu, Azahar) exige navegação em dois eixos (vitrine vs. grade lateral), o que pode ser confuso e cansativo ao navegar exclusivamente por controle remoto/gamepad.
- **Identidade fraca / Risco de marca:** As combinações de fundo (arcos, pílulas, elipses) e foco parecem arbitrárias. Atribuir "pílulas" ao Ryujinx ou "facetas" ao RPCS3 não cria conexão intuitiva com a história ou a marca dos consoles originais.
- **Desempenho:** Manter 16 assets SVG distintos no pacote e garantir contraste legível sobre capas de jogos caóticas gera um débito de design considerável.

### 4. Onde ficou de fora
- **Tratamento de mídias ausentes:** Como o sistema lida com jogos que não têm capa oficial ou banner panorâmico para os modos `vitrine` e `duas áreas`?
- **Hierarquia de estados:** Indicação visual de jogos favoritos, recém-adicionados ou já concluídos dentro dos formatos propostos.
- **Modo escuro/claro global:** O contraste dos SVGs de fundo pode quebrar se o usuário alternar temas.

### 5. Recomendação final
Mantenha a base de 5 layouts e o sistema de foco, mas **desacople a contagem de jogos dos formatos** (use rolagem virtualizada em vez de forçar a troca para grade). Além disso, crie um guia de design para vincular a escolha de fundo/foco à identidade gráfica real das plataformas (ex: estética de interface do PS3 para o RPCS3), garantindo coerência em vez de aleatoriedade.

## O que mudou depois da crítica

- A vitrine não tem foco próprio: ela acompanha o jogo em foco na grade, então o controle não precisa navegar em dois eixos.
- A fileira não vira grade com muitos jogos; as capas carregam aos poucos (loading=lazy).
- Não copiamos a estética das interfaces dos consoles (sugestão do Gemini para o RPCS3): os fundos continuam desenhos nossos, por causa do risco de marca.
- 29/12/2026, a pedido do Likon: a fileira saiu. PCSX2, shadPS4, Ryujinx e Flycast usam o trilho: a partir de 24 jogos, os jogados há pouco ficam numa linha que só anda pelas setas, e todos os jogos ficam na grade. Passar o mouse não move mais nada de lugar, e a roda do mouse rola a página.
