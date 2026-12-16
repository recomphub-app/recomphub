**Panorama pesquisado em 16/12/2026.** Recompilar não garante que um jogo esteja completo ou jogável: separo abaixo projetos lançados, experimentais e recursos documentados. Não encontrei confirmação confiável para todos os nomes e plataformas citados.

### Projetos e ports

- **N64Recomp** é uma ferramenta para recompilar binários de N64 para C; precisa de um runtime e de adaptações próprias do jogo. [README do N64Recomp](https://github.com/N64Recomp/N64Recomp/blob/main/README.md)
- **XenonRecomp** é uma ferramenta para converter executáveis de Xbox 360 em C++; por si só, não fornece runtime. [XenonRecomp](https://github.com/hedge-dev/XenonRecomp)
- **ReXGlue** também gera C++ a partir de código PowerPC do Xbox 360 e está em desenvolvimento inicial. [README do ReXGlue SDK](https://github.com/XHYN-PH/XHYN-IV-recomp/blob/main/glue/rexglue-sdk-main/README.md)
- **Unleashed Recompiled** é um port para PC de *Sonic Unleashed* do Xbox 360, feito com recompilação estática e XenonRecomp. [Projeto](https://github.com/hedge-dev/UnleashedRecomp)
- **Marathon Recompiled**: a fonte consultada usa “Marathon” como nome interno de *Sonic the Hedgehog (2006)*, mas não confirmei por fonte primária o anúncio específico de uma versão 1.0 em dezembro de 2026. [Ferramenta Marathon](https://github.com/hyperbx/Marathon/releases)
- **Mario Kart World** tem uma recompilação para Linux e Windows. O projeto se declara em estágio inicial; relata corridas a 60 fps em GPUs de alto desempenho, com problemas conhecidos e sem jogo online integrado. [mkw-recomp](https://github.com/adriadam10/mkw-recomp)
- **PS2**: há projetos em andamento, incluindo uma recompilação de *GTA: San Andreas* para programa nativo, descrita como versão inicial. [GTA SA PS2 Recompiled](https://github.com/batinium/gta-sa-ps2-recompiled)
- **PS3**: *Demon’s Souls* tem uma recompilação que relata o primeiro nível jogável. Outro projeto declara o jogo inteiro jogável, mas isso não confirma estabilidade equivalente a um port final. [W3SS/DemonsSoulsRecomp](https://github.com/W3SS/DemonsSoulsRecomp), [timboat/demons-souls-recomp](https://github.com/timboat/demons-souls-recomp)
- **PSP**: encontrei uma ferramenta/versão de PSPRecomp associada ao projeto *Killzone: Liberation Recomp* e uma recompilação de *The Sims 2* para PSP. [PSP Recomp](https://github.com/Tzeentchnet/psp-recomp), [The Sims 2 PSP Recomp](https://github.com/tokenbroker/sims2-psp-recomp)
- **Switch/Switch 2**: há um catálogo comunitário de projetos, mas o estágio varia bastante entre títulos. *Mario Kart World* está marcado como inicial nesse catálogo. [Catálogo de projetos Switch](https://github.com/AIshihzong/awesome-switch-recomp)
- **Zelda: The Wind Waker**: não confirmei um port ou recompilação novos em dezembro de 2026 em fonte primária. Uma listagem de terceiros não basta para afirmar lançamento ou estado. [Lista de jogos recompilados](https://unbaked.games/recompiled-games/)

### Recursos que um launcher N64Recomp/RT64 poderia expor

- **Mods e pacotes de textura**: Zelda 64: Recompiled documenta instalação, ativação e configuração de mods e texture packs. [README do Zelda 64: Recompiled](https://github.com/Zelda64Recomp/Zelda64Recomp/blob/dev/README.md)
- **Formato de pacote**: RT64 documenta `.rtz`, um pacote com `rt64.json` e texturas; o formato aceita arquivos DDS ou PNG, e recomenda DDS para distribuição. [Formato e ferramentas de texture packs RT64](https://github.com/rt64/rt64/blob/main/TEXTURE-PACKS.md)
- **Resolução e proporção**: o projeto Zelda 64 documenta suporte a widescreen e ultrawide, com opção para posicionar o HUD em 16:9. [README do projeto](https://github.com/Zelda64Recomp/Zelda64Recomp/blob/dev/README.md)
- **Taxa de quadros**: o projeto documenta ajuste de framerate e correções para efeitos em taxas altas. Isso não significa que todos os jogos suportem 60 fps sem limitações. [README](https://github.com/Zelda64Recomp/Zelda64Recomp/blob/dev/README.md), [notas da versão 1.2.1](https://github.com/Zelda64Recomp/Zelda64Recomp/releases)
- **Controles e gyro**: há opção de câmera em dois analógicos e mira por giroscópio com controles compatíveis. É recurso documentado pelo Zelda 64: Recompiled, não uma capacidade universal de todo projeto N64Recomp. [README](https://github.com/Zelda64Recomp/Zelda64Recomp/blob/dev/README.md)
- **Ray tracing**: não confirmei nas fontes primárias consultadas que seja uma opção pronta e geral do RT64/N64Recomp para um launcher expor. A página do RT64 descreve recursos do renderer e avisa que suporte de emulador/plugin e ray tracing não estão disponíveis naquele repositório. [RT64](https://github.com/rt64/rt64)

Um launcher poderia apresentar esses itens como **opções por jogo/projeto**, ativando somente o que cada runtime documenta. Não confirmei um formato único de mod ou uma lista universal de recursos compatível com todos os ports.
