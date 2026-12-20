# Shelfport

[Português](README.pt-BR.md) · [Website](https://recomphub-app.github.io/recomphub/) · [Download](https://github.com/recomphub-app/recomphub/releases/latest)

A free Windows launcher for native PC ports of console games (recompilations and decompilations). It
installs each port from its official GitHub release, checks the files from your own copy of the game,
and keeps your saves backed up. Your Steam, Epic, GOG and emulator games go in the same library.

> The interface is in English and Brazilian Portuguese (Settings > General > Language). Shelfport was called
> Black Flag until version 0.63; installing it replaces the old program and keeps your library, saves and profiles.

![The library: game boxes standing on a shelf](site/img/biblioteca.jpg)

## What it does

- Each port is installed from the official release of its project, with the
  SHA-256 checked when the project publishes one. Every game page credits the people who made the port.
- Your copy of the game is checked: ROMs are matched by hash and PS4 dumps by `param.sfo`. When something is wrong,
  it tells you which region or version the port expects.
- Ports that ship a `recomplauncher.json` (a public format) get their inputs, launch options and
  save folders handled without any extra setup.
- The Community tab lists hundreds of ports found on GitHub. Projects with no release yet are marked
  "in progress", you can ask to be told when the first build comes out, and very new projects get a
  scam warning.
- Steam, Epic and GOG games are read from disk, with no login. There are 16 emulators
  for 24 consoles, downloaded from their official pages. BIOS and firmware are checked, never downloaded.
- Saves are backed up automatically when you close a game and before a port is updated. You can restore any backup, and
  a folder you already sync (OneDrive, Dropbox…) carries your saves to another PC.
- Play time is counted even when you start the game outside the launcher.
  Achievements are read from the saves of a few ports (Banjo-Kazooie, Majora's Mask, Harvest Moon 64),
  from RetroAchievements (read-only) and from Steam, and they pop up over the game.
- The whole app works with an Xbox or PlayStation controller, and TV mode turns the
  shelf into a full-screen row of boxes.
- When a game crashes, the exit code, Windows error log and crash dump become a plain explanation,
  with one-click fixes for missing Visual C++ or DirectX.

![The back of a game box, flipped on the shelf](site/img/verso.jpg)

## What it never does

- Download, host or link to games, ROMs, BIOS files or repacks. You use your own copy.
- Run third-party installers, or log in to any account on your behalf.
- Change a port's code. Shelfport only installs the official build.

## Install

Download `Shelfport_x.y.z_x64-setup.exe` from [Releases](https://github.com/recomphub-app/recomphub/releases/latest).
Windows 10 or 11, 64-bit.

The installer isn't digitally signed yet, so Windows SmartScreen may show a warning. Click
**More info**, then **Run anyway**. Once installed, the app can update itself from the same releases
page, and it checks the installer's SHA-256 before running it.

## Verified ports

| Game | Port | You provide |
| --- | --- | --- |
| God of War III Remastered | [SpartanPort](https://github.com/FelipePrado0/SpartanPort) | A dump of your PS4 copy (CUSA01623 or CUSA01715) |
| Banjo-Kazooie | [Banjo: Recompiled](https://github.com/BanjoRecomp/BanjoRecomp) | Your ROM, USA 1.0 |
| The Legend of Zelda: Majora's Mask | [Zelda 64: Recompiled](https://github.com/Zelda64Recomp/Zelda64Recomp) | Your ROM, USA 1.0 |
| Donkey Kong 64 | [Donkey Kong 64: Recompiled](https://github.com/Rainchus/Donkey-Kong-64-Recompiled) | Your ROM, USA |
| Harvest Moon 64 | [Harvest Moon 64: Recompiled](https://github.com/HarvestMoon64Recomp/HarvestMoon64Recomp) | Your ROM, USA |

Ports in the Community tab aren't checked by us. The app says so before you install one.

## How it's made

Shelfport is built by Gustavo, from Brazil. **Most of the code is written with AI** (Claude, with
Codex as a second reviewer). Every build runs 144 automated tests on GitHub Actions before the
installer is made. We're saying this up front because the recomp community has
good reasons to be wary of AI-made projects. Shelfport contains none of the ports' code and changes
none of it.

Tauri 2, Rust and plain HTML/CSS/JS. To build it you need Node 22 and stable Rust:

```
npm install
npx tauri icon app-icon.png
npx tauri dev
```

Design decisions are in [docs/ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md) and progress
is in [docs/STATUS.md](docs/STATUS.md).

## Where your data lives

- Library, play time and profiles: `%APPDATA%\io.github.recomphub\`
- Ports installed by Shelfport: `%LOCALAPPDATA%\io.github.recomphub\games\`

## Code signing policy

See [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md): what gets signed, who approves it, and which services
Shelfport talks to.

## License

MIT (see `LICENSE`). Each port belongs to its authors and has its own license. Shelfport is not
affiliated with Nintendo, Sony, Ubisoft or any port project.
