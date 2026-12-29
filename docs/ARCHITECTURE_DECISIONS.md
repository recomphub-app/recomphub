# Decisões de arquitetura

Decisões já tomadas, no estilo do `ARCHITECTURE_DECISIONS.md` do goldenballoon: cada uma diz
o que foi escolhido e por quê. Mudar uma delas pede um motivo novo, escrito aqui antes do código.

## Princípios que viram código

1. **Nenhum arquivo de jogo passa pelo Black Flag.** O launcher baixa só o *port* (código do
   projeto, do GitHub oficial). ROMs e dumps vêm da cópia do usuário e só são lidos para
   conferência; a ROM conferida é copiada para onde o port espera (`files::n64`), nunca enviada.
2. **Catálogo fechado e validado.** Ports são dados (`src-tauri/catalog.json`), não código.
   Cada entrada passa por `catalog::validate` antes de ser usada: links `https`, caminhos
   relativos que não saem da pasta do port, `repo` no formato `dono/nome`, modelos de caminho
   só com `%APPDATA%`, `%LOCALAPPDATA%`, `%USERPROFILE%` e `{install}`. Não há "fontes de
   terceiros" configuráveis. Um catálogo baixado só substitui o embutido com `revision` maior.
3. **Links abertos só do catálogo.** `open_link` recusa qualquer endereço que não esteja numa
   entrada do catálogo; o aviso de versão do Black Flag só abre a página de releases do projeto.

## Plataforma

4. **Tauri 2 (Rust + página web), só Windows por enquanto.** Instalador NSIS por usuário,
   sem administrador. O build acontece no GitHub Actions: o PC de desenvolvimento não precisa
   de Rust nem de Node. Antes do instalador, `cargo test --lib` precisa passar.
5. **Interface sem framework.** `ui/` é HTML, CSS e um `app.js` sem dependências, carregado
   com `withGlobalTauri`. A página nunca recebe caminhos para abrir por conta própria: tudo
   que mexe em arquivos ou abre programas é um comando Rust.
6. **Diálogos de arquivo bloqueiam** (`blocking_pick_*`) e por isso só rodam dentro de comandos
   `async`, nunca na thread principal.

## Dados do jogador

7. **Biblioteca em um JSON** (`%APPDATA%\io.github.recomphub\library.json`), gravada por
   arquivo temporário + `rename`. Campos novos sempre com `#[serde(default)]`, para que uma
   biblioteca antiga continue abrindo. Remover um jogo guarda o tempo de jogo em `removed`.
8. **Tempo de jogo por pasta, não por processo filho.** Um monitor (como o do Hydra) olha a cada
   3 s os programas que rodam de dentro da pasta de cada jogo; conta mesmo quando o jogo é
   aberto por fora. Salva a cada 30 s; intervalos maiores que 30 s (PC dormindo) não contam.
   Por isso pastas amplas demais (raiz do disco, Área de Trabalho, Downloads) são recusadas para
   "Outros jogos de PC".
9. **O Black Flag só apaga o que instalou.** "Desinstalar" exige que o port tenha sido instalado
   pelo Black Flag *e* que a pasta esteja dentro de `%LOCALAPPDATA%\io.github.recomphub\games`.
   Antes de apagar, os arquivos do jogador (`keep_on_update` e saves dentro do port) vão para
   `saves-pendentes\<id>` e voltam na próxima instalação.
10. **Atualizar nunca sobrescreve o que é do jogador.** A extração pula os caminhos de
    `keep_on_update` que já existem. Downloads com `.sha256` publicado são conferidos.

## Verificação de arquivos

11. **Dados de verificação vêm do código-fonte do port**, não de listas de terceiros: o XXH3, o
    `game_id` e o `program_id` dos ports N64: Recompiled saem do `src/main/main.cpp` de cada
    projeto. Assim o Black Flag aceita exatamente o que o port aceita.
12. **Explicar, não só recusar.** Uma ROM errada é identificada pelo cabeçalho (jogo, região,
    revisão) e a mensagem diz o que é e o que falta.

## Aba Comunidade

14. **Duas camadas: verificado e comunidade.** O catálogo (`catalog.json`) continua sendo a
    única fonte com conferência de arquivos. A aba Comunidade mostra ports puxados ao vivo da
    lista `Sebastrion/awesome-unofficial-pc-ports` (MIT) e dos tópicos `pc-port` e `n64recomp`
    do GitHub, sempre com o aviso "não verificado". Um port que já está no catálogo aparece
    marcado e leva à versão verificada.
15. **Cache de 12 horas.** Sem login, o GitHub permite 10 buscas por minuto e 60 chamadas por
    hora; a lista fica em `community.json` e só as páginas de release são consultadas na hora,
    uma por port aberto.
16. **Instalação experimental só da página de releases do projeto.** O endereço do .zip é
    buscado de novo no GitHub (nunca vem da página) e precisa começar com
    `https://github.com/<repo>/releases/download/`. Só repositórios que estão na lista da
    Comunidade (ou já instalados por ela) são aceitos. Só `.zip` de Windows; se o projeto não
    tem um, a página manda para o README. O Black Flag nunca procura nem baixa arquivos de jogos.
17. **Programa escolhido pelo jogador.** Depois de instalar, os `.exe` da pasta são listados; com
    um só, ele vira o botão Jogar; com vários, o jogador escolhe ("Escolher programa").

## Arquivos do jogador

18. **Arrastar e soltar e procurar nos Downloads usam a mesma conferência.** O arquivo solto na
    janela ou achado na pasta Downloads passa pelo mesmo caminho do botão "Escolher a ROM"
    (XXH3-64 tirado do código-fonte do port). Não usamos MD5: seria um segundo valor, sem
    garantia de bater com o que o port aceita.
19. **Procurar nos Downloads só quando o jogador clica.** Só arquivos .z64/.n64/.v64 de até
    64 MB, na pasta e nas pastas logo abaixo dela, no máximo 100 arquivos; só o que bater
    exatamente é mostrado, e o jogador confirma antes de ser entregue ao port. Nada sai do PC.
20. **Sem extrator ou patcher em segundo plano.** Os ports do catálogo leem os arquivos do
    jogador quando abrem; não há passo de extração. Se um port precisar disso, o passo entra no
    `catalog.json` como dado conferido e roda com progresso visível, nunca escondido. Programas
    de ports da Comunidade nunca são rodados pelo Black Flag além do botão Jogar.

## Histórico e estado

23. **Uma linha por sessão em `history.json`, separado da biblioteca.** Cada sessão guarda início,
    fim e o tempo que contou (sem o tempo com o PC dormindo). Sessões com menos de 10 segundos
    não entram; o arquivo guarda no máximo 20 mil sessões. Ao fechar o Black Flag com um jogo
    aberto, a sessão é registrada até ali.
24. **Estado do jogo como no Playnite.** Não jogado, Na fila, Jogando, Pausado, Zerado, Completo
    e Abandonado. Enquanto o jogador não escolhe, o estado vem do tempo de jogo; a primeira sessão
    marca "Jogando". Dias e semanas das estatísticas começam à meia-noite do fuso do PC; a
    semana começa na segunda.

## Saves automáticos

25. **Backup ao fechar o jogo, como o `wrap` do Ludusavi, mas só quando algo mudou.** Cada
    backup é um .zip em `Backups de saves/automaticos/<id>/` com `recomphub-backup.json`
    (jogo, pastas de origem, número de arquivos e uma impressão SHA-256 dos arquivos). Se a
    impressão for igual à do último backup, nenhum backup novo é feito. Ficam os N mais recentes
    (10 por padrão); um backup travado (`<arquivo>.lock`) nunca é apagado nem conta no limite.
26. **Restaurar nunca deixa uma pasta pela metade.** Antes, os saves atuais viram um backup
    "antes de restaurar" (sem apagar nenhum antigo até o fim). O .zip inteiro é lido e conferido
    contra a lista dele; a pasta nova é escrita ao lado da atual e as duas são trocadas por
    renomeação. Com o jogo aberto, restaurar é recusado.
27. **Vigia de saves por consulta, não por eventos do Windows.** As pastas de saves são pequenas
    e o Black Flag já olha os processos a cada 3 segundos; a cada 15 segundos ele olha o arquivo
    mais novo da pasta do jogo aberto e avisa a página ("save-changed"). As conquistas vão usar
    esse mesmo aviso.
28. **Ludusavi para os Outros jogos de PC, só se o jogador tiver.** O Black Flag procura o
    `ludusavi.exe` (escolhido pelo jogador, winget, scoop ou PATH), nunca baixa nem instala. Usa
    a linha de comando JSON dele (`find --api` e `backup --force --api`), e o backup fica na
    pasta configurada no próprio Ludusavi. Só um arquivo chamado `ludusavi.exe` é executado.

## Perfis

29. **O perfil ativo mora na biblioteca.** O que é de cada jogador (tempo, última sessão,
    favoritos, ocultos, estado, vezes jogado, anotações) fica no `library.json` para o perfil em
    uso; trocar de perfil guarda isso em `profiles/<id>.json` e carrega o do outro. Assim o resto
    do Black Flag não precisa saber de perfis. O que está instalado e onde é o mesmo para todos.
    As sessões do histórico levam o perfil; as antigas são do perfil "Principal".
30. **Trocar de perfil só com tudo fechado.** Com um jogo aberto ou uma instalação em andamento,
    a troca é recusada, para o tempo de jogo nunca ir para o perfil errado.
31. **Saves separados por perfil, ligados jogo a jogo.** Ao trocar de perfil: backup dos saves
    ("antes de trocar para o perfil X"), o conteúdo da pasta de saves vai para
    `profiles/saves/<perfil>/<jogo>/` e o do outro perfil volta. A pasta em si fica no lugar,
    para o port continuar achando. Ao ligar, os saves atuais ficam com o perfil em uso.

## Conquistas

32. **Conquistas próprias, nunca do RetroAchievements.** Os ports não avisam conquistas, e o
    RetroAchievements só aceita desbloqueios dos emuladores aprovados por ele; ler a memória do
    jogo para isso iria contra as regras deles. As conquistas do Black Flag têm o formato das do
    RetroAchievements (título, descrição, pontos, tipo, ícone, oculta) e ficam em
    `achievements.json`, conferido como o catálogo (ids, pontos de 1 a 100, contadores conhecidos).
33. **Gatilhos só com o que o Black Flag já lê.** Gerais (todo jogo): sessões, tempo total, maior
    sessão e dias jogados, do perfil em uso. Por jogo: o progresso lido do save, só leitura, com o
    formato tirado da decompilação pública do jogo (Banjo-Kazooie: `n64decomp/banjo-kazooie`, CC0;
    vale o melhor dos três saves). Um jogo novo ganha leitor só com o formato conferido e testado.
34. **Conferidas ao fechar o jogo e quando o save muda.** O vigia de saves (decisão 27) e o fim da
    sessão disparam a conferência; abrir a página do jogo também, sem aviso por cima. Os
    desbloqueios ficam em `achievements/<perfil>.json`.
35. **Aviso por cima do jogo, como o Steam Achievement Notifier.** Uma janela pequena, sem bordas,
    transparente, sempre no topo, que não rouba o foco e deixa os cliques passarem; some sozinha.
    O som é gerado na hora (Web Audio), sem arquivo de terceiros. Só aparece sobre jogos em janela
    ou tela cheia sem bordas; em tela cheia exclusiva a conquista fica registrada sem aviso. O
    Steam Achievement Notifier não tem licença: dele vieram só ideias, nenhum código.

## RetroAchievements

