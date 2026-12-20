# Material de cena

Os arquivos extraídos ficam em `roteiro-video/`, na pasta ao lado do repositório (fora do repositório). O número no
começo do nome é o grupo de material, não a cena. "Gravar" = gravar a tela do Shelfport atual (0.70), em
1600x880 só na região da janela, como o agente `site` faz, com uma biblioteca de nomes limpos.

## Já extraído (16/12/2026)

| Arquivo | O que é | De onde saiu |
|---|---|---|
| `01-logo-1-recomphub-v0.1.png` | Ícone do RecompHUB ("R" laranja) | `git show 91435f4:app-icon.png` |
| `01-logo-2-blackflag-bandeira-v0.28.png` | Bandeira vermelha | `git show ce2ec0f:app-icon.png` |
| `01-logo-3-blackflag-caveira-v0.48.png` | Caveira de controle dourada | `git show 0066b14:app-icon.png` |
| `01-logo-4-shelfport-duas-caixas-v0.64.1.png` | Duas caixas numa estante (22:48) | `git show 687c141:app-icon.png` |
| `01-logo-5-shelfport-vitrine.png` | A vitrine (22:59) | `git show 75a2ae3:app-icon.png` |
| `01-logo-6-shelfport-bichinho-atual.png` | Vitrine com o bichinho de pixel (23:13, atual) | `git show a479a84:app-icon.png` |
| `01-logo-blackflag-caveira.svg`, `01-logo-shelfport-atual.svg` | Vetores para animar | `docs/logo/*.svg` em `0066b14` e `a479a84` |
| **`01-comparacao-logos-6-versoes.png`** | Os seis ícones lado a lado, fundo escuro | montado com ffmpeg |
| `02-site-1-recomphub-20out.png` | Primeiro site, escuro | `site/` de `6d7164e`, aberto no Chrome sem rede |
| `02-site-2-manual-20out.png` | Site "manual de jogo" | `site/` de `6feb77f` |
| `02-site-3-blackflag-4abas-26out.png` | Site de quatro abas, preto e dourado | `site/` de `6d2d7d5` |
| `02-site-4-shelfport-pagina-unica-16dez.png` | Site atual, "Seus jogos. Uma estante." | `site/` de `HEAD` |
| **`02-comparacao-site-4-fases.jpg`** | Os quatro sites em grade 2x2 | montado com ffmpeg |
| `03-biblioteca-1-recomphub-v0.18.jpg` | Biblioteca do RecompHUB, capas cinza | `git show 6d7164e:site/img/biblioteca.jpg` |
| `03-conquistas-`, `03-estatisticas-`, `03-mods-recomphub-v0.18.jpg` | Outras telas do RecompHUB | mesmo commit |
| **`03-comparacao-biblioteca-v0.18-v0.48-v0.67.jpg`** | Biblioteca em três momentos | montado com ffmpeg |
| `04-casca-programa-1..4` | A interface sem dados (só barra, abas e cores) na 0.1, 0.20, 0.28 e 0.42 | `ui/` de `91435f4`, `ca2e1ab`, `ce2ec0f`, `e47f8b8`, aberto no Chrome |
| **`04-comparacao-casca-4-visuais.jpg`** | As quatro cascas em grade | montado com ffmpeg |
| `05-biblioteca-2-blackflag-dourado-v0.48.jpg` | Biblioteca de demonstração (jogos inventados) | `git show 6d2d7d5:site/img/biblioteca.jpg` |
| `05-jogo-`, `05-modo-tv-blackflag-v0.48.jpg` | Página do jogo e Modo TV de demonstração | mesmo commit |
| `07-emuladores-shelfport-v0.64.1.jpg` | Aba Emuladores | `git show c151967:site/img/emuladores.jpg` |
| `08-biblioteca-5-tela-inicio-v0.67.jpg`, `08-jogo-v0.67.jpg`, `08-modo-tv-v0.67.jpg` | Telas atuais | `site/img/` em `f6092f5` |
| `08-video-atual-abrir-jogo.webm`, `-foco.webm`, `-modo-tv.webm` | Vídeos atuais do site (9 a 13 s) | `site/video/` |

Avisos sobre o material:

- Nos sites antigos, o botão Baixar lê a release mais recente pela internet; as capturas foram feitas sem rede
  para ele não mostrar "0.67" num site de outubro.
- As cascas (`04-`) não têm jogos: a interface precisa do programa para preencher a biblioteca. Servem para
  mostrar nome, cor e letra de cada época, não o uso.
