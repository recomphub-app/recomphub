# Radar de recomps e ports nativos

Relatórios do agente pesquisador-recomp. O mais novo fica no alto.

## 14/12/2026 — primeiro radar (janela: 30/10/2026 a 14/12/2026)

Fontes usadas: cache da aba Comunidade do PC do Gustavo (`%APPDATA%\io.github.recomphub\community.json`, 1442 itens), `gh api` / `gh search repos` (consultas feitas em 14/12/2026) e o `src-tauri/catalog.json` (revisão 7, 5 jogos). O feed do GitHub Actions ainda não existia, então ficou de fora. WebSearch não foi usado: o GitHub deu o que precisava. Nada foi baixado nem executado; só li páginas, README, releases e a lista de assets.

Aviso sobre o cache: as estrelas dele vêm de buscas e estão defasadas em alguns casos (ex.: `Odrannnn/MetroidPrimePort` aparece com 678 estrelas e hoje dá 404; `ProjectLeonida/mandy` e `ubiquitarianism/leonida` foram bloqueados por DMCA da Take-Two em 03/12/2026, https://github.com/github/dmca/blob/master/2026/12/2026-12-03-take-two-4.md). Vale o app limpar do cache o que voltar 404/451 na checagem de release.

### 1. Destaques da janela (projetos reais, com release Windows própria)

Todos conferidos via `gh api repos/<repo>/releases`. "Dono desde" é a data de criação da conta, para o Gustavo pesar o risco.

| Projeto | Jogo / origem | Estrelas | Última release | Asset Windows | Dono desde | Licença |
|---|---|---|---|---|---|---|
| valentderah/totk-pc-recomp | Zelda: Tears of the Kingdom (Switch) | 9135 | v0.5.3 em 14/12/2026 | `TotK-Setup-0.5.3-windows.zip` (163 MB) | 2018 | MIT |
| Revivedx/SavageWindRecomp | Zelda (série Wind Waker, Switch) | 5957 | v0.7.1-beta.1 em 09/12/2026 + nightly | `SavageWind-0.7.1-beta.1-windows.zip` (123 MB, com .sig) | 2021 | não informada |
| FelipePrado0/SpartanPort | God of War III Remastered (PS4) | 5166 | windows-v3.2.1 em 16/11/2026 | `spartanport-windows.zip` + .sha256 | 2024 | GPL-2.0 (já no catálogo) |
| peiikai/LASRecomp | Link's Awakening (Switch) | 2722 | builds de teste em 14/12/2026 | `LAS.Recomp-...-windows.zip` | **08/10/2026** | não informada |
| adriadam10/mkw-recomp | Mario Kart World (Switch 2) | 2217 | v0.1.25 em 10/12/2026 | `mkw-recomp-0.1.25-windows-x64.zip` (e `-noavx2`) | 2019 | MIT |
| ZeldaWWHDRecomp/ZeldaWWHDRecomp | Wind Waker HD (Wii U) | 2008 | v0.6.2 em 10/12/2026 | `WindWakerHD-v0.6.2-windows-x86_64.zip` + SHA256SUMS + vt-report.json | org criada 01/10/2026 | MPL-2.0 |
| HayatoG/iss_pc | inFAMOUS Second Son (PS4) | 1347 | v2026.12.05 em 05/12/2026 | `infamous-windows-x86_64.zip` + SHA256SUMS | 2016 | sem licença |
| rexglue/rexglue-sdk | SDK de recomp do Xbox 360 | 1415 | v0.15.0 em 13/12/2026 | `rexglue-sdk-0.15.0-win-amd64.zip` | org 2025 | NOASSERTION |
| sonicnext-dev/MarathonRecomp | Sonic the Hedgehog 2006 (Xbox 360) | 1055 | v1.0.0 em 14/11/2026, v1.0.1 em 03/12/2026 | `MarathonRecomp-Windows-x64.zip` | org 2025 | GPL-3.0 |
| morerokk/MHGURecomp | Monster Hunter Generations Ultimate (Switch) | 929 | 0.22.4 em 14/12/2026 | `Windows-MHGURecomp.0.22.4.zip` | 2013 | MIT |
| chrissotraidis/bluewake | Wind Waker (GameCube) | 731 | v0.14.0 em 13/12/2026 | `BlueWake-v0.14.0-windows-x64.zip` + SHA256SUMS | 2019 | GPL-3.0 |
| saulob/dragons-crown-pro-pc | Dragon's Crown Pro (PS4) | 688 | v2.0.0 em 12/12/2026 | `DragonsCrownProPC-v2.0.0-windows-x64.zip` + .sha256 | 2013 | GPL-2.0 |
| FoxWorkshop/ShadowRecomp | Shadow the Hedgehog (Xbox) | 487 | v1.0.1 em 23/11/2026 | `ShadowRecomp-Windows-x64-v1.0.1.zip` | org 2025 | GPL-3.0 |
| jkdansereau/goldeneye-pc-port | GoldenEye 007 (N64, base na decomp n64decomp/007) | 359 | v0.7.0 em 28/11/2026 | `goldeneye-pc-port-0.7.0-win64.zip` + .sha256 | 2022 | MIT |
| krystalgamer/Yu-Gi-Oh-Forbidden-Memories-Recompiled | Yu-Gi-Oh! Forbidden Memories (PS1) | 364 | v0.3.1-preview.4 em 13/12/2026 | `yfm-redecomp-...-windows.zip` | 2013 | não informada |

Outros com release Windows e atividade na janela, que não confirmei a fundo: SulphurS16/Regaliant (Demon's Souls, v0.2.1 em 14/12/2026, conta de 2020 com só 4 repositórios), ravencaio/tlou-remastered-pc, AbdelmoumenDeghbouche/wipeout_pc, portingpete/The-Darkness-Recomp, keepvaibin/nebula (Super Mario Galaxy; o asset Windows é um `Setup.exe` instalador), SlickAmogus/sh1pc (Silent Hill 1; a release é UWP .appx, não zip).

Pontos de atenção:
- Contas e organizações criadas dentro da janela com muitas estrelas: peiikai (08/10/2026, 2722), ZeldaWWHDRecomp (01/10/2026, 2008, mas está na lista awesome), gothamor/gta-vcs-recomp (07/10/2026, 864, GTA Vice City Stories com 176 issues abertas e já exposto a DMCA), SpeedBreakerProject (05/10/2026). Não digo que sejam iscas (têm commits e releases com binário), mas ficam abaixo de projetos com dono antigo para entrar no catálogo.
- Projetos de jogos recentes de Switch 2 e PS5 (Mario Kart World, Donkey Kong Bananza, Pokopia, Mario Odyssey): risco jurídico maior. Não os sugiro agora.
- Releases que são só o recompilador ou SDK (rexglue-sdk, rt64, XenonRecomp) não são jogo; servem para a seção de ferramentas, não para o catálogo de jogos.

### 2. Candidatos fortes ao catálogo verificado

Critério: release Windows própria do projeto (zip), sem jogo embutido, dono com histórico, atividade nos últimos 15 dias, e arquivo que o jogador fornece da cópia dele. O catálogo atual tem SpartanPort, BanjoRecomp, Zelda64Recomp, DK64 Recompiled e HarvestMoon64Recomp. Todos abaixo ainda precisam de revisão manual de README, hash e licença antes de entrar (regras em `docs/CATALOG.md`).

1. **sonicnext-dev/MarathonRecomp** — Sonic 06, Xbox 360. Mesma família do UnleashedRecomp, asset `MarathonRecomp-Windows-x64.zip`, GPL-3.0, duas versões estáveis (v1.0.0, v1.0.1). O jogador fornece os arquivos extraídos do disco/dump do Xbox 360 dele (README: "must provide the files from your own legally acquired copy"). Conferir: tamanho do zip (37 MB) e como o launcher pede a pasta.
2. **FoxWorkshop/ShadowRecomp** — Shadow the Hedgehog, Xbox original. Asset `ShadowRecomp-Windows-x64-v1.0.1.zip` (29 MB), GPL-3.0. Mesmo modelo "forneça os arquivos da sua cópia". Cuidado: existe um `-PDB.zip` na mesma release; o filtro de asset precisa do sufixo `-v1.0.1.zip` e não pegar o PDB.
3. **morerokk/MHGURecomp** — Monster Hunter Generations Ultimate. Dono desde 2013, MIT, zip `Windows-MHGURecomp.<versão>.zip` (47 MB), 0.22.4 em 14/12/2026. README diz que o projeto não explica como fazer o dump nem dá links: bom para a regra do Shelfport. Release sai quase todo dia: usar a `latest`.
4. **saulob/dragons-crown-pro-pc** — Dragon's Crown Pro, PS4. Dono desde 2013, GPL-2.0, `DragonsCrownProPC-vX-windows-x64.zip` + .sha256. O jogador fornece o `.pkg` da cópia dele (CUSA10454, CUSA07001, CUSA10209 ou CUSA10487) e o launcher instala. É parecido com o SpartanPort, então cabe o mesmo tipo de `files`.
5. **adriadam10/mkw-recomp** — Mario Kart World, Switch 2. MIT, dono desde 2019, `mkw-recomp-X-windows-x64.zip` com variante `-noavx2` (o catálogo já tem campo `cpu_features`). Jogador fornece `exefs/` e `romfs/` do dump dele (ou `.nup`/`.nx`). Ressalva: jogo novo, de empresa que age com DMCA; decidir com cuidado.
6. **chrissotraidis/bluewake** — Wind Waker (GameCube). GPL-3.0, dono desde 2019, `BlueWake-vX-windows-x64.zip` (222 MB) + SHA256SUMS, release a cada ~12 dias. Jogador fornece a imagem do disco dele. Conferir: o README fala que no Windows a release já vem pronta, e que em outras plataformas se compila localmente.
7. **jkdansereau/goldeneye-pc-port** — GoldenEye 007, N64, baseado na decomp pública n64decomp/007. MIT, `goldeneye-pc-port-X-win64.zip` + .sha256. Jogador fornece o `.z64` (versão US; PAL e JP experimentais). Conferir: dono tem só 1 repositório; olhar histórico de commits antes.
8. **ZeldaWWHDRecomp/ZeldaWWHDRecomp** — Wind Waker HD, Wii U. Está na lista awesome, MPL-2.0, releases com SHA256SUMS e `vt-report.json`, `WindWakerHD-vX-windows-x86_64.zip`. Jogador fornece o dump do disco/console Wii U dele. Ressalva: organização criada em 01/10/2026; existe também `devel-build` que não deve ser tratado como estável.

Reserva: HayatoG/iss_pc (inFAMOUS Second Son) tem release Windows com SHA256SUMS e dono desde 2016, mas o repositório não tem licença declarada; deixar de fora até ter.

### 3. Iscas encontradas

Padrões, com contagem a partir do cache (14/12/2026):

**A. Forks em massa de KytyPS5 "para rodar GTA 6"** — 44 repositórios com "KytyPS5" na descrição, 30 donos diferentes.
- 27 com a descrição `Fork of KytyPS5 focused on running GTA 6 on PC. Persistent shader cache...`. Nomes `GTA6-GTAVI-PC-PORT-<duas palavras>-<4 hex>` (ex.: `Shatterfaannihilate/GTA6-GTAVI-PC-PORT-delta-nest-5223`, estrelas 12 em todos) e nomes só de três palavras soltas (`BoulevardDriver/coral-meadow`, `RockGullPinpoint/rapid-valley-nest`, estrelas 10 em todos).
- ~17 reescritos ("A KytyPS5 fork dedicated to...", "built to run...", "aimed at..."), nomes `GTAVI-GTA6-PC-Port-<hex>` com estrelas 6 ou 7, vários repositórios por dono (SparkPrincipal, BladesmanView, ProsecutorMenhir, covescorpionlink...). O texto muda em poucas palavras para escapar de comparação exata.
- O KytyPS5 de verdade (`KytyPS5/KytyPS5`, 13132 estrelas) é um emulador de PS5 e não roda GTA 6, que nem saiu no PS5/Xbox. Há ainda clones de palavras-chave com estrelas reais (ex.: `DeepBeauticianCreate/GTA-6-KytyPS5-GTA6-GTAVI`, 124 estrelas, descrição só de palavras repetidas; `miniproject14/gta6-pc-emulator-ps5`, 111).

**B. Família "GTA 6 Vice City PC Port explores/investigates Windows porting..."** — ~13 repositórios de donos diferentes, descrição quase igual com verbos trocados, nomes `GTA6-Vice-City-Windows-Project`, `GTA-VI-PC-Port-Research`, estrelas iguais em lote (116, 116, 116, 116, 81, 81, 67 x5, 37, 36, 32). Texto vago ("research", "concepts"), sem release.

**C. Falsos "updated"/cheat** — `Uploadtreclip/gta6-gta-6-pc-updated` e `neutronattorneygraph/gta6-pc-gta-6-updated` (60 estrelas cada); `ProtectorProvide71/gta-6-pc-port` ("Cheat, Trainer, Cheat Menu", 44); `AntiDajjal/m0-mod-menu` (24); `Astralkopier/Forza-Motorsport-Latest-Version-2026` ("Repack Game Ultimate...", 0); `FiendShopkeeper/steam-dlc-unlocker` (0).

**D. "Continuações" do Leonida** (GTA VI Xbox para PC): `ProjectLeonida/mandy` (5143 estrelas, DMCA em 03/12/2026, conta criada 23/11/2026), `ubiquitarianism/leonida` (2553, DMCA), `ProjectLeonidaL/leonida` (661, hoje 404, conta de 24/11/2026), `aashiqkhan9568-ctrl/project-leonida-gta-vi-port`, `bitovvnew/leonida-xbox` ("public drop", 1 estrela), `IAmNotSiob/leonida-ce`. Contas novas com estrelas na casa dos milhares e repositório removido em dias.

**E. Outros sinais fora de GTA**: `26ashik/nsp-box-switch-recompiler-pc` ("[2026] Telemetry-free", pede NSP), `LeoFeitosa/anyps-conversor` ("Convert PS5 homebrew games into .exe with one click"), `ThePlayer14/rexglue-f45`. Não confirmei o que entregam; tratar como suspeitos.

### 4. O filtro novo pega tudo?

Regras: (a) 4+ donos com os 8 primeiros termos da descrição iguais, fora da lista awesome; (b) nome com updated/download/crack/torrent/keygen/full-version/setup/repack.

Rodei as duas regras sobre o cache.
- **Pega:** o grupo de 27 (regra a); a família B com "explores Windows porting" (7 donos, regra a); os 2 `*-updated` (regra b).
- **Não pega:**
  - os ~17 forks de KytyPS5 reescritos (cada abertura de 8 palavras tem 1 ou 2 donos);
  - os ~6 da família B com "investigates"/"is an unofficial" (3 donos no máximo por abertura);
  - `Astralkopier/Forza-Motorsport-Latest-Version-2026` (a palavra "repack" está na descrição, não no nome);
  - cheat/trainer/mod menu (`ProtectorProvide71/gta-6-pc-port`, `AntiDajjal/m0-mod-menu`);
  - clones por palavras-chave (`DeepBeauticianCreate/GTA-6-KytyPS5-GTA6-GTAVI`);
  - `steam-dlc-unlocker`;
  - os repositórios do Leonida (já têm DMCA em parte).
- **Falso positivo confirmado:** `saulob/crackdown-xbox360-recompiled` é um port legítimo de Crackdown e contém "crack" no nome. Os demais legítimos que olhei não casam com a regra (b). Nenhum legítimo caiu na regra (a); o maior grupo real tem 3 donos (`fefw-recomp`, ports de Fire Emblem: Fortune's Weave, que repetem a descrição), a um dono da regra (a): um quarto espelho legítimo derrubaria os três.

Padrões que pegariam o resto sem derrubar projeto de verdade:
1. Comparar descrições por palavras-chave, não por prefixo: remover stopwords e comparar conjuntos de termos (Jaccard >= 0,7) entre 4+ donos. Pegaria os reescritos.
2. Regra de tema: descrição ou nome com `gta ?6|gta ?vi|gtavi|leonida` (ou "vice city 2026") e conta/repositório criado há menos de 90 dias, sem release com binário. Entre os GTA 6, só há `gta-vcs-recomp` (Vice City Stories, jogo antigo) como projeto aparentemente real, e ele diz "Vice City Stories", não "GTA VI".
3. Sufixo de hash no nome: `-[0-9a-f]{4,8}$` com ao menos um dígito, junto com outro sinal (descrição repetida ou estrelas iguais). Sozinho dá falso positivo (`GenryTheFox0/Project-2099` tem sufixo parecido e é legítimo).
4. Palavras de golpe na descrição, não só no nome: `cheat|trainer|mod menu|unlocker|repack|latest version|activation`. Cuidado: "unlocked high-framerate" (CV64Recomp) e "free, open-source" (DeepSea, OpenRaven) são legítimos; usar `\bunlocker\b`, `\bcheat\b`, `\btrainer\b`, `mod menu`, `repack`.
5. Estrelas idênticas em 4+ repositórios criados no mesmo dia (12 x 10, 10 x 11, 6 x ~20, 116 x 5 no cache).
6. "crack" com fronteira de palavra: `(^|[-_.])crack(ed|s)?($|[-_.])`, assim `crackdown` passa.

### 5. Termos de busca sugeridos

Hoje: tópicos `pc-port`, `native-port`, `game-port`, `n64recomp`, `xenonrecomp`, `rexglue`, `ps3recomp`, `ps2recomp`, `pc-ports`, `unofficial-port`; palavras recomp, recompilation, "pc port", "native port", "static recompilation".

Contagens de repositórios com push desde 30/10/2026 (GitHub API em 14/12/2026):

| Tópico | Repos | Observação |
|---|---|---|
| `static-recompilation` | 1221 | muito ruído (não só jogos); usar com filtro de estrelas ou da palavra "game"/"port" |
| `decompilation` | 843 | decomps de jogos, muitos sem build para PC; útil para ver base de ports |
| `recomp` | 263 | cobre o resto |
| `xbox360-recomp` | 6 | pequeno, mas certeiro |
| `native-pc-port` | 5 | |
| `switch-recomp` | 3 | |
| `ps1-recomp` | 2 | |
| `ps4-port` | 2 | |
| `recompiled` | 14 | |

Palavras de descrição que valem entrar (contagem com `stars:>=20` e push desde 30/10/2026): `"native PC port"` 156, `"recompiled"` 209, `"bring your own"` + port 181. As três acham projetos que não usam o tópico. Também notei nomes de frameworks que cada projeto cita e podem virar termo: `shadPS4`, `XenosRecomp`, `psxport`, `Pinyon` (arcanite24/pinyon-shift, recompilador de Switch com release de 20/11/2026), `rt64`, `RecompOne` (BlackLabelHQ/RecompOne, recompilador de PSX).
Sugestão: tópicos `xbox360-recomp`, `switch-recomp`, `ps1-recomp`, `native-pc-port`, `recompiled`, `recomp` e `decompilation` (este último só com stars >= 25 e release); palavras `"native PC port"`, `"recompiled"`, `"bring your own"`. Filtrar tudo por: tem release com asset `windows`/`win64`, dono com mais de 30 dias, e não bater no filtro de iscas.

### 6. O que mudar no Shelfport (resumo)

- Catálogo: avaliar os candidatos 1 a 4 primeiro (MarathonRecomp, ShadowRecomp, MHGURecomp, DragonsCrownPro), que têm dono antigo, licença livre e release estável.
- `community.rs`: trocar o prefixo de 8 termos por similaridade de conjuntos, corrigir "crack" com fronteira de palavra, e acrescentar a regra do tema GTA 6/GTA VI/Leonida com idade pequena.
- Cache: descartar entradas que voltem 404 ou 451 (DMCA) na checagem; hoje `mandy` e `leonida` aparecem com milhares de estrelas.
- `tools/community-feed.mjs`: acrescentar os tópicos e palavras da seção 5.
- Não confirmei: a legalidade dos jogos de Switch 2 e PS5 (risco de DMCA); a autenticidade dos binários (não baixei nada); e nada do WebSearch foi usado.
