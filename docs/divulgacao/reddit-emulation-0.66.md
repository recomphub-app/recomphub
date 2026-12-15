# Reddit r/emulation e r/recomps: versão 0.66.0

## A regra (parcialmente confirmada)

Segundo a pesquisa do Codex (fonte: anúncio de regras do r/emulation, reddit.com/r/emulation/comments/1x6rvvz/):
em 2026 o r/emulation passou a encaminhar anúncios de **ports baseados em recompilação** para o **r/recomps**;
só entram lá avanços relevantes em recompilação estática. Um launcher não é emulador nem avanço técnico, então
**provavelmente não cabe no r/emulation**. Não consegui abrir a página do Reddit para conferir o texto exato:
o Gustavo confere as regras dos dois subs e, na dúvida, manda modmail antes de postar.

Para o r/recomps, um resumo de terceiros (subriff.com, não oficial) cita autopromoção em dia fixo (domingo) e
exceção para desenvolvedores que mostram o próprio repositório. **Conferir no sub.** Data sugerida: domingo
20/12/2026, se for isso mesmo. A comunidade de recomp é a mais crítica a projetos feitos com IA: declarar o uso de
IA no primeiro parágrafo, sem rodeio, e não discutir.

Ordem: 1) r/recomps (mais alinhado); 2) r/emulation só se a moderação disser que pode. Nunca os dois com o mesmo texto no mesmo dia.

## Título (r/recomps)

```
Shelfport 0.66: a free, open-source Windows launcher that installs recomps/native ports from their official releases and checks your own copy of the game (AI-assisted, disclosed inside)
```

## Corpo

```
Developer here. Heads up first: most of Shelfport's code is written with AI help (Claude, reviewed by Codex). I know this community has good reasons to be wary, so: Shelfport contains none of the ports' code and changes none of it. It only installs the official build from each project's GitHub release and credits the authors on the game page.

What it is: a free MIT launcher for Windows. It checks the release's SHA-256 when the project publishes one, checks your own copy of the game by hash (it tells you which region/version the port expects), reads recomplauncher.json when a port ships one, backs up saves on exit, and works with a controller. Steam/Epic/GOG games and emulators sit in the same library. It never downloads or links to games, ROMs or BIOS files.

0.66.0, out today:
- The library opens like a console home screen.
- The Community tab (ports found on GitHub, marked "in progress" when there's no release yet) is now refreshed every 2 hours and hides bait repos (fake "GTA 6 PC port" projects, repack/keygen descriptions, forks with copied text). Anything from the awesome list is never hidden.

Verified ports so far: Banjo: Recompiled, Zelda 64: Recompiled, Donkey Kong 64: Recompiled, Harvest Moon 64: Recompiled, SpartanPort. Ports in the Community tab are not checked by us, and the app says so before installing.

Repo: https://github.com/recomphub-app/recomphub
Feedback and bug reports are welcome in GitHub Issues.
```

Anexo: `site/video/abrir-jogo.webm` (MP4) ou `site/img/biblioteca.jpg`.
