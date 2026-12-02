# Code signing policy

[Português](#política-de-assinatura-de-código)

Shelfport's Windows installer is being prepared for free code signing by
[SignPath Foundation](https://signpath.org). Until the application is approved, releases are not signed and
Windows SmartScreen may show a warning. When it is approved, this page will carry the line
"Free code signing provided by SignPath.io, certificate by SignPath Foundation", and every signed
release will say so in its notes.

## What gets signed

Only what this repository builds: the Shelfport installer (`Shelfport_x.y.z_x64-setup.exe`) and the program
inside it. Every installer is built by GitHub Actions from the tagged source in this repository
([.github/workflows/build.yml](.github/workflows/build.yml)), and the automated tests run before the build.
Shelfport never signs the ports, emulators or other programs it downloads for you: those come signed (or not)
from their own authors.

## Team and roles

Shelfport is maintained by one person, so the roles below are held by the same account.

| Role | Who |
| --- | --- |
| Committers and reviewers | [Owners of recomphub-app](https://github.com/orgs/recomphub-app/people?query=role%3Aowner) |
| Approvers (each signing request) | [Owners of recomphub-app](https://github.com/orgs/recomphub-app/people?query=role%3Aowner) |

Changes from anyone outside the team arrive as pull requests and are reviewed before they are merged. Most of
the code is written with AI assistance (see the README); the maintainer reviews, tests and approves each
release. Every release needs manual approval before it is signed.

All team members use multi-factor authentication on GitHub and SignPath.

## Privacy

Shelfport has no account, no telemetry and no server of its own. It only talks to the services below, and
only for the feature that needs them:

| Service | When | What is sent |
| --- | --- | --- |
| GitHub (api.github.com, github.com, raw.githubusercontent.com) | Checking for Shelfport and port updates, the Community list, installing ports and emulators | Public requests; your GitHub token only if you add one |
| SteamGridDB, IGDB (with Twitch sign-in) | Fetching covers and descriptions, only with your own key | Game names and your key |
| RetroAchievements | Showing your achievements, only if you add your account | Your username, API key and the game's hash |
| Thunderstore | The Mod Hub | Public requests |
| Microsoft (download.microsoft.com) | Installing Visual C++ or DirectX when you click the button | Public download |
| Official emulator pages (GitHub, dolphin-emu.org) and Intel's PresentMon on GitHub | When you install an emulator or turn on the FPS counter | Public download |
| Cover addresses you type yourself | When covers are fetched | The game's code or name |

Keys and tokens stay on your PC and only go to their own service. Shelfport does not send play time, your
library or anything else about you to anyone.

> This program will not transfer any information to other networked systems unless specifically requested by
> the user or the person installing or operating it.

The installer can be removed in Windows Settings > Apps, like any program.

---

## Política de assinatura de código

O instalador do Shelfport está sendo preparado para a assinatura grátis da
[SignPath Foundation](https://signpath.org). Enquanto o pedido não é aprovado, as versões não têm assinatura e
o SmartScreen do Windows pode avisar. Quando for aprovado, esta página vai trazer a frase "Free code signing
provided by SignPath.io, certificate by SignPath Foundation", e cada versão assinada vai dizer isso nas notas.

Só é assinado o que este repositório gera: o instalador e o programa dentro dele, sempre pelo GitHub Actions a
partir do código da tag, depois dos testes automáticos. Ports, emuladores e outros programas que o Shelfport
baixa vêm (assinados ou não) dos próprios autores.

O projeto tem uma pessoa só, então ela faz os três papéis: quem escreve, quem revisa e quem aprova cada pedido
de assinatura. A maior parte do código é escrita com ajuda de IA; cada versão é revisada, testada e aprovada à
mão antes de ser assinada. A conta do GitHub e a da SignPath usam autenticação em dois fatores.

Privacidade: o Shelfport não tem conta, telemetria nem servidor próprio. Ele só fala com os serviços da tabela
acima, e só para o recurso que precisa deles. Chaves e tokens ficam no seu PC e só vão para o próprio serviço.
Tempo de jogo, biblioteca e qualquer outro dado seu não são enviados a ninguém.