- **Descartados de propósito:** as capturas do site de 26/11 (`8c8e035`) e a biblioteca de 02/12 (`c151967`)
  mostram jogos com nome de patch, mod, tradução e "cheat", um port de jogo de console atual e um caminho com o
  nome do usuário do Windows. Não extrair de novo.
- `07-emuladores`: não dar zoom no cartão do Switch (fala de chaves e firmware).
- Capas com a faixa de um console (`08-`): usar em plano geral, sem close no logo.

## Por cena

| Cena | Material | Fonte |
|---|---|---|
| 0.1, 0.2 | Ícones em sequência e a faixa dos seis | `01-logo-*.png`, `01-comparacao-logos-6-versoes.png` |
| 1.1 | Tabela "Ports verificados" do README | gravar o README no GitHub |
| 1.2 | Seção "Como é feito" do README | gravar o README no GitHub |
| 1.3 | `git log --reverse --date=format:'%d/%m %H:%M' --format='%ad  %s' --since=2026-10-18 --until=2026-10-20` e a página Actions | gravar o terminal e o GitHub |
| 1.4 | Biblioteca da 0.18 e o primeiro site | `03-biblioteca-1-recomphub-v0.18.jpg`, `02-site-1-recomphub-20out.png` |
| 2.1 | Site escuro para site manual; casca vermelha | `02-site-1`, `02-site-2`, `04-casca-programa-2-manual-vermelho-v0.20.png` |
| 2.2 | Aviso "Seu PC", "O jogo fechou com erro" e navegar com o controle | gravar (a tela de erro pede um jogo que feche com erro; se não der, mostrar o texto da decisão 55; controle na mão sem close no logo) |
| 3.1 | Aba Jogos de PC com o filtro de loja | gravar |
| 3.2 | "R" para a bandeira; casca Black Flag vermelha | `01-logo-1`, `01-logo-2`, `04-casca-programa-3-blackflag-v0.28.png` |
| 3.3 | Aba Emuladores | `07-emuladores-shelfport-v0.64.1.jpg` ou gravar |
| 3.4 | Grade das cascas; biblioteca de demonstração | `04-comparacao-casca-4-visuais.jpg`, `05-biblioteca-2-blackflag-dourado-v0.48.jpg` |
| 3.5 | Avisos de conquista e listas | `site/img/aviso-shelfport.webp`, `aviso-ra.webp`, `lista-shelfport.jpg`, `lista-ra.jpg` (atuais no repositório) |
| 3.6 | Bandeira para caveira; site de quatro abas; capas inventadas | `01-logo-2`, `01-logo-3`, `01-logo-blackflag-caveira.svg`, `02-site-3-blackflag-4abas-26out.png`, `05-biblioteca-2-...` |
| 4.1 | Estante com o foco andando | `08-video-atual-foco.webm` (conferir se mostra a estante; senão gravar a "Sua estante" abaixo da tela Início) |
| 4.2 | Caixa virando | gravar (tecla F ou Y); `08-video-atual-abrir-jogo.webm` mostra a página do jogo, conferir se a virada aparece |
| 4.3 | Lista de releases com o buraco 0.48 → 0.63 | gravar `gh release list` ou a página Releases |
| 5.1 | Tabela "Onde estamos" | `docs/IDEIAS_E_DIVULGACAO.md` no GitHub (gravar) |
| 5.2 | Os três avisos em texto | montar no editor; base: o mesmo documento. Sem arte da Ubisoft |
| 5.3 | Nome trocando; nota da 0.64 | letreiro no editor; `gh release view v0.64.0` |
| 5.4 | Troca de idioma | gravar Configurações > Geral > Idioma |
| 5.5 | Três logos da noite com horário | `01-logo-4`, `01-logo-5`, `01-logo-6`; horários do `git log` |
| 6.1 | Escondidos, parecem isca | gravar Comunidade > Situação; borrar os nomes dos projetos |
| 6.2 | Tela Início e Modo TV | `08-biblioteca-5-tela-inicio-v0.67.jpg`, `08-video-atual-modo-tv.webm` ou gravar |
| 6.3 | Pasta dos agentes e o quadro de ideias | gravar `.claude/agents` e `docs/ideias/QUADRO.md` no GitHub (no explorador do Windows o caminho mostra o nome do usuário) |
| 6.4 | Bug da placa de vídeo; página do jogo em palco; Sala dos consoles | linha T1 de `docs/ideias/QUADRO.md`; palco: gravar (Início, abrir um jogo); Sala: gravar (Emuladores > Visão geral) ou `site/img/emu-instala.jpg` e `emu-pronto.jpg` |
| 6.5 | Traga seu progresso; página de emulador da 0.69; jogadores | gravar a página do Banjo-Kazooie com um save de emulador mais adiantado que o do port (só aí o aviso aparece), sem mostrar a pasta; gravar a aba de um emulador; gravar a lista de jogadores com um convidado do Parsec, sem o nome da conta dele. Letreiro: `gh release view v0.69.0` |
| 6.6 | Mango; decisão 115; Disco desconectado; Álbum | gravar a página https://github.com/therealshulgin/mango só no nome e na licença MIT (conferir antes o que mais aparece: nada de arte ou logo de console); decisão 115 em `docs/ARCHITECTURE_DECISIONS.md` no GitHub; gravar um jogo de um disco externo desligado, sem a pasta; gravar o Álbum só com capturas próprias para mostrar (ele junta fotos e vídeos do PC: filtrar por um jogo e conferir cada uma) |
| 7.1 | Comparações | `01-comparacao-logos-6-versoes.png`, `02-comparacao-site-4-fases.jpg`, `03-comparacao-biblioteca-v0.18-v0.48-v0.67.jpg` |
| 7.2 | Números; contador escondido | letreiro no editor (conferir no dia, com `gh api`); gravar o capítulo "Em números" do site. Regra do contador: `LIVE_MIN` em `site/site.js` |
| 7.3 | Site atual e endereço | `02-site-4-shelfport-pagina-unica-16dez.png` ou gravar o site no ar |

