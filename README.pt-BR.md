# Shelfport

[English](README.md) · [Site](https://recomphub-app.github.io/recomphub/) · [Baixar](https://github.com/recomphub-app/recomphub/releases/latest)

Launcher gratuito para Windows dos ports nativos de jogos de console (recompilações e decompilações).
Ele instala cada port da versão oficial no GitHub do projeto, confere os arquivos da sua própria cópia
do jogo e guarda os seus saves. Os jogos da Steam, da Epic, da GOG e dos emuladores ficam na mesma
biblioteca.

> A interface está em português e em inglês (Configurações > Geral > Idioma). O Shelfport se chamava Black Flag
> até a versão 0.63; instalar ele troca o programa antigo e mantém a biblioteca, os saves e os perfis.

![A biblioteca: caixas de jogo de pé numa estante](site/img/biblioteca.jpg)

## O que ele faz

- Cada port vem da versão oficial do projeto, com o SHA-256 conferido
  quando o projeto publica. A página de cada jogo dá o crédito a quem fez o port.
- A sua cópia do jogo é conferida: ROMs pelo hash, dumps de PS4 pelo `param.sfo`. Quando algo está errado, diz
  qual região ou versão o port espera.
- Nos ports que trazem o `recomplauncher.json` (um formato público), os arquivos do jogo, as
  opções de abrir e as pastas de save funcionam sem configurar nada.
- A aba Comunidade traz centenas de ports achados no GitHub. Projetos ainda sem versão aparecem como
  "Em andamento", dá para pedir aviso quando sair a primeira, e projetos muito novos vêm com alerta de
  golpe.
- Jogos da Steam, Epic e GOG lidos do disco, sem login. 16 emuladores para 24
  consoles, baixados das páginas oficiais. BIOS e firmware conferidos, nunca baixados.
- Backup automático dos saves ao fechar o jogo, restaurar qualquer backup, e uma pasta que você já
  sincroniza (OneDrive, Dropbox…) leva os saves para outro PC.
- O tempo de jogo conta mesmo quando o jogo é aberto por fora. Conquistas lidas
  do save de alguns ports (Banjo-Kazooie, Majora's Mask, Harvest Moon 64), do RetroAchievements (só
  leitura) e da Steam, com aviso por cima do jogo.
- O programa inteiro funciona com controle de Xbox ou PlayStation, e o Modo TV vira uma
  fileira de caixas em tela cheia.
- Quando o jogo fecha com erro, o código de saída, o registro de erros do Windows e o crash dump
  viram uma explicação simples, com Visual C++ e DirectX instalados com um clique.

![O verso de uma caixa, virada na estante](site/img/verso.jpg)

## O que ele nunca faz

- Baixar, hospedar ou indicar jogos, ROMs, BIOS ou repacks. Você usa a sua cópia.
- Rodar instaladores de terceiros ou entrar em alguma conta por você.
- Mexer no código de um port. O Shelfport só instala a versão oficial.

## Instalar

Baixe o `Shelfport_x.y.z_x64-setup.exe` em [Releases](https://github.com/recomphub-app/recomphub/releases/latest).
Windows 10 ou 11, 64 bits.

O instalador ainda não tem assinatura digital, então o SmartScreen do Windows pode avisar. Clique em
**Mais informações** e depois em **Executar assim mesmo**. Depois de instalado, o programa se atualiza
pela mesma página de versões e confere o SHA-256 do instalador antes de rodar.

## Ports verificados

| Jogo | Port | Você fornece |
| --- | --- | --- |
| God of War III Remastered | [SpartanPort](https://github.com/FelipePrado0/SpartanPort) | O dump da sua cópia de PS4 (CUSA01623 ou CUSA01715) |
| Banjo-Kazooie | [Banjo: Recompiled](https://github.com/BanjoRecomp/BanjoRecomp) | A sua ROM, USA 1.0 |
| The Legend of Zelda: Majora's Mask | [Zelda 64: Recompiled](https://github.com/Zelda64Recomp/Zelda64Recomp) | A sua ROM, USA 1.0 |
| Donkey Kong 64 | [Donkey Kong 64: Recompiled](https://github.com/Rainchus/Donkey-Kong-64-Recompiled) | A sua ROM, USA |
| Harvest Moon 64 | [Harvest Moon 64: Recompiled](https://github.com/HarvestMoon64Recomp/HarvestMoon64Recomp) | A sua ROM, USA |

Os ports da aba Comunidade não são conferidos por nós, e o programa avisa isso antes de instalar.

## Como é feito

O Shelfport é feito pelo Gustavo, do Brasil. **A maior parte do código é escrita com IA** (Claude, com
o Codex como segundo revisor), e cada build roda 144 testes automáticos no GitHub Actions antes de
gerar o instalador. Dizemos isso logo de cara porque a comunidade de recomp tem bons motivos para
desconfiar de projetos feitos com IA. O Shelfport não contém nem altera código de nenhum port.

Tauri 2, Rust e HTML/CSS/JS puro. Para compilar, Node 22 e Rust estável:

```
npm install
npx tauri icon app-icon.png
npx tauri dev
```

As decisões de projeto estão em [docs/ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md) e o
andamento em [docs/STATUS.md](docs/STATUS.md).

## Onde ficam os seus dados

- Biblioteca, tempo de jogo e perfis: `%APPDATA%\io.github.recomphub\`
- Ports instalados pelo Shelfport: `%LOCALAPPDATA%\io.github.recomphub\games\`

## Política de assinatura de código

Veja [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md) (Code signing policy): o que é assinado, quem aprova e com
quais serviços o Shelfport conversa.

## Licença

MIT (veja `LICENSE`). Cada port pertence aos seus autores, com a própria licença. O Shelfport não tem
ligação com a Nintendo, a Sony, a Ubisoft nem com os projetos de port.
