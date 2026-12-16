# Kit de imprensa: Shelfport

Atualizado em 16/12/2026 (versão 0.67.0).

## O que é

Shelfport é um launcher gratuito e de código aberto (MIT) para Windows 10/11 que junta, numa estante com cara de
console, jogos da Steam, Epic e GOG, emuladores e ports nativos de jogos de console (recompilações e decompilações).
Instala cada port da versão oficial do projeto e confere a cópia do jogo que o jogador já tem. É feito no Brasil por
Gustavo, com ajuda de IA (declarado no README).

## 5 fatos

1. **Gratuito e aberto:** licença MIT, código no GitHub. Interface em inglês e português do Brasil.
2. **Instalação verificada:** o port vem da release oficial do projeto, com SHA-256 conferido quando publicado, e a cópia do jogo do jogador é conferida por hash (o programa diz qual região/versão o port espera).
3. **Tudo num lugar:** Steam, Epic e GOG lidos do disco sem login, 16 emuladores para 24 consoles baixados das páginas oficiais, e ports nativos. Saves com backup ao fechar o jogo; funciona inteiro com controle e tem Modo TV.
4. **Novidades da 0.66 e 0.67 (dezembro de 2026):** a Biblioteca abre como a tela inicial de um console; o Modo TV cobre a tela com a arte do jogo e troca de jogo com suavidade; Steam, Epic e GOG viraram uma aba só; a aba Comunidade, com centenas de ports achados no GitHub, atualiza a cada 2 horas e esconde repositórios isca.
5. **O que nunca faz:** não baixa, hospeda nem indica jogos, ROMs ou BIOS; não roda instaladores de terceiros; não altera o código de nenhum port. Ports verificados hoje: Banjo: Recompiled, Zelda 64: Recompiled, Donkey Kong 64: Recompiled, Harvest Moon 64: Recompiled e SpartanPort.

## Transparência (diga logo, sem rodeio)

A maior parte do código é escrita com IA (Claude, com Codex como revisor). Cada build roda mais de 150 testes automáticos.
O Shelfport não contém nem altera código de port. O instalador ainda não é assinado (o SmartScreen avisa; pedido de
assinatura gratuita em andamento na SignPath, ver `CODE_SIGNING_POLICY.md`).

## Links

- Site: https://recomphub-app.github.io/recomphub/
- Repositório: https://github.com/recomphub-app/recomphub
- Download: https://github.com/recomphub-app/recomphub/releases/latest
- Contato e perguntas: GitHub Issues, https://github.com/recomphub-app/recomphub/issues

## Imagens (pasta `site/img`, jogos fictícios, sem arte de terceiros; livres para uso na matéria)

| Arquivo | O que mostra |
|---|---|
| `biblioteca.jpg` | A biblioteca com "Continuar jogando" (1600x1000) |
| `modo-tv.jpg` | O Modo TV |
| `jogo.jpg` | Página de um jogo com o recado de onde parou |
| `verso.jpg` | O verso de uma caixa virada na estante |
| `sua-copia.jpg` | A conferência da cópia do jogo |
| `antes-de-jogar.jpg` | Aviso de Visual C++/OneDrive com botões de correção |
| `emuladores.jpg` | Os cartões dos consoles |
| `perfis.jpg` | "Quem vai jogar?" com três perfis |
| `conquista.png` | O aviso dourado de conquista |
| `icone.png`, `logo.svg` | Ícone e logo |

Vídeos (`site/video`): `foco.webm` (13 s), `abrir-jogo.webm` (11 s), `modo-tv.webm` (13 s). Há versão MP4 sob pedido.

## Observações para o jornalista

Não há capas, logos nem interfaces de console nas imagens. Nenhum jogo é oferecido: o jogador usa a própria cópia.
Os projetos de port pertencem aos seus autores e têm licenças próprias; o Shelfport não é afiliado a eles nem à
Nintendo, Sony, Ubisoft ou outras empresas.
