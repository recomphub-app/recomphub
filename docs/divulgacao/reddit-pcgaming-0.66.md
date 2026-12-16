# Reddit r/pcgaming: versão 0.66.0

**Regra de autopromoção: NÃO CONFIRMADA.** Não consegui abrir as regras do Reddit nesta sessão (o acesso foi
bloqueado). Antes de postar, o Gustavo lê a aba Regras do r/pcgaming. O que se costuma ver em subs grandes de
notícia de PC: autopromoção limitada ou proibida, conta nova ou com pouco histórico pode ser barrada pelo
filtro, e exige-se divulgar o vínculo. Se a regra proibir autopromoção de projeto próprio, **não postar**: mandar
uma mensagem para a moderação (modmail) perguntando se um launcher gratuito e de código aberto cabe, ou ir
direto para r/recomps (ver `reddit-emulation-0.66.md`). Em qualquer caso: um post só, dizer que é o autor.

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
- Backs up your saves when you close a game, counts play time, works fully with an Xbox/PlayStation controller, has a TV mode.

New in 0.66.0 (today): the library opens like a console home screen (game art in focus, last played in a row), and the Community tab is refreshed every 2 hours from GitHub and hides bait repos (fake "GTA 6 PC port" projects and the like).

Transparency: most of the code is written with AI assistance (Claude, with Codex as a reviewer). Every build runs 144 automated tests. Shelfport contains none of the ports' code and changes none of it. The installer isn't signed yet, so SmartScreen will warn you.

Repo: https://github.com/recomphub-app/recomphub
Site (video): https://recomphub-app.github.io/recomphub/

Happy to hear what's missing or broken.
```

Anexo: o vídeo `site/video/foco.webm` (converter para MP4) ou `site/img/biblioteca.jpg`.