## Acréscimo de 16/12/2026 (v0.68.0 e capítulo Emuladores do site)

- As capturas `emu-*.jpg` e `emuladores.jpg` do site tinham saído sem caminho do PC; as duas
  `emu-estante` mudaram depois, ver o acréscimo de 20/12. Copiar de `site/img/` para `roteiro-video\06-emu-*.jpg` ao montar; não precisa do histórico.
- `sua-copia.jpg` e `antes-de-jogar.jpg` foram regravadas em `3ece048` sem o caminho do PC. Se usar, pegar
  essas, nunca as de antes dele (`git show 3ece048^:site/img/sua-copia.jpg` mostra a pasta do usuário: não extrair).
- Não há captura pronta do resumo da sessão, do "Contar como foi", do protetor de tela e dos avisos em três tons:
  gravar na 0.68 (o relato não leva pasta nenhuma; mesmo assim conferir antes de mostrar).
- As cenas 7.x passam a mostrar a biblioteca da 0.68 no lugar da 0.67 quando a regravação existir.

## Acréscimo de 20/12/2026 (v0.69.0, v0.70.0 e site)

- **`site/img/emu-estante.jpg`: a versão atual (`f32d0eb`) não serve para o vídeo sem corte.**
  Ela mostra "WWE 2K19" numa caixa de PS2, nome que parece ser de mod, e a regra é não mostrar isso. Usar só o topo (abas,
  cena e arte do PCSX2) ou gravar de novo com jogos de nome limpo. A `-m` está limpa (God of War, Crash, Ben 10): plano geral, sem close nas capas.
- As fotos `emu-*.jpg` saem dos emuladores de verdade de um PC, com os caminhos fora do corte
  (`docs/SITE-CAPTURAS.md`), e não de uma biblioteca inventada. Conferir cada uma antes de usar.
- **Nada da 0.69 e da 0.70 foi gravado ainda** além dessas fotos. Gravar a 6.6 só depois do teste com jogos de verdade.
- Opcionais, se sobrar tempo: a mini estante do site ("Ande pela estante"), a página em inglês (`en/`) e o
  "Fechar com calma" (pedir, esperar, oferecer Forçar).

## O que não existe no histórico (e como contornar)

- **O programa na 0.20 (visual de manual) com jogos:** não há captura; só a casca vazia (`04-casca-programa-2`).
  Para mostrar com jogos, o Gustavo pode instalar a release 0.20.0 do próprio repositório numa máquina de teste
  e gravar. Decisão dele.
- **A primeira versão do bichinho de pixel** (a que lembrava o alienígena de fliperama) e as ideias da OpenArt
  para a caveira: não estão no repositório. Contar só em narração.
- **A caixa virando na 0.55/0.56:** as capturas daquela época saíram do site com bibliotecas impróprias; gravar
  na 0.67, que tem a mesma caixa.
