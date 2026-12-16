# Reddit r/pcgaming: versão 0.67.0

**Regra de autopromoção: NÃO CONFIRMADA.** As regras do Reddit não puderam ser abertas daqui. Antes de postar, o
Gustavo lê a aba Regras do r/pcgaming. Em subs grandes de notícia de PC costuma haver autopromoção limitada ou
proibida, filtro para conta nova e exigência de dizer o vínculo. Se a regra proibir autopromoção de projeto próprio,
**não postar**: mandar modmail perguntando se um launcher gratuito e de código aberto cabe, ou ir direto para
r/recomps (ver `reddit-emulation-0.67.md`). Em qualquer caso: um post só, dizer que é o autor.

## Título

```
I made a free, open-source launcher that puts Steam/Epic/GOG games, native PC ports and emulators on one console-style shelf (Windows)
```

## Corpo

```
Hi, I'm the developer. Shelfport is a free (MIT) launcher for Windows that I've been building in Brazil.

What it does:
- Shows your Steam, Epic and GOG games (read from disk, no login), your emulators and native PC ports/recompilations in one library.
- Installs each native port from the official release of its project, checks the SHA-256 when the project publishes one, and checks that your own copy of the game is the version the port expects. It never downloads or links to games, ROMs or BIOS files.
- Backs up your saves when you close a game, counts play time, shows achievement pop-ups over the game (its own, plus RetroAchievements, read-only), and works fully with an Xbox/PlayStation controller.

New in 0.67.0: the library opens like a console home screen (game art in focus, last played in a row), the TV mode fills the screen with the chosen game's art and glides smoothly between games, and Steam, Epic, GOG and other PC games now share one tab with the store as a filter.

Transparency: most of the code is written with AI assistance (Claude, with Codex as a reviewer). Every build runs 150+ automated tests. Shelfport contains none of the ports' code and changes none of it. The installer isn't signed yet, so SmartScreen will warn you.

Repo: https://github.com/recomphub-app/recomphub
Site (videos): https://recomphub-app.github.io/recomphub/

Happy to hear what's missing or broken.
```

Anexo: `docs/divulgacao/foco.mp4` ou `site/img/biblioteca.jpg`.