36. **Só leitura, por perfil, com a conta do próprio jogador.** Cada perfil pode ter usuário e
    Web API Key do RetroAchievements (a chave nunca volta para a página). A página de um port de
    N64 mostra o que o jogador ganhou no jogo ORIGINAL em emuladores; nada é enviado nem
    desbloqueado lá (decisão 32).
37. **O jogo é achado pela ROM, não por um id escrito à mão.** O RetroAchievements identifica
    jogos de N64 pelo MD5 da ROM em .z64, que é como os ports guardam a ROM do jogador. A lista de
    jogos do console (com os hashes) fica em cache por uma semana, o progresso de cada jogo por 6
    horas (ou "Atualizar agora") e os ícones das conquistas para sempre. Uma ROM que o
    RetroAchievements não conhece mostra só um aviso.

## Jogos que pedem administrador

38. **Pedir a permissão do Windows em vez de falhar.** Um programa cujo manifesto exige
    administrador não abre por CreateProcess (erro 740) e o Windows não mostra o UAC sozinho.
    Nesse caso o Black Flag abre o jogo com ShellExecuteEx "runas", que mostra o pedido de
    permissão, e marca o jogo para abrir assim das próximas vezes (o jogador pode desligar). O
    Black Flag em si continua sem administrador. Como um jogo com administrador pode esconder o
    caminho do programa, o vigia de sessões também o reconhece pelo nome do programa; e "Fechar
    jogo" avisa que o Windows não deixa fechá-lo de fora.
    Um programa aberto por "runas" não herda as variáveis de ambiente do Black Flag. Quando o
    jogo tem variáveis (Opções de inicialização), o pedido de permissão é para uma cópia do
    Black Flag com `--abrir-jogo-como-admin` e o pedido (programa, pasta, argumentos e
    variáveis) em base64 na linha de comando, não num arquivo, para nada mudar entre o UAC e a
    abertura. Essa cópia abre o jogo já como administrador e termina antes de abrir janela. Sem
    variáveis, o jogo é aberto direto, como antes (v0.20.1).

## Central de Mods

39. **Só a Thunderstore, só a comunidade do jogo.** O catálogo diz, por port, a comunidade da
    Thunderstore e o `game_id` dos mods (`"mods": { "thunderstore": ..., "game_id": ... }`). A
    lista vem da API pública (a mesma do r2modman), em cache por 6 horas; pacotes marcados como
    adultos não aparecem e os descontinuados só aparecem se já estiverem instalados. Os downloads
    só são aceitos de `thunderstore.io` e seus subdomínios, em https. Autor e página sempre à vista.
40. **Instalar do jeito que o port lê.** O N64ModernRuntime carrega os `.nrm` (e `.rtz`) de
    `<dados>/mods` e liga os mods listados em `<dados>/mods.json`. O Black Flag copia só esses
    arquivos (achatados, nomes conferidos, extração em streaming para pacotes de vários GB), lê o
    `mod.json` de cada `.nrm` para saber o id e recusa mod de outro jogo. Um arquivo de outro
    pacote nunca é sobrescrito; dependências vêm antes, e as que ninguém mais usa saem junto ao
    desinstalar. Mods que o jogador pôs à mão não são tocados.
41. **Mods por perfil e coleções.** Cada perfil guarda os pacotes que ligou
    (`mods/perfis/<perfil>/<jogo>.json`); antes de o jogo abrir, o `mods.json` fica igual à escolha
    do perfil em uso. Coleções são conjuntos com nome. Tudo isso só com o jogo fechado, porque o
    jogo reescreve o `mods.json`. Antes de instalar ou ligar um mod, backup dos saves.
42. **Limite de tamanho nos pacotes.** Um arquivo de mod pode ter até 512 MB e um pacote até
    2 GB. Os bytes copiados são contados (o tamanho escrito no .zip pode mentir), e um pacote
    acima do limite é recusado e o que já foi copiado é apagado, para nada pela metade parecer
    um mod inteiro. Ideia da revisão pelo Codex.

## GitHub e Steam (v0.19, ideias do GithubLauncher)

43. **Token do GitHub opcional, só para a API.** Sem login o GitHub responde 60 consultas por
    hora por PC; com um token pessoal sem permissões, 5.000. O token é testado antes de ser
    guardado, fica no `settings.json` deste PC, nunca volta para a página e só é enviado para
    `https://api.github.com/`, nunca para os endereços de download nem para outros sites.
44. **Pular uma versão, não todas.** "Pular esta versão" guarda a tag da versão nova; o aviso
    volta quando sair outra. Instalar limpa a escolha. "Avisar sobre versões novas: desligado"
    (decisão antiga) continua para quem não quer aviso nenhum.
45. **Adicionar à Steam como jogo não Steam.** O Black Flag edita o `shortcuts.vdf` da conta que
    usou a Steam por último. O atalho abre `recomphub.exe --play <id>`, então o tempo continua
    sendo contado, e a Steam dá Big Picture e a configuração de controle. Regras: só com a Steam
    fechada (ela regrava o arquivo ao sair); um arquivo que o Black Flag não entende por inteiro
    não é tocado; os outros atalhos são regravados byte a byte; clicar de novo atualiza o mesmo
    atalho (mesmo programa e mesmo `--play <id>`) e mantém o id dele; uma cópia do arquivo
    original fica em `shortcuts.vdf.recomphub-backup`. O id é o que a própria Steam calcularia,
    e capa e banner viram a arte do atalho na pasta `grid`.

## Seu PC (v0.21, dos issues dos ports)

46. **Avisar antes, com o que o próprio PC diz.** As causas mais comuns de "o port não abre"
    nos issues dos projetos são do PC: processador sem as instruções que o código do jogo usa
    (gow3_pc com Sandy/Ivy Bridge e Xeons antigos, erro 0xc000001d), driver de vídeo antigo ou
    ausente, Windows desatualizado e Visual C++ faltando. O Black Flag lê isso sem administrador
    (CPUID, com o XGETBV para as instruções AVX; Win32_VideoController pelo PowerShell, uma vez
    por execução; registro do Windows; DLLs do System32) e mostra na página do jogo. Instruções
    exigidas vêm do catálogo (`cpu_features`) e só entram com confirmação do projeto. O aviso
    não impede o jogador de tentar.
47. **Placa de vídeo e API gráfica por jogo.** A placa usa a mesma opção das Configurações do
    Windows (`HKCUSoftwareMicrosoftDirectXUserGpuPreferences`, por caminho do programa). Nos
    ports N64, só o `api_option` do `graphics.json` do port muda (Auto, D3D12, Vulkan), com o jogo
    fechado, porque trocar para Vulkan resolveu notebooks que renderizavam na placa integrada.
48. **Antivírus explicado, não contornado.** Os erros 225/226 do Windows e o programa do port
    sumido de uma pasta que ainda existe viram uma explicação com o caminho até o Histórico de
    proteção. O Black Flag nunca cria exclusões nem desliga o antivírus, e diz para só restaurar
    arquivos de ports vindos da página oficial.

## Contador de FPS (v0.22)

49. **PresentMon, não engenharia reversa.** O FPS vem do PresentMon da Intel (MIT), que lê os
    quadros pelo ETW do Windows, sem injetar nada no jogo, em DirectX e Vulkan. O HWMonitor foi
    descartado: não mede FPS e é um programa fechado. O PresentMon não vem no instalador: é
    baixado só quando o jogador pede, da release oficial da Intel no GitHub, e só é usado com
    assinatura digital válida da Intel. A leitura exige o grupo "Performance Log Users" (SID
    S-1-5-32-559): por escolha do jogador, uma cópia elevada do Black Flag coloca a conta nele uma
    única vez (NetLocalGroupAddMembers, pelo SID, para funcionar em qualquer idioma do Windows),
    e vale a partir do próximo login. O número aparece numa janela transparente, sem foco e que
    ignora cliques, no canto de cima; em tela cheia exclusiva o Windows a esconde. A medição
    começa quando o vigia vê o jogo aberto e termina com ele.

## Ports que mudam de nome e cache de shaders (v0.23)

50. **Mudança de nome sem perder ninguém.** O gow3_pc virou SpartanPort (repositório, arquivo do
    release, programa e lugar das configurações). O catálogo usa os nomes novos e guarda o
    programa antigo (`legacy_exe`), para uma instalação antiga continuar jogável até a atualização.
    Os marcadores são `run.py` e `scripts/prepare.py`, presentes em todas as versões de Windows,
    da gow3_pc 2.0 à SpartanPort 2.6.0, então até versões antigas do Black Flag reconhecem as duas
    (`legacy_markers` existe para quando não houver arquivos em comum). O caminho antigo das configurações fica em `settings_file`, que as
    versões antigas do Black Flag entendem, e o novo em `portable_settings_file`; assim quem ainda
    não atualizou o Black Flag continua vendo o jogo e já recebe o download certo. Os dados vêm do
    código do projeto (`legacy.py`, `USER_FILES` do launcher), não de suposição.
51. **Shaders: o port compila, o Black Flag cuida do cache.** Um launcher não consegue compilar
    os shaders pelo port (só o jogo sabe quais vai usar), e os ports já compilam em segundo plano.
    O Black Flag mostra o tamanho do cache, avisa na primeira vez que travadinhas são normais,
    lembra o driver de vídeo com que o cache foi feito e avisa quando ele mudou (cache de outro
    driver pode fechar o jogo ao abrir). "Limpar" move a pasta para `.recomphub-anterior` e
    "Desfazer" a devolve; nada é apagado sem uma cópia. Compartilhar cache entre jogadores fica de
    fora: depende da placa e do driver, e contém shaders do próprio jogo.

## Comunidade maior (v0.24)

52. **Mais formatos, nenhum instalador.** Ports da Comunidade podem vir em .zip, .7z ou como um
    .exe portátil. No .7z, cada nome é conferido antes de gravar (nada fora da pasta, nenhum nome
    de dispositivo do Windows, links ignorados) e o pacote é recusado inteiro se um falhar.
    Instaladores (Setup .exe, .msi) nunca são rodados pelo Black Flag: a página explica e leva à
    página de versões do projeto; depois o jogador adiciona o jogo como jogo de PC. A página
    também separa "o projeto ainda não publicou versão" de "só há arquivos para outros sistemas".
53. **O nome do jogo, não o do repositório.** Resultados por tópico do GitHub não dizem o jogo, e
    um cartão "iss_pc" não é reconhecido como inFAMOUS Second Son. O nome sai da descrição
    ("port of X", "X native PC port"), com regras testadas nas descrições reais da lista; quando
    a descrição não diz, fica o nome do repositório. Entraram os tópicos `native-port`,
    `xenonrecomp` e `ps3recomp`, e ports para outras máquinas (3DS, Vita, Switch) ficam de fora.

54. **Fotos na Comunidade sem servidor nosso.** Cada port ganha uma miniatura: a capa da
    SteamGridDB ou da IGDB (com a chave do jogador, pelo nome tirado da descrição) ou a primeira
    imagem do README do projeto. Do README só valem servidores do GitHub e o Imgur, sem selos nem
    botões de doação, até 8 MB, com limite de pixels e de memória antes de abrir a imagem. As
    miniaturas (360×360, JPEG) ficam em `comunidade-imagens/` e chegam aos poucos, em segundo
    plano; um port sem imagem é tentado de novo depois de uma semana.
55. **Diagnóstico de erro só com o que o PC já guarda.** Quando uma sessão termina, o Black Flag
    junta quatro fontes: o código de saída do programa que ele abriu (uma DLL faltando nunca
    chega ao registro do Windows), o evento 1000 "Application Error" do Windows (código e
    módulo, vale também para jogos abertos como administrador ou por fora), os crash dumps de
    `%LOCALAPPDATA%\CrashDumps` e o fim dos logs do port (campo `logs` do catálogo). Só aparece
    aviso com sinal concreto: código de falha (NTSTATUS ou exceção C++), evento, dump ou sessão
    de menos de 15 segundos; "Fechar jogo" nunca conta como erro, e o código de um launcher que
    sai normalmente é ignorado. A explicação vem de regras fixas (instrução ilegal → processador,
    DLL → Visual C++, módulo do driver → driver e Vulkan, sobreposições conhecidas), nunca de
    IA. O relatório esconde o nome da pasta do usuário e só sai do PC quando o jogador cola. O
    driver só é lembrado depois de uma sessão que terminou bem, para "o driver mudou desde a
    última vez que funcionou" continuar valendo depois de um fechamento com erro.
56. **Página do jogo em abas.** No alto ficam só Jogar e o que exige ação agora (versão nova,
    erro ao fechar, PC que não roda o port, arquivos faltando). O resto vai para abas: Visão geral,
    Mods, Saves, Conquistas e Ajustes; as Configurações seguem o mesmo modelo. O topo tem dois
    menus (Mais e Adicionar) em vez de oito botões. Na primeira abertura, um tutorial de seis
    passos explica o programa e ajuda a colar a chave da SteamGridDB; ele volta em Mais > Tutorial.
    Telas virtuais (Parsec, Spacedesk, monitores IDD) não contam como placa de vídeo.
57. **Antes de jogar: conferir sem mudar nada, corrigir só com um clique.** Ao abrir a página de
    um jogo instalado (port, comunidade ou jogo de PC), o Black Flag lê as tabelas de importação
    do programa (normais e de carga atrasada) e das DLLs da própria pasta, um nível por vez, e
    procura cada DLL na pasta do jogo, no System32 (SysWOW64 para programas de 32 bits), no
    Windows e no PATH. Também acusa arquivos só na nuvem do OneDrive (lidos pelos atributos,
    sem baixar), caminhos com 260 letras ou mais e pasta sem permissão de escrita (só para
    jogos que guardam saves na própria pasta). Um programa que está só na nuvem não é lido,
    para não ser baixado sem o jogador pedir.
58. **Pacotes da Microsoft só da Microsoft.** "Instalar Visual C++" (x64 ou x86) e "Instalar
    DirectX" baixam de endereços fixos no código (`aka.ms` e `download.microsoft.com`), seguem
    redirecionamentos só para `*.microsoft.com`, conferem o SHA-256 quando o endereço final o
    traz (Visual C++) e a assinatura Authenticode com `O=Microsoft Corporation` antes de abrir.
    O instalador roda em modo silencioso com um único pedido de administrador e o Black Flag
    espera o código de saída (3010 = reiniciar). Visual C++ antigo (2005 a 2013) só ganha o link
    da página da Microsoft. "Jogar" com o jogo já aberto traz a janela dele para a frente, e
    um arquivo que não pôde ser gravado diz qual programa o está usando (Restart Manager).
59. **O programa inteiro com controle.** A página lê o controle pela Gamepad API e move o foco
    para o item mais próximo na direção apertada (navegação espacial), em qualquer tela; LB/RB
    trocam as abas, Menu/Options abre o Modo TV, e uma barra embaixo mostra os botões do
    controle em uso (✕ ○ no PlayStation, A B no Xbox; na Nintendo o A, à direita, confirma). A
    barra some quando o mouse mexe. Com o Black Flag atrás de um jogo, a página não recebe o
    controle, então um processo nativo lê o XInput (`XInputGetStateEx`, que inclui o botão
    Xbox): segurar o botão Xbox/PS ou View + Menu por 0,7 s traz a janela de volta. Segurar,
    não apertar, porque o toque curto é da Xbox Game Bar. Controles PlayStation só são vistos
    assim através da Steam ou do DS4Windows.
60. **Modo TV com ideias de console, desenho do Black Flag.** Do PS4 vem a fileira única de jogos
    em que o escolhido cresce e fica na borda esquerda, com a arte dele (banner da SteamGridDB,
    senão a capa) no fundo, escurecida por uma camada lisa. Do Xbox 360 vêm as seções trocadas
    com LB/RB (Jogos, Descobrir, Conquistas, Sistema), a barra que diz o que cada botão faz agora
    e o Guia no Menu/Options. Nada dos dois projetos é copiado: o PS4-UI é MIT, mas a fonte, os
    sons e as imagens dele são da Sony; o xbox_dashboard não tem licença. Os sons são gerados
    pelo próprio programa (Web Audio) e, com a vibração, são desligados em Sistema; a escolha
    fica no navegador do app (`localStorage`), por ser só uma preferência deste PC.

61. **De launcher de ports a launcher geral.** Pedido do Likon em 24/10/2026: reconhecer jogos
    de vários lugares e configurá-los pelo programa (fases em `STATUS.md`). O princípio 1 continua
    valendo: nenhum jogo, BIOS ou firmware passa pelo programa. Lojas são lidas só nos arquivos e
    no registro delas, sem login nem senha; emuladores só vêm da página oficial de cada um.
62. **Jogos das lojas.** Steam (`libraryfolders.vdf` e `appmanifest_*.acf`, só `StateFlags` com o
    bit 4, sem redistribuíveis nem ferramentas), Epic (`ProgramData\Epic\...\Manifests\*.item`,
    sem instalação incompleta nem DLC) e GOG (registro `GOG.com\Games`). Cada jogo vira um "Jogo
    de PC" com id `loja-idDaLoja`. Steam e Epic abrem pelo endereço da própria loja (assim o
    DRM, a nuvem e as atualizações continuam com ela); a GOG abre o programa direto. O tempo
    conta pelos processos dentro da pasta do jogo, inclusive quando o jogo é aberto pela loja.
    A busca só atualiza pasta, programa e endereço: nome, capa, etiquetas e favorito são do
    jogador. Um jogo de loja removido pelo jogador vai para `excluded` e não volta sozinho; um
    jogo desinstalado na loja sai da biblioteca guardando o tempo de jogo. A capa da Steam vem
    do cache local dela (`appcache\librarycache`).

63. **O nome passa a ser Black Flag** (escolha do Likon em 24/10/2026, avisado de que é também
    o subtítulo de Assassin's Creed IV e o nome de uma banda). Muda o que o jogador vê: nome do
    programa, janela, instalador, ícone (bandeira vermelha no quadrado preto), site e textos.
    Ficam iguais, de propósito, os nomes internos: o identificador `io.github.recomphub` (é
    a pasta dos dados: biblioteca, saves, perfis), o programa `recomphub.exe` (atalhos e jogos
    na Steam apontam para ele) e os nomes de arquivos temporários e de backup. Como o
    instalador usa o nome do produto, o Black Flag instala numa pasta nova e o RecompHUB
    antigo deve ser desinstalado à mão (os dados ficam). A organização e o repositório no
    GitHub só mudam de nome depois de uma versão publicada que aceite os dois endereços, para
    quem usa uma versão antiga continuar recebendo o aviso de atualização.

64. **Cada perfil do seu jeito.** Decidido com o Codex (cada um propôs sem ver o outro, depois
    um avaliou o outro; ficou só o consenso). O perfil ganha foto e capa (imagem do PC ou a capa
    de um jogo), qualquer cor (`#rrggbb`), a opção de usar essa cor no lugar do vermelho e uma
    aparência (tamanho das capas, letras maiores, lista, aba inicial, abas visíveis, animações,
    sons e abrir no Modo TV). As capas de um jogo podem ser só do perfil, com várias versões e
    legenda, e um fundo próprio no Modo TV; os outros perfis continuam vendo a capa da
    biblioteca. As imagens ficam em `profiles/arte/<perfil>/`, com nomes dados pelo programa e
    conferidas pelos primeiros bytes, até 10 MB. "Exportar" gera um .zip com o perfil (sem a
    chave do RetroAchievements), o progresso e as imagens; "Importar" sempre cria um perfil
    novo e descarta referências a imagens que não vieram no arquivo.
65. **Onde eu parei.** Ao fim de uma sessão de 2 minutos ou mais, o programa pergunta onde o
    jogador parou (atalhos prontos ou texto, até 140 letras, pelo controle também). O recado é
    do perfil e aparece acima do Jogar e no Modo TV; depois de 3 dias ele ganha destaque.
    Ficaram de fora, por falta de consenso: vitrine de jogos e bio, "troca de sofá" e
    retrospectiva. Descartadas pelos dois: comparar requisitos da Steam com o PC e trocar de
    perfil pelo controle.

66. **Perfis como na Netflix.** "Quem vai jogar?" mostra fotos quadradas grandes com o nome
    embaixo, moldura clara no escolhido, "Adicionar perfil" no fim e "Gerenciar perfis" abaixo
    (setas, controle e mouse); o botão do perfil no topo abre essa tela para trocar a qualquer
    hora, e Esc/B volta sem trocar (menos ao abrir o programa, quando alguém precisa ser
    escolhido). "Gerenciar perfis" usa os mesmos quadrados com um lápis; clicar abre a edição.
    A capa do perfil ganhou a parte que aparece (de cima, do meio, de baixo), pode vir da arte de
    um jogo (o banner baixado, senão a capa) e, se o jogador quiser, fica no alto da biblioteca
    com um "Continuar jogando" do último jogo e o recado dele. O fundo próprio de um jogo
    também aparece no alto da página do jogo, não só no Modo TV.
67. **Tudo centralizado, sem a aba Descobrir, tutorial que espera.** As páginas ficam no meio
    da janela (biblioteca até 1360 px, página do jogo até 1180 px, Configurações e perfis até
    820 px) e a grade de jogos centraliza as colunas que tem, em vez de deixar a direita vazia.
    A aba Descobrir saiu da biblioteca e do Modo TV: com o launcher geral, a lista de ports
    virou uma página aberta por Adicionar > Instalar um port, com "← Biblioteca" no alto; um
    perfil que abria nela passa a abrir em Todos. O tutorial foi refeito para o launcher geral
    (lojas, perfis, controle), as capas viraram um passo especial (mais largo, com um jogo do
    próprio jogador sem e com capa) e Próximo e Pular só funcionam depois de 6 segundos em cada
    passo novo (Esc e B também), para o passo ser lido; um passo já visto abre sem espera.
68. **Capas em segundo plano, fundo do programa e páginas de ajuda.** Com uma chave, a
    biblioteca busca sozinha, um jogo por vez, as capas que faltam (o mesmo `game_meta` da
    página do jogo, que usa o que já está guardado), troca só o cartão que chegou e mostra
    "Buscando capas… faltam N"; cada jogo é pedido uma vez por execução. Atrás de todas as
    páginas fica uma arte desfocada e escura: a do jogo na página dele, e no resto o que o
    perfil escolheu (capa do perfil, último jogo jogado ou nada). O aviso da Comunidade virou
    um quadro amarelo. `open_link` passou a aceitar uma lista fixa de páginas de ajuda (criar
    token do GitHub, console da Twitch, Visual C++, drivers), que antes davam "Link fora do
    catálogo".
69. **Fechar é sair, e a Comunidade busca mais.** O X da janela encerra o Black Flag (com o ícone
    da bandeja e a thread do controle); a opção "Fechar para a bandeja" saiu, porque a janela
    escondida seguia recebendo o controle. O controle também só mexe no Black Flag quando a
    janela dele está na frente. A Comunidade busca 10 tópicos (o `pc-port` em 2 páginas de 100)
    e aceita forks com 20 estrelas ou mais (o SpartanPort é um fork do shadPS4); se o GitHub
    limitar as buscas, as seguintes não são tentadas e mantêm o que já havia. Uma lista salva
    por um conjunto antigo de buscas é refeita na hora.
70. **A pasta do jogo à vista.** Toda página de jogo mostra, logo abaixo do Jogar, o caminho da
    pasta com "Abrir a pasta" e "Copiar caminho" (antes ficava no fim de Ajustes). Logo depois
    de instalar (catálogo, Comunidade ou reinstalação) a linha vira um quadro verde
    "Instalado nesta pasta", até o jogador sair da página.
71. **Desinstalar apaga a pasta inteira do port, depois de um aviso.** O aviso mostra a pasta, o
    número de arquivos e o tamanho, e o botão só funciona depois de 2 segundos; os saves e
    configurações podem ser guardados para a próxima instalação (marcado por padrão). Vale
    também para ports adicionados de uma pasta do jogador, mas nunca para uma pasta rasa
    (menos de dois níveis), o Windows, a pasta do usuário ou as pastas conhecidas dele
    (Área de Trabalho, Documentos, Downloads, AppData...), nem uma pasta acima delas ou da
    pasta de jogos do Black Flag. Jogos das lojas e de PC não se desinstalam por aqui.
72. **Uma aba por loja.** Steam, Epic e GOG têm abas próprias (escondidas quando a loja não
    tem jogo neste PC); "Jogos de PC" fica só com os adicionados à mão.
73. **Emuladores (fase 2), desenhados com o Codex.** Cada um desenhou sozinho e depois
    debatemos (`Desktop\calude\emuladores-consenso.md`). Dois níveis: completo (DuckStation,
    PCSX2, Dolphin, PPSSPP, mGBA, RMG, RPCS3, xemu: instalados, preparados e conferidos) e
    básico (melonDS, Cemu, Xenia Canary, Azahar, Flycast, shadPS4, ares: instalados ou achados,
    abertos e explicados); Ryujinx só se o jogador já tiver. Download só das páginas oficiais
    (GitHub de cada projeto; o Dolphin pelo serviço de atualização dele), na pasta
    `Black Flag\Emuladores\<id>`, com o modo portable de cada um ligado; a atualização mantém os
    dados do jogador que ficam dentro da pasta. A configuração inicial (pasta da BIOS, controle
    no jogador 1 com os nomes que cada emulador usa no código, assistente marcado como concluído
    com a chave que ele mesmo grava) só vale para o que o Black Flag instalou e só com o
    portable ligado; emulador do jogador nunca é escrito. Jogo emulado é um tipo do Entry
    (`emulated`, com console e emulador escolhido); remover nunca apaga o arquivo do jogo. A
    sessão segue o processo do emulador que o Black Flag abriu (e os filhos dele), porque
    vários jogos usam a mesma pasta. Os jogos são achados pela pasta do console, pela extensão
    e, nos casos ambíguos, pelo cabeçalho (GameCube, Wii, Xbox/360, ISO9660 com
    PSP_GAME/PS3_GAME/SYSTEM.CNF, CHD por tipo de mídia, PBP de PS1); o que fica em dúvida vai
    para uma lista em que o jogador escolhe. BIOS e firmware: só presença, tamanho e formato,
    sem hash; nada é baixado.

## Capas

13. **Ordem fixa:** capa escolhida pelo jogador → imagem dos arquivos do próprio jogo → capa
    baixada (fontes curadas do catálogo, depois modelos do jogador com `${serial}`/`${title}`)
    → capa da SteamGridDB ou da IGDB (decisão 21) → ícone do programa (jogos de PC). Imagens só
    são guardadas se os primeiros bytes forem de PNG, JPG ou WEBP, até 10 MB.
21. **SteamGridDB e IGDB com a chave do próprio jogador.** As duas exigem chave (a IGDB, um
    Client ID e um Client Secret de um aplicativo da Twitch), e um segredo embutido no
    instalador deixaria de ser segredo. As chaves ficam no `settings.json` deste PC, nunca
    voltam para a página e só vão para os próprios sites (o segredo da IGDB no corpo do pedido,
    não no endereço). Sem chave, nada muda.
22. **Cada jogo é buscado uma vez.** O resultado fica em `meta/<id>.json` e as imagens em
    `meta/<id>/`. Um jogo encontrado só é buscado de novo quando o jogador pede ("Buscar de
    novo" ou "Buscar com outro nome"); um jogo não encontrado é tentado de novo depois de uma
    semana. O token da Twitch é reaproveitado até vencer. Só imagens dos servidores das duas
    (`*.steamgriddb.com`, `images.igdb.com`) são baixadas. Com as duas chaves, capa e banner
    vêm primeiro da SteamGridDB; descrição, ano e gêneros, da IGDB (em inglês). As fontes
    aparecem na página do jogo.
74. **Capas de PS1/PS2 pelo serial, pastas vigiadas, Ports e Emulados no Modo TV.** O serial do
    disco sai do SYSTEM.CNF (`BOOT2 = cdrom0:\SLUS_209.46;1` vira `SLUS-20946`) e a capa vem das
    coleções do xlenore no GitHub (`ps2-covers`, `psx-covers`, o mesmo endereço do baixador de
    capas do PCSX2), sem chave; só o serial sai do PC. As pastas de jogos ficam vigiadas: a cada
    10 segundos o Black Flag olha as horas de mudança das pastas (até três níveis) e, se algo
    mudou, procura de novo; o jogo novo aparece sozinho e a capa vem depois. No Modo TV, quando
    a biblioteca tem ports e jogos emulados, cada grupo ganha uma seção (LB/RB).

75. **Visual de console, preto e dourado.** Pedido do Likon em 25/10/2026, com o PS4-UI e o
    xbox_dashboard como referência (de novo só ideias, nada copiado; decisão 60). O que muda é a
    organização: as seções principais ficam no alto, no meio e grandes, como os pivôs do painel
    do Xbox (Biblioteca, Emuladores, Instalar ports, Comunidade, Estatísticas), e LB/RB trocam de
    seção onde a página não tem abas. Emuladores e Comunidade saem de menus e abas e viram seção;
    a barra fina de cima guarda o + Adicionar (dourado), o Modo TV, o Mais, o relógio e o perfil à
    direita, como num console. O dourado é o destaque (`--red` continua sendo o nome da cor de
    destaque, para a cor própria do perfil continuar valendo); avisos ficam em laranja para não
    se confundirem com ele. Os jogos viram blocos arredondados que crescem e brilham ao serem
    escolhidos (mouse, teclado ou controle). O tutorial espera 2 s por passo, não 6.

76. **Conquistas do RetroAchievements no PCSX2, lidas do log.** Pedido do Likon em
    25/10/2026. Quem desbloqueia é o PCSX2 (rcheevos, com o login feito nele; a senha e o token
    nunca passam pelo Black Flag). O Black Flag abre o PCSX2 com `-logfile` apontando para um
    arquivo dele (PCSX2 grava linha a linha, com `fflush`) e lê o que entra a cada segundo:
    `Achievements: Achievement <título> (<id>) for game <jogo> unlocked` vira o aviso por cima do
    jogo, com o emblema, na hora; `Hash for '<ELF>' (...): <md5>` acha o jogo na lista de PS2 do
    RetroAchievements. Antes de jogar, o jogo é achado pelo mesmo hash que o PCSX2 calcula
    (`Achievements::GetGameHash`: MD5 do nome do programa do BOOT2 seguido do programa, até 64 MB),
    lido da .iso/.bin; um .chd espera a primeira partida. A lista na página usa o usuário e a
    chave de API do perfil (decisão 32, só leitura). Polling da API foi descartado: atraso de até
    um minuto e consultas à toa. "Ligar as conquistas" só escreve no PCSX2 que o Black Flag
    instalou (decisão 73); no do jogador, o cartão explica onde ligar.

77. **Conquistas de Majora's Mask e Harvest Moon 64 lidas do save.** Pedido do Likon em
    26/10/2026. Mesmo caminho do Banjo (decisão 33): só leitura, layout tirado das
    decompilações públicas e conferido em teste. Majora's Mask: a flash de 128 KB (zeldaret/mm,
    `z64save.h` e `z_sram_NES.c`), 2 arquivos com cópia e save da coruja, valendo o melhor de
    todos; o ciclo de 3 dias apaga rúpias e munição, então só entram coisas que ficam (restos dos
    chefes, máscaras, canções, corações, caderno, Skulltulas). Harvest Moon 64: a SRAM
    (harvestwhisperer/hm64-decomp, `sramBuffer.h`), um diário a cada 0x1000 bytes com a
    assinatura "PACKINSOFT FARM2". Donkey Kong 64 ficou de fora: o save é um fluxo de bits com
    tabelas ainda sem nome na decompilação; ler errado daria conquistas falsas.

78. **Conquistas da Steam lidas dos arquivos do cliente.** Pedido do Likon em 26/10/2026. A
    Steam guarda em `appcache/stats` o esquema de cada jogo (`UserGameStatsSchema_<app>.bin`:
    nome e descrição em cada idioma, ícone) e o progresso da conta
    (`UserGameStats_<conta>_<app>.bin`: um bit por conquista e a data de cada uma), os dois em
    KeyValues binário, o formato do `shortcuts.vdf` que o Black Flag já lia. Nada de chave da Web
    API nem login: o Black Flag só lê esses arquivos (a conta é a última que usou a Steam no PC)
    e baixa o ícone uma vez do servidor de imagens da Steam. Durante uma sessão de um jogo da
    Steam, o arquivo de progresso é olhado a cada 2 segundos e o que aparecer de novo vira o aviso
    por cima do jogo. Limite conhecido: o aviso depende de quando a Steam regrava esse arquivo;
    o registro dela (`logs/stats_log.txt`) mostra a gravação, mas não o nome da conquista.

79. **As chaves num passo à parte, depois do tutorial.** Pedido do Likon em 26/10/2026: quem
    pulava o tutorial nunca via o passo das capas. Agora o tutorial só explica o programa e, ao
    terminar ou ser pulado, abre "Capas e conquistas" enquanto faltar a chave da SteamGridDB ou a
    conta do RetroAchievements (cada uma com Salvar e testar e com o passo a passo para conseguir
    a chave). "Fazer depois" fecha; a biblioteca continua com um aviso até as duas estarem
    postas, e o "Agora não" do aviso o esconde por 3 dias (no `localStorage`, por ser só uma
    preferência deste PC). Ao salvar a chave da SteamGridDB, todos os jogos sem capa são
    buscados de novo na hora.

80. **Movimento e acabamento, com as skills de design.** Pedido do Likon em 26/10/2026, com
    as skills frontend-design, impeccable e taste-skill como régua. O mundo preto e dourado da
    decisão 75 fica; muda o acabamento. Um único momento autoral: o jogo em foco na biblioteca
    (mouse ou controle) enche o fundo com a própria arte, em duas camadas que se cruzam. A troca
    de página usa View Transitions: a capa do jogo aberto viaja da grade até a página dele e
    volta, e o resto troca rápido (160–260 ms, `cubic-bezier(.16,1,.3,1)`, saída mais rápida que
    a entrada). Menus, diálogos e avisos têm entradas curtas, e só na abertura (o tutorial não
    se anima a cada passo). Saem os "tiques" que as três skills apontam: faixas coloridas grossas
    na lateral dos avisos (viram borda fina com um tom da cor), rótulos em maiúsculas
    monoespaçadas acima dos títulos, símbolos Unicode e emoji como ícones (viram SVG desenhados,
    traço 1.75). Seleção de texto, cursor e barra de rolagem seguem a paleta; números em tempos e
    contagens ficam alinhados. Com "reduzir movimento" do Windows ou "sem animações" do perfil,
    some o deslocamento e ficam só as trocas de cor e opacidade.

81. **Logo: a bandeira do programa com a caveira de controle.** Pedido do Likon em 26/10/2026:
    uma caveira dentro da bandeira, com o direcional num olho e os quatro botões no outro. A
    OpenArt (pelo conector MCP dela) gerou ideias; a escolhida foi redesenhada em vetor e, a pedido
    dele, sem a "cara de IA" (dourado em degradê, bandeira de clip-art com mastro, caveira redonda
    de desenho). A forma vem da marca que o programa já tinha: a bandeira dourada com o corte em V
    na ponta. Uma cor só (`#d9b45a`); a caveira é um vazio recortado na bandeira, então funciona em
    fundo escuro e claro; o crânio é facetado; os olhos são os controles, como ficam num controle
    (direcional à esquerda de quem olha, botões à direita), sem letras nem símbolos de console. O
    desenho sai de `docs/logo/logo-gen.js`; o `app-icon.png` (1024 px, transparente) gera os
    ícones no CI.

82. **Estado do controle: avisos por cima do jogo e a tela "Testar controle".** Pedido do Likon
    em 26/10/2026, a ideia que ficou em 1º na rodada de ideias com o Codex. A mesma linha que já
    lia o controle pelo XInput para trazer o programa de volta (`pad.rs`) passa a lembrar o estado
    de cada controle e a pedir a bateria a cada 30 s (`XInputGetBatteryInformation`). Avisa só
    mudanças: controle que caiu, "conectado de novo" (só depois de ter caído; um controle ligado
    pela primeira vez não avisa), e bateria fraca e acabando, uma vez por nível que desce (volta a
    avisar depois de carregar). O aviso vai para a janelinha por cima do jogo (a mesma das
    conquistas, em laranja, com um controle desenhado no lugar do troféu) só enquanto um jogo
    aberto pelo Black Flag está rodando; com o programa na frente, vira um aviso comum. Desliga em
    "Testar controle". Limite assumido: o XInput só vê controles de Xbox e os de PlayStation que
    passam pelo Steam ou pelo DS4Windows; um DualSense ligado direto não informa bateria nem queda,
    e a tela diz isso. A tela "Testar controle" (Mais > Testar controle) lê pela Gamepad API, que
    vê todos: um controle desenhado aqui (sem arte de fabricante) acende o que é apertado, os
    analógicos mostram a distância do centro (parado acima de 10% é folga), os gatilhos enchem e
    fazem vibrar, e a lista mostra cada controle do XInput com fio ou a bateria. Como cada botão
    ali é um teste, a navegação pelo controle fica parada; sai segurando Voltar (B ou ○) por 1,5 s,
    com uma barra que enche, ou com Fechar e Esc.

83. **Atualizar o Black Flag pelo próprio programa.** Pedido do Likon em 26/10/2026: a versão
    nova deve chegar sozinha ao programa instalado. Ele já perguntava ao GitHub na abertura, mas a
    faixa só abria a página da release. Agora pergunta também a cada 6 horas (o Modo TV fica aberto
    dias) e a faixa tem "Atualizar agora": o programa baixa o instalador `_x64-setup.exe` da última
    release do repositório do projeto (só de `github.com` e dos servidores de arquivos do GitHub),
    confere o sha256 que o GitHub dá para cada arquivo, fecha, roda o instalador em modo passivo
    (`/P`, só a barra de progresso; `/R`, abre o programa no fim) e abre de novo. Biblioteca, saves
    e perfis ficam no AppData, então nada se perde. Com um jogo aberto, não atualiza. Não usa o
    plugin de atualização do Tauri: ele pede uma chave de assinatura e um `latest.json` em cada
    release, e o instalador da release já é o que o site oferece. Instalar nunca começa sem o
    clique: o programa não fecha sozinho no meio de uma partida. Vale a partir da 0.50.0; quem tem
    uma versão anterior atualiza uma vez pela página, como antes.

84. **Instalar ports como vitrine, e a ficha do port.** Pedido do Likon em 26/10/2026, depois de
    estudar o recomplauncher.com. A tela deixa de ser uma grade e vira uma vitrine: um destaque que
    passa sozinho a cada 7 s pelos ports verificados (para quando o mouse ou o controle está nele, e
    não passa com "reduzir movimento"), atalhos por console com a contagem da Comunidade, e
    prateleiras: Verificados pelo Black Flag, Mais populares na Comunidade (numerada, pelas
    estrelas), Recomendados pela lista e Atualizados há pouco. O catálogo verificado tem poucos ports,
    então a Comunidade preenche as prateleiras, sempre marcada como não verificada. Buscar volta à
    grade de antes. A página de cada port (do catálogo e da Comunidade) ganha ao lado a ficha do
    GitHub do projeto (facts.rs): versão, quando saiu, tamanho do arquivo para Windows, downloads de
    todas as versões, estrelas, quantas versões, a primeira, problemas abertos e licença, com "Você
    fornece" no topo para quem ainda não instalou, e "O que mudou" com as notas das últimas 8
    versões (Markdown mostrado como texto: o HTML do projeto nunca entra na página). São duas
    consultas ao GitHub por projeto, guardadas por 6 horas; sem resposta, fica a última ficha. Do
    site deles não veio a aparência (azul e vidro) nem as capas oficiais; ficam o preto e dourado.

85. **Catálogo de ports no site, uma página por port.** Pedido do Likon em 26/10/2026, a segunda
    parte do estudo do recomplauncher.com. As páginas são HTML pronto, geradas na publicação por
    `tools/site-ports.mjs` a partir do mesmo `catalog.json` do programa, e não montadas no navegador:
    assim o Google lê cada port e o visitante não esbarra no limite de consultas do GitHub. A
    publicação roda também todo dia, para os números não envelhecerem. Cada página tem o que o
    port pede (Você fornece), como jogar em três passos, o "Bom saber" do catálogo, o que mudou nas
    últimas versões estáveis (as de teste ficam de fora quando há estáveis, no site e no programa) e
    a ficha ao lado, a mesma do programa, com Baixar o Black Flag no topo. Entram só os ports
    verificados; os 400 da Comunidade continuam só dentro do programa, com o aviso deles, porque uma
    página no nosso site pareceria uma recomendação. Sem arte de jogos (regra do site): um quadro
    com o console e o nome do jogo no lugar da capa.

86. **Capas e banners da SteamGridDB nas páginas de ports do site.** Pedido do Likon em 26/10/2026,
    para o site ficar como o recomplauncher.com, que faz o mesmo. Muda a regra de não ter arte de
    jogos no site, só para estas páginas, e por escolha dele, sabendo do risco: muitas imagens da
    SteamGridDB são a arte oficial dos jogos, e um pedido de remoção da Nintendo ou da Sony ao GitHub
    pode tirar o site do ar até ser resolvido. Para reduzir: as imagens vêm da comunidade da
    SteamGridDB (capa quadrada, artes de fãs antes de capas escaneadas), cada página credita quem
    enviou, o rodapé diz que qualquer imagem sai a pedido do dono (abrindo um pedido no GitHub), e
    `SKIP_ART` no script tira as de um port sem mexer no resto. A busca usa uma chave da SteamGridDB
    guardada como segredo do repositório (`SGDB_KEY`), posta pelo próprio Likon; sem ela, ficam os
    quadros com o nome. As imagens são as versões menores da SteamGridDB (as originais chegam a 4 MB),
    baixadas na publicação, e não entram no git.

87. **Cinco ideias do Selene: capturas, retomar, buscar pelo controle, surpreenda-me e filtros.** Pedido
    do Likon em 27/10/2026, o Top 5 que Claude e Codex fecharam lendo o guia do Selene (tema de tela
    cheia do Playnite, MIT). Capturas: a página de cada jogo ganha a aba Capturas com os prints e
    vídeos que já estão no PC (Steam por app id; Xbox Game Bar em Videos\Captures pelo nome da janela
    sem a data; NVIDIA em Videos\NVIDIA\<jogo> e Videos\<jogo>), com miniaturas em cache e um
    visualizador que anda pelo controle. O Black Flag só lê, e só arquivos dessas pastas. Vídeos abrem
    no player do Windows: tocar dentro do programa exigiria abrir o protocolo de arquivos do WebView
    para essas pastas. Isso substitui a ideia antiga de capturar a tela nós mesmos. Retomar e Ainda
    esperando: jogos com 1 hora ou mais parados há 45 dias, e jogos nunca abertos, na Estatística e
    como filtros do Modo TV. Filtros do Modo TV: LT/RT (Z/C no teclado) passam por Todos, Favoritos,
    Recentes (30 dias), Para retomar e Nunca jogados, em Jogos, Ports e Emulados. Surpreenda-me (X,
    ou Sistema): as capas passam desacelerando por uns 3 s e param num jogo pronto do filtro atual,
    com Jogar, Detalhes e Sortear de novo; sem animação com "reduzir movimento". Buscar pelo
    controle: segurar View (ou apertar o analógico esquerdo, ou / no teclado) abre um teclado na
    tela; os jogos aparecem enquanto digita, LB/RB escolhem e Menu leva o jogo para a fileira.

88. **A aba Comunidade acompanha ports novos e versões novas.** Pedido do Likon em 07/11/2026:
    a aba não mostrava os lançamentos. A busca por tópico pegava só os 100 ou 200 projetos com mais
    estrelas de cada tópico, e os tópicos já passam de 800 projetos (game-port sozinho tem 351); 352
    ficavam de fora, quase todos criados nas últimas semanas e com 0 estrelas. Agora cada tópico é
    buscado de dois jeitos: por última atualização (a cada 6 horas, pega ports novos e versões novas)
    e por estrelas (a cada 3 dias). A lista guarda o que as buscas anteriores acharam e só tira um
    port depois de 90 dias sem aparecer em nenhuma; um port que saiu da lista awesome sai na hora.
    Sem token, o GitHub deixa 10 buscas por minuto, então cada atualização faz um dos dois tipos; com
    token, os dois. Na tela: selo Novo (criado há até 14 dias), ordem "Novos no GitHub" e a
    prateleira "Novos na Comunidade" na vitrine.

89. **Cada emulador com a sua cor, o seu desenho e uma aba própria.** Pedido do Likon em 07/11/2026.
    Na tela Emuladores, cada cartão de console usa a cor do projeto do emulador (borda de cima, brilho
    no canto e botões) e um desenho nosso que lembra ele: pato no DuckStation, disco no PCSX2, chip no
    RPCS3, ondas no Dolphin, melancia no melonDS, flor no Azahar e assim por diante. São traços
    feitos aqui, sem logos de projeto nem de console. Quando um emulador está no PC, aparece uma aba
    dele ao lado de Visão geral: a página inteira troca o dourado pela cor dele, com o desenho grande,
    versão, tempo jogado, o que falta (BIOS, firmware), conquistas do PCSX2 e os jogos que abrem nele.
    Um jogo aberto dessa aba volta para ela no ←. As cores ficam em EMU_LOOK (app.js).
90. **Capas como caixas de jogo, numa estante.** Pedido do Likon em 08/11/2026, a partir do Boxshelf
    (GPL-3.0): só as ideias, nenhum código dele (o Black Flag é MIT). Cada console tem a sua caixa,
    com a proporção, a cor do plástico e a faixa de cima das caixas de verdade (CASES em app.js);
    jogos de PC, ports e lojas usam uma caixa de PC sem faixa. A faixa não é desenhada sobre capas
    escaneadas (baixadas, dos arquivos do jogo ou escolhidas), que já trazem a sua. Arte com outra
    proporção aparece inteira sobre uma cópia desfocada, em vez de cortada. Jogo sem imagem ganha
    uma capa gerada em HTML (preto e dourado, um de quatro padrões escolhido pelo nome). As caixas
    ficam de pé numa prateleira contínua; a frente é plana e leve, e só o jogo em foco gira e mostra
    a lombada. Na página do jogo a caixa vira (botão ou Y do controle) e mostra o verso com tempo de
    jogo, vezes jogado, última vez, estado e a descrição. O Modo TV vira uma estante, com reflexo na
    caixa escolhida. Sem animação (perfil ou Windows), nada gira; o verso aparece no lugar da frente.
    Desliga em Perfil > Aparência > "Capas como caixas de jogo". Ideias deixadas para depois, em
    consenso com o Codex: Museu 3D, prévias em vídeo e o disco saindo da caixa.
91. **A caixa de verdade, que vira na estante.** Pedido do Likon em 09/11/2026: as capas mais
    perto do Boxshelf, com os dados do jogo no verso. A caixa passa a ter frente, verso, lombada e
    a outra lateral (um bloco, com a espessura em --d), dobradiça nas caixas de plástico, uma faixa
    de luz que cruza a capa do jogo escolhido e uma luz dourada atrás dele. Parada, ela é uma
    imagem plana com um filete de lombada desenhado ao lado; as outras faces só existem na caixa
    escolhida ou virada, para a estante longa continuar leve (ponto do Codex: não tratar 3D como
    de graça, nem como culpado sem medir). A caixa vira no lugar pelo botão do canto, pela tecla F
    ou pelo Y do controle; o verso é montado na primeira virada e busca ano, gênero e resumo se
    ainda não estiverem guardados. Embaixo da caixa ficam só o nome e uma linha curta; tempo,
    vezes jogado, última vez, estado, lançamento, gênero e versão moram no verso. O resto da
    revisão do programa está em docs/AUDITORIA_0.56.md.
92. **Capas pequenas para as listas.** Primeiro item da auditoria da v0.56. A biblioteca mandava
    cada capa inteira, como texto, toda vez que a lista era pedida. Agora as listas recebem uma
    cópia de 480 px de largura (JPEG), feita uma vez e guardada em covers/thumbs com o nome tirado
    do caminho, do tamanho e da data do arquivo (capa trocada, cópia nova). A cópia é feita em
    segundo plano: na primeira vez a capa vai inteira, como antes, e da seguinte em diante vai a
    pequena, então ninguém espera por isso ao abrir. Arquivos com menos de 64 KB e SVG vão como
    estão. A página do jogo pede a capa inteira (game_cover). get_library saiu da linha principal
    da janela. Escolha consciente: não usar o protocolo asset do Tauri agora, porque mexe em
    permissões e CSP e não dá para testar fora do CI.
93. **Menos trabalho parado.** O laço que lê o controle só roda com um controle ligado (acorda
    no gamepadconnected e numa conferida a cada 3 s). A estante só é refeita quando o que ela
    mostra mudou, então a caixa em foco ou virada não é desfeita por notícias de outro jogo. Os
    cards dizem o que são a um leitor de tela (role button, nome, console e estado) e abrem com
    espaço. No Modo TV as caixas depois da escolhida ficam viradas de lado e mais escuras, e os
    rótulos usam a letra normal em caixa baixa (decisão 80).
94. **Busca geral, retrospectiva e relatório em zip.** Ideias da auditoria da v0.56. Ctrl+K abre
    uma busca por cima de tudo: jogos da biblioteca (sem acento, por palavras), ports do catálogo,
    páginas e ações (Modo TV, trocar de perfil, relatório); sem nada digitado mostra os jogados
    por último. A página Estatísticas ganha a Retrospectiva do ano, somada na própria página a
    partir das sessões (get_sessions): horas, dias com jogo, os cinco mais jogados, mês a mês, o
    mês e o dia da semana mais jogados e a maior sessão; com mais de um ano no histórico dá para
    trocar o ano. "Salvar relatório em .zip" (no diagnóstico do jogo, em Informações do PC e na
    busca) junta os dados do PC, a biblioteca em resumo, o último diagnóstico e o fim dos logs do
    jogo; o nome do usuário do Windows é escondido e nenhuma chave entra. O jogador escolhe onde
    salvar e é lembrado de conferir antes de enviar. get_stats saiu da linha principal.
95. **Prateleiras do jogador e verso com foto.** Últimas ideias da auditoria da v0.56. As
    etiquetas que o jogador já punha nos jogos viram prateleiras: um botão para cada uma ao lado
    das abas da biblioteca (as oito com mais jogos), que mostra só os jogos dela; clicar de novo
    volta a Todos. O verso da caixa aceita uma foto do jogador ("Imagem do verso", na página do
    jogo; guardada em covers/backs): a foto ocupa o verso e os dados ficam numa faixa embaixo.
    Não baixamos versos nem manuais de lugar nenhum: os bancos que têm isso (LaunchBox, Internet
    Archive) não dão licença clara para redistribuir e casar jogo com arquivo erra muito. Ficou
    de fora também ordenar a Comunidade por downloads: pede uma chamada ao GitHub por projeto, e
    "Em alta" e "Mais estrelas" já respondem a pergunta. A linha "Pasta do jogo" continua sob o
    Jogar, como decidido antes (é o que o jogador procura logo depois de instalar).
96. **Saves que seguem o jogador de um PC para outro.** Pedido do Likon em 09/11/2026. O
    jogador escolhe uma pasta que já sincroniza entre os PCs (OneDrive, Google Drive, Dropbox,
    pendrive); não há servidor nem conta nossos. Ao fechar um jogo, o backup mais novo dos saves
    (autosave.rs) é copiado para `Black Flag saves/<jogo>/<este PC>.zip`, gravado primeiro com
    outro nome para o programa de sincronização nunca ver meio arquivo. Ao abrir a página do
    jogo, o Black Flag compara a impressão digital dos saves deste PC com a cópia mais nova dos
    outros (sync.rs, `status`): iguais, nada a fazer; o deste PC é o mais novo, nada a fazer; o
    outro é mais novo e este PC não mudou nada desde o que enviou (ou não tem save), aviso
    "Trazer o save"; mudou dos dois lados, aviso de conflito com as duas datas e três saídas
    (usar o do outro, manter o deste, decidir depois). Trazer o save faz antes um backup "antes
    de trazer o save de outro PC" e troca a pasta inteira pelo mesmo caminho do Restaurar. Nada
    é trocado sem perguntar e nada é apagado. O Jogar avisa uma vez quando há save mais novo
    esperando. Vale para ports e ports da comunidade, que são os jogos de que o Black Flag sabe
    a pasta de saves; emulados e jogos de PC ficam de fora por enquanto. Limite conhecido: as
    datas vêm do relógio de cada PC, então relógios muito errados podem inverter "mais novo".
    A pasta fica em sync.json, ao lado das configurações.
97. **Ports que se descrevem (recomplauncher.json).** Pedido do Likon em 25/11/2026, depois de
    estudar o RecompLauncher (GPL-3.0; só a documentação, nenhum código; estudo em
    docs/RECOMPLAUNCHER.md). O sucesso dele veio de um arquivo que os próprios ports trazem na
    release. O Black Flag passa a ler esse arquivo (manifest.rs, leitor nosso, tolerante: campo
    desconhecido é ignorado, arquivo que não encaixa é ignorado inteiro). Usa `inputs` (a cópia do
    jogador: caixa "Sua cópia do jogo", estado needs_copy até escolher), `start` (programa dentro da
    pasta do jogo, argumentos com a cópia; argumento de cópia opcional não escolhida sai inteiro),
    `saves` (só pastas; nunca a pasta do jogo nem pastas-base; rótulo pela posição, rl-1…) e
    `exit_codes`. Vale para ports da comunidade e jogos de PC cujo programa é o do arquivo; ports
    do catálogo seguem o catálogo. As variáveis RECOMPLAUNCHER, _MODE (bigpicture no Modo TV), _PAD
    e _DATA vão só para ports que trazem o arquivo, e RECOMPLAUNCHER_VERSION não vai. Junto: soma
    SHA-256 que o GitHub guarda por arquivo (digest) conferida no download, e o Restaurar recusa
    trocar uma pasta que tenha arquivo grande demais para o backup. Em acordo com o Codex: a cópia
    não é lida por dentro (serial, CRC) e a tela diz isso; ajustes, preparo e dumps ficam para depois.
98. **A Comunidade acompanha os ports novos e os em andamento.** Pedido do Likon em 27/11/2026,
    com o exemplo do remake de Ocarina of Time (Hookshot, 760 estrelas em uma semana) e dos ports de
    GTA VI. A lista só achava projetos com tópico no GitHub ou na lista curada, e esses não têm
    tópico. Agora, antes dos tópicos, cinco buscas por palavras no nome e na descrição (recomp,
    recompilation, "PC port", "native port", "static recompilation"), com pelo menos 5 estrelas;
    rastreadores, arquivos, launchers, ícones e ferramentas ficam de fora (palavra inteira no nome).
    A cada atualização, alguns ports (12 com token, 4 sem) têm as versões conferidas: os sem versão
    ficam marcados "Em andamento" e são olhados de novo a cada dia. "Avisar quando sair" (ou "das
    versões novas") guarda o port numa lista; o Black Flag confere até 20 deles por atualização,
    de 6 em 6 horas mesmo com a aba fechada, e avisa a primeira versão ou uma nova uma vez só.
    Projeto com menos de 3 semanas e poucas estrelas ganha o aviso "Projeto muito novo": ports de
    jogos recém-lançados são onde aparecem .zip com vírus e launchers falsos (há até repositórios
    só para rastrear esses golpes de GTA VI). O site usa as mesmas buscas por palavras.
99. **Your Gamer Profile: só um atalho.** Pedido do Likon em 01/12/2026. Em Perfil, o jogador guarda
    o nome dele no yourgamerprofile.com e abre a página no navegador (também pelo Ctrl+K). O programa
    não lê o site nem envia horas: os termos (seção 6) proíbem acesso automatizado sem permissão por
    escrito e não achamos API pública. O caminho do plugin do Playnite (rotas internas e cookie da
    conta em texto puro) foi recusado. Se o site autorizar ou abrir uma API, a sincronização das horas
    de ports, emulados e jogos de PC avulsos volta à mesa.
100. **Shelfport, inglês e assinatura.** Pedido do Likon em 01/12/2026, depois do relatório de divulgação
    (docs/IDEIAS_E_DIVULGACAO.md). O nome Black Flag colidia com o Assassin's Creed Black Flag Resynced da Ubisoft
    e a bandeira pirata sugeria pirataria. Portshelf foi a primeira ideia, mas dois projetos de ports no GitHub já
    usavam esse nome; Shelfport não tinha nenhum resultado. O id do app (io.github.recomphub) e o nome do
    programa (recomphub.exe) ficam, então biblioteca, saves, perfis e ports instalados continuam onde estão. O
    instalador remove o Black Flag (e o RecompHUB) em silêncio antes de instalar (src-tauri/windows/hooks.nsh;
    o desinstalador antigo só apaga dados com a caixa marcada, o que não acontece em modo silencioso). Na
    primeira abertura, os atalhos de jogos na área de trabalho e no menu Iniciar e os atalhos da Steam que
    apontavam para o programa antigo passam a abrir o Shelfport (a Steam é tentada de novo enquanto estiver
    aberta). A pasta %USERPROFILE%Black Flag dos emuladores continua sendo usada se existir.
    Interface em inglês: o código continua escrevendo em português e ui/i18n.js troca o texto quando ele chega
    na página, por um dicionário (ui/i18n-en.js, 1.790 entradas tiradas do próprio código, com partes que
    mudam e plurais). Assim não foi preciso mexer nas 7 mil linhas do app.js, e um texto que faltar aparece em
    português em vez de quebrar. O Rust usa o mesmo dicionário para as janelas de escolher arquivo e o menu da
    bandeja (src-tauri/src/i18n.rs). Idioma em Configurações > Geral e no Ctrl+K; o padrão segue o Windows.
    Assinatura: a SignPath Foundation assina grátis projetos de código aberto. A página CODE_SIGNING_POLICY.md
    (papéis e privacidade) já está no repositório; o pedido é do Likon (docs/SIGNPATH_PEDIDO.md) e precisa
    da 0.64 publicada e de 2FA no GitHub.
101. **Logo do Shelfport.** Pedido do Likon em 01/12/2026. A bandeira pirata com a caveira saiu: não
    combinava com o nome novo e sugeria pirataria. O Likon escolheu, entre quatro caminhos (estojo aberto
    com disco, caixa em pé, vitrine e caixa com S), a vitrine: a caixa escolhida maior no meio, de frente,
    com a faixa do console cortada no alto, e as vizinhas viradas para os lados, numa estante, como no Modo
    TV. Depois ele pediu algo do mundo dos jogos: na capa da caixa do meio entrou, recortado, um bichinho de
    pixel nosso, um cartucho com olhos e perninhas. A primeira versão do bichinho lembrava demais o alien do
    Space Invaders (Taito) e foi trocada. Dourado chapado, legível em 16 px. Feito por docs/logo/logo-gen.js; o PNG do ícone (app-icon.png,
    1024 px) e o do site (site/img/icone.png) saem do mesmo SVG, e no topo do programa a marca é uma máscara
    CSS na cor do perfil.
102. **Uma biblioteca com cara própria para cada emulador.** Pedido do Likon em 02/12/2026. Pesquisa do
    Codex (com busca na web) em frontends de código aberto (ES-DE, Pegasus, RetroArch, Batocera, RetroBat,
    Playnite, Lakka, Kodi) e crítica do Gemini; tudo em docs/EMULADORES_VISUAL.md. Em vez de 16 telas feitas à
    mão, cada aba de emulador combina um de cinco formatos (grade em três densidades, fileira que rola de
    lado, vitrine com o jogo em foco ao lado da grade, duas áreas para o DS e trilho com os jogados há pouco
    acima da grade), um fundo desenhado por nós em SVG na cor do emulador e um jeito de destacar a caixa em
    foco (subir, inclinar, borda acesa ou erguer). A vitrine segue o foco da grade e não tem foco próprio,
    para o controle não navegar em dois eixos (crítica do Gemini). Nada de logo, ícone ou interface de
    console: a ideia de copiar a estética do PS3 para o RPCS3 foi recusada pelo risco de marca. Nenhum
    código dos projetos pesquisados foi usado. A pedido dele, o mesmo visual vale na Biblioteca, na aba
    Emulados filtrada por um console (os jogos de um emulador só), e as cores e os fundos ficaram mais fortes.

103. **A Biblioteca abre como a tela inicial de um console.** Pedido do Likon em 14/12/2026 ("o modo
    janela mais parecido com videogame, PS4, Xbox", "requinte"). O agente designer (.claude/agents/designer.md)
    pesquisou telas de console e front-ends abertos e escreveu as medidas em docs/DESIGN_CONSOLE.md. No alto
    da aba Todos, a tela Início ocupa a janela: a arte do jogo em foco, nítida e sob sombras, passa por baixo
    da barra (que fica transparente até a página rolar); à esquerda, o nome grande, o tempo jogado e um botão
    Jogar dourado; embaixo, os 10 jogados por último numa fileira, e o escolhido cresce 1,36x com anel e
    brilho. Jogo sem arte larga entra como pôster (a capa nítida à direita, ela mesma desfocada no fundo).
    Controle e teclado: setas andam na fileira, A/Enter joga; com o mouse, um clique escolhe e o segundo abre a
    página. A estante continua logo abaixo, com o título "Sua estante". A opção do perfil que escondia a capa
    do alto da biblioteca agora esconde a tela Início. Nada de interface, ícone ou som de console: o padrão é
    comum a todos, o desenho é nosso. Fica para depois: logo do jogo (pede campo novo no backend).
104. **Comunidade sempre em dia: as buscas rodam no GitHub, e as iscas ficam escondidas.** Pedido do Likon
    em 14/12/2026 ("a aba comunidade não atualiza quando vem algum recomp novo"). Causa: sem token, cada PC só
    fazia parte das buscas a cada 6 horas, e só com o programa aberto; os novos ficavam no meio de 1.400. Agora
    o workflow community-feed.yml (tools/community-feed.mjs) faz a cada 2 horas, com o token do repositório,
    61 buscas (tópicos novos: xbox360-recomp, switch-recomp, ps1-recomp, native-pc-port, recompiled, recomp,
    static-recompilation; palavras recompiled e "native pc port") e confere até 450 releases, e publica um
    arquivo na branch "feed". O programa lê esse arquivo a cada hora (um pedido, fora do limite de buscas do
    jogador), passa cada projeto pelos mesmos filtros de antes e só busca sozinho se o feed falhar ou tiver mais
    de 12 horas. A aba pede a lista de novo ao abrir se ela tiver mais de 1 hora, avisa "N ports novos chegaram"
    e mostra a fileira "Chegaram esta semana" (cada port guarda quando entrou, `found`). O radar do agente
    pesquisador-recomp achou ondas de iscas ("GTA 6 PC port", dezenas de forks de KytyPS5 com o mesmo texto):
    community::suspects esconde nomes com palavras de download (palavra inteira: Crackdown fica), descrições
    com repack/keygen/dlc unlocker, projetos de GTA 6/Leonida com menos de 90 dias e sem release, e grupos de 4
    contas ou mais com descrições 70% iguais. Ficam em Situação > "Escondidos, parecem isca", com aviso
    vermelho; os da lista awesome, os instalados e os do catálogo nunca são escondidos.

105. **O site é uma página só, que se conta rolando.** Pedido do Likon (14/12/2026), inspirado nas páginas de
    produto da RED MAGIC, sem copiar nada delas. As abas viraram capítulos: Início, Destaques (carrossel), Recursos
    (lista que troca a imagem ao lado), Em números, Jogos (fileira de capas), Segurança, Perguntas, Novidades,
    Baixar e Apoie. Menu fixo com o capítulo atual e o Baixar; animações por IntersectionObserver e por
    `animation-timeline` quando o navegador tem, desligadas em `prefers-reduced-motion`; nenhuma biblioteca.
    Quem cuida dele é o agente `site` (.claude/agents/site.md).

106. **Biblioteca mais enxuta (0.67).** Steam, Epic, GOG e Jogos de PC viram uma aba, Jogos de PC, com a loja
    como filtro; abas vazias somem. A tela inicial fica no alto em qualquer aba da estante; título, abas e busca
    dividem uma linha. No cartão, o tempo jogado só aparece no escolhido. O código do disco sai do nome
    ("SLUS_216.78.DBZ BT3" → "DBZ BT3"). No Modo TV a arte do jogo cobre a tela, com degradês no lugar do véu.

107. **Protetor de tela no Modo TV (ideia R11 da rodada de 16/12/2026, [dupla]).** Desligado por padrão; em Perfil >
    Aparência, 2, 5 ou 10 minutos, e "só os favoritos". Só no Modo TV, sem jogo aberto e com o Shelfport na frente:
    a arte larga dos jogos jogados por último passa uma por vez (14 s, troca de 1,2 s, deslocamento lento de 3%),
    com o nome, o tempo jogado e o recado do "Onde eu parei"; relógio pequeno embaixo à direita, nenhum logo. O
    primeiro botão, tecla ou clique só tira o protetor e o Modo TV volta escolhido no jogo que estava na tela.
    Depois de 30 minutos a imagem cai para 40% (telas OLED). Com menos movimento, só a troca. Inspiração: o
    protetor do ES-DE (MIT) e o do Kodi; nada copiado.

108. **Avisos em três tons e "o projeto saiu do GitHub" (ideias R6 e R7 da rodada de 16/12/2026, [dupla]).** Um
    componente só (`noticeBox`, `.box.notice[data-tone]`): **calmo** (fundo `--panel-2`, ícone em `--info`, sem
    borda colorida: está tudo certo, só avisando), **pede ação** (ícone e título em `--warn`) e **erro** (o vermelho,
    só quando o jogo quebrou). A palavra diz o tom; a cor só confirma. A caixa "O jogo fechou com erro" passou a
    usá-lo. O aviso de port fora do ar é calmo, com uma caixa fechada desenhada por nós: o que foi instalado continua
    funcionando, não há mais versões, e os botões "Fazer backup agora" e "Abrir pasta dos backups". Regra do Rust
    (`github::repo_state`, `next_gone`): só a resposta do próprio GitHub para o repositório, 404 (apagado ou
    privado) ou 451 (bloqueado), marca o projeto; sem conexão, limite de consultas, token recusado ou erro do
    servidor nunca marcam, e a marca sai sozinha quando o projeto volta. Vale para os ports do catálogo e da
    Comunidade instalados (`check_updates`) e para a lista da Comunidade (`check_releases`), que deixa de mostrar
    o projeto e o confere de novo uma vez por dia. Nunca dizer "ilegal"; só o fato. O aviso do Steam Input ficou
    de fora: o Shelfport não tem como saber, de fora do jogo e só lendo, se o Steam Input atrapalhou o controle
    (ele mesmo cria um controle XInput, que o `pad.rs` vê igual a um de verdade).

109. **Sala dos consoles (ideia D da rodada de 16/12/2026).** A Visão geral de Emuladores fala a língua do
    Início: um palco com o console em foco, aceso com a cor, o fundo desenhado e o motivo do emulador dele
    (decisão 102), "Emulado pelo X · versão Y", o nome em Archivo 900, os números (jogos, horas, conquistas
    ligadas) e uma trilha de três passos (Emulador, BIOS/Firmware/Chaves, Jogos), cada um com bolinha **e**
    palavra. Um só botão dourado é o próximo passo (Instalar o X, Abrir a página oficial, Instalar o firmware,
    Abrir a pasta da BIOS, Abrir a pasta de jogos ou Ver os N jogos, que leva à aba do emulador); o resto fica
    ao lado, discreto. BIOS faltando usa o tom "pede ação" (decisão 108), não o vermelho. Embaixo, a fileira
    de consoles: prontos, depois os que pedem algo, depois os para instalar (tracejados); a última peça leva a
    "Pastas e ajustes" (a antiga caixa "Seus jogos", que ganhou o botão de atualizações dos emuladores).
    Focar uma peça troca só o palco e o fundo (o foco não se perde); setas, Home/End, roda do mouse e controle
    andam pela fileira; Enter ou A numa peça leva ao botão dourado, e nada é instalado sem esse botão. Com
    movimento reduzido, sem deslize nem fade. As abas de cada emulador não mudaram.

110. **Fim da sessão e "Contar como foi" (ideias B e 8 da rodada de 16/12/2026, [dupla]).** O "Onde você parou?"
    cresceu num cartão de fim de partida, para sessões de 2 minutos ou mais (a regra de antes): o tempo da sessão
    em Archivo 900, três peças (Conquistas: "+N nesta sessão" com os nomes, das conquistas do Shelfport com
    `unlocked_at` dentro da sessão; Saves: backup feito, já estavam guardados, nenhum save ainda, backup desligado
    ou falhou; Total no jogo) e, embaixo, os chips e o recado, que continuam sendo o principal. Cada peça chega por
    conta própria, sem prender o cartão. No Rust, `backup_news` passa a contar todo resultado do backup ao fechar
    o jogo ("unchanged" e "empty" sem mensagem, então sem aviso), para o cartão não ficar esperando. "Contar como
    foi" é uma linha de texto, não um botão dourado: só para ports (catálogo e Comunidade), depois de 10 minutos,
    uma vez por versão do port (`shelfport-told` no localStorage) e nunca quando o jogo fechou com erro (aí manda
    a caixa de erro; a linha só aparece 2,5 s depois, o tempo da procura do erro). Ela abre, no mesmo cartão, o
    relato: como rodou (três palavras), um comentário opcional e o texto inteiro que vai (jogo, port e versão,
    sessão, Windows, processador, memória, placa de vídeo e driver, versão do Shelfport; nenhum caminho do PC).
    Nada é enviado: "Copiar o relato" ou "Abrir rascunho no GitHub", que abre uma issue nova já preenchida no
    repositório do próprio Shelfport (`open_report_draft`; o endereço é montado no Rust, `report_draft_url`, e
    nunca aponta para outro repositório). Nunca no GitHub do port: a equipe do Zelda64Recomp já recusou launchers
    feitos com IA (issue #743), e os autores não pediram relatos. O repositório está sem Discussions; quando o
    Likon ligar, com uma categoria de relatos, basta trocar o endereço em `report_draft_url`. Fica para depois:
    juntar os relatos na página do port no site ("Em PCs como o seu"), que depende de ler o GitHub pelo Actions.
    Esc e o botão Voltar do controle saem do relato para o resumo, e do resumo fecham.

111. **Página do jogo em palco (ideia C da rodada de 16/12/2026).** Da tela Início para a página do jogo, a sala
    continua a mesma: a arte do jogo cobre a janela por baixo da barra de cima (que fica transparente até a página
    rolar, como no Início), com os mesmos degradês do palco e um esmaecer embaixo, onde o fundo borrado de sempre
    assume. A arte é o fundo do perfil para o jogo (Minhas capas), senão o banner baixado; jogo só com capa ganha
    a capa borrada, como os pôsteres do Início. Sai o banner em cartão. A caixa fica à esquerda, menor
    (`--stage-cover-w`, 190 a 236 px); o nome em Archivo 900 (`--stage-title`), a linha de números e o Jogar com
    a cara do Jogar do Início, ao lado de dois círculos: favoritar (com `aria-pressed`) e virar a caixa. Embaixo
    dos avisos (erro, versão nova, projeto fora do ar continuam onde estavam), uma fileira de cartões de
    atividade, só com o que existe: Onde você parou (o recado, que saiu de cima do Jogar), Conquista mais perto
    (a trancada mais perto da meta, com barra **e** porcentagem), Último backup, Mods (abre a Central de Mods) e
    Capturas recentes (a última foto de fundo). Cada cartão leva à sua aba, rola até ela e põe o foco no botão
    da aba. As abas viram um controle segmentado à esquerda (parte 3.8 do DESIGN_CONSOLE.md). Mudança de
    layout e CSS: a lógica das abas, das caixas e dos avisos não mudou, e os dados dos cartões vêm dos caches
    que a página já carregava (conquistas, backups, capturas); nada é pedido a mais. Controle (setas, A, B,
    LB/RB), teclado e mouse como antes; com menos movimento, sem fade nem deslocamentos. O Modo TV e a estante
    não mudaram.

112. **Traga seu progresso (ideia U1 da rodada de 18/12/2026).** O save feito num emulador de Nintendo 64 continua
    no port. Até aqui a regra era só ler saves de jogos; o Likon autorizou em 18/12/2026 uma exceção: gravar, na
    pasta do port, uma cópia convertida do save do emulador. Só com clique, com o jogo fechado, com backup antes
    ("antes de trazer o save do emulador") e sem nunca tocar no save do emulador. Vale para os jogos que o Shelfport
    sabe ler (`achievements.rs`): Banjo-Kazooie, Majora's Mask e Harvest Moon 64. `carry.rs` procura no RMG, no ares
    (pasta de saves, pasta escolhida no `settings.bml` e ao lado do jogo), no RetroArch e no Project64, ou no arquivo
    que o jogador apontar. A ordem dos bytes muda de um emulador para outro: cada uma é testada e só vale a que o
    leitor do save reconhece, então nunca se grava algo que o Shelfport não entendeu. No Banjo, o port guarda dados
    próprios depois dos 512 bytes do cartucho (`patches/save_extensions.c` do BanjoRecomp); essa parte vai zerada,
    porque o Mupen64Plus a enche de 0xFF. O aviso na página só aparece quando o save do emulador está mais adiantado;
    "Agora não" vale até aquele save mudar. Save state não serve.

113. **Os emuladores com a arte deles.** Pedido do Likon em 18/12/2026: a página Emuladores estava poluída e o fundo
    não lembrava o emulador. A arte verdadeira vem do ícone que está dentro do programa do emulador **instalado no PC do
    jogador** (`exe_icon.rs`, comando `emu_art`, até 256 px): o Shelfport lê e mostra, sem distribuir nem baixar logos,
    que têm licenças variadas. Sem emulador instalado, ou se o ícone não puder ser lido, vale o desenho nosso.
    O ícone do `covers.rs` continua para os jogos de PC (o ajudante do Windows que ele usa para em 32 px).
    A página mudou junto: as abas viraram uma coluna à esquerda (só ícones até 1060 px, faixa em cima até 640 px); as
    caixas do topo saíram e os jogos aparecem já na primeira tela; o que falta (BIOS, firmware, atualização) fica à
    vista com o botão, e o resto foi para "Pastas e detalhes", sem perder nenhuma ação. Cada emulador tem uma cena em
    SVG nossa, parada e com fundo opaco (`EMU_SCENES`), que lembra a arte dele; os padrões de linhas da decisão 102
    saíram, e os cinco jeitos de mostrar os jogos continuam. As cores de `EMU_LOOK` agora são as da arte verdadeira.

114. **Jogar com convidados, sem motor nem driver (etapa 1 do Sofá no Shelfport).** Aprovada pelo Likon em 18/12/2026;
    o plano completo está em `docs/ideias/2026-12-18/sofa.md`. O Windows dá os lugares (1 a 4) por ordem de chegada, então
    um convidado do Parsec podia virar o Jogador 1. O `pad.rs` reconhece o convidado pelo número que o Parsec dá aos
    controles virtuais (045E:0867, pela `XInputGetCapabilitiesEx`) e põe primeiro quem está neste PC. A cada Jogar, o
    `emu.rs` escreve essa ordem nos emuladores instalados pelo Shelfport: Dolphin (GameCube) até 4, com as portas
    ligadas e desligadas conforme os controles; PCSX2 e DuckStation até 2. Só mexe nas teclas que o próprio Shelfport
    escreveu: qualquer ajuste do jogador faz aquela porta ficar como está. Sem controle de Xbox neste PC, os dois de
    PlayStation seguem na ordem do SDL, que também vê um DualSense ligado direto. O convidado também não traz mais o
    Shelfport para cima do jogo nem navega nas telas. Fora desta etapa: Wii com mais de um, multitap e outros emuladores.

115. **Ideias vistas no Mango, com código nosso.** Pedido do Likon em 20/12/2026: comparar com o Mango 0.8.2
    (github.com/therealshulgin/mango, MIT) e trazer o que servisse, sem copiar. O código dele foi só lido; nada foi
    instalado nem copiado. O Codex comparou junto. Entraram cinco coisas:
    - **Fechar com calma.** "Fechar jogo" encerrava o processo na hora. Agora pede às janelas que fechem (WM_CLOSE, como
      o X) e espera até 10 segundos. Se o jogo continuar aberto, a página oferece "Forçar", que só vale com um segundo
      sim. Janela de console fica de fora do pedido: fechá-la faz o Windows encerrar o programa. Sem janela nenhuma, o
      jogo é encerrado como antes.
    - **Backup antes de atualizar.** Instalar uma versão por cima guarda os saves antes ("antes de atualizar"), no
      catálogo e na Comunidade. Se o backup falhar, nada é instalado.
    - **Disco desconectado.** Jogo num disco que não está ligado diz isso, em vez de "não encontrado" ou "não instalado".
      A busca nas lojas também não tira mais da biblioteca os jogos de um disco desligado (era um erro nosso).
    - **Álbum.** As capturas de todos os jogos da biblioteca numa página só, por mês, com filtro por jogo. O que não é de
      nenhum jogo da biblioteca não aparece, porque a pasta Vídeos também tem os vídeos da pessoa.
    - **Procurar a ROM no PC.** Além de Downloads, olha as pastas de Nintendo 64 que o jogador já usa em Emuladores. Só
      com clique, só a ROM exata, e nunca o disco inteiro.

    Ficaram de fora: emuladores de Switch e as chaves deles, cofre de DLLs de DLSS/FSR, preparo de dumps, catálogo grande
    sem conferência e prints das pastas dos emuladores (sem arquivos reais para conferir os nomes).

116. **A tela inicial é uma estante.** Pedido do Likon em 29/12/2026: a tela principal estava "muito simples, muito preta".
    Entre três protótipos com a biblioteca de verdade (Estante, Mural e Cor), ele escolheu a Estante. Cada jogo é uma
    caixa em pé, vista pela lombada; a escolhida vira de frente em 3D (CSS, sem biblioteca). A sala, a prateleira, o
    botão Jogar e a página de baixo tomam as cores do jogo escolhido, lidas da arte dele num quadro de 48x48 (Oklab: o
    matiz que mais aparece e o mais forte longe dele). Amarelo escuro vira mostarda, então a sala vai para o âmbar.
    As cores ficam guardadas no `localStorage`, só como cache. Sem capa, a caixa usa um pedaço da arte larga ou uma cor
    tirada do nome, e a capa gerada deixou de ser preta no programa inteiro.
    Vale a regra da 0.70.1: passar o mouse não move nada de lugar; a estante anda pelas setas, pelo teclado, pelo
    controle ou ao escolher um jogo que não cabe na tela. Entram até 24 jogos; "Toda a estante" leva ao resto.
    Ajuste de 29/12/2026, a pedido do Likon: a lombada mostra a capa sem tinta por cima, com o nome numa faixa fina; a
    caixa escolhida fica de frente por completo; o fundo usa o banner já baixado (`game_meta`), que antes só a página do
    jogo e o Modo TV liam, e continua atrás da lista de baixo, agora na largura toda. Sem arte larga, as capas da
    estante preenchem a parede. A prévia de fora do repositório punha o banner em `background` e escondia essa falta.

117. **Jogos de PC numa pasta.** Pedido do Likon em 29/12/2026: só os jogos da Steam, Epic e GOG entravam sozinhos. Em
    Adicionar > Jogos de PC numa pasta, o jogador aponta a pasta e marca, numa lista, o que vai para a estante
    (`pcscan.rs`). A busca só lê nomes e tamanhos: não abre programa nenhum, não usa a internet e não quer saber de onde
    o jogo veio. Ela ignora desinstaladores, antitrapaça e instaladores de componentes, procura também em `bin\x64` e
    parecidas, e escolhe o programa pelo nome mais parecido com o da pasta e depois pelo tamanho; na dúvida, o jogador
    troca na lista. Pasta só com instalador é avisada e não entra: o programa segue sem abrir instaladores de terceiros.
