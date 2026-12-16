# Divulgação do Shelfport (14/12/2026)

Plano vivo, mantido pelo agente `divulgador`. Complementa `IDEIAS_E_DIVULGACAO.md` (de 01/12/2026), que já
cuidou do nome, da interface em inglês e do README bilíngue: tudo isso está feito (0.64). O agente só prepara; **quem
posta, envia e cria conta é o Gustavo.** Rascunhos prontos: `docs/divulgacao/`.

## Ponto de partida (14/12/2026)

- Versão 0.66.0 saiu hoje. Downloads somados de todas as versões: 33 (a 0.66.0 tem 0; as 0.63 a 0.65 têm de 1 a 3 cada).
  Estrelas e visitas: anotar antes do primeiro post (não consegui ler pela CLI nesta rodada).
- Pesquisa: Codex respondeu; **Gemini não respondeu (cota 429)**. As regras do Reddit **não foram conferidas na
  fonte** (acesso bloqueado nesta sessão). Tudo marcado "conferir" abaixo precisa de uma olhada do Gustavo antes de postar.
- Regras que não mudam: dizer que é o autor; declarar o uso de IA; nunca prometer jogo grátis nem citar ROM/ISO/BIOS;
  um post por lugar por versão; sem marca, logo ou interface de console nas imagens.

## Canais, em ordem de prioridade

| # | Canal | Por quê | Formato | Cadência |
|---|---|---|---|---|
| 1 | **GitHub** (release, README, Discussions) | É onde as pessoas confirmam que o projeto é real | Notas de versão em EN/PT com uma imagem; tópicos e descrição do repositório | Toda versão |
| 2 | **X e Bluesky** | Barato, vídeo curto, serve de link para a imprensa | Vídeo de 10 a 20 s + até 280 caracteres, EN e PT | Toda versão + 1 clipe por semana |
| 3 | **r/recomps** | Público mais alinhado (conferir regra de autopromoção; um resumo de terceiros cita domingo e exceção para quem mostra o próprio repositório) | Texto longo, IA declarada no 1º parágrafo, vídeo, link do repositório | 1 post no lançamento; só volta com mudança grande |
| 4 | **AlternativeTo** | Descoberta contínua por busca ("alternativa ao Playnite") | Uma listagem completa | 1 vez; atualizar a cada mudança grande |
| 5 | **Imprensa BR** (Adrenaline, Critical Hits, Canaltech, Gameoverdrive, Terabyte) | Já cobriram ports e launchers parecidos | E-mail curto individual com o `kit-imprensa.md` | 1 contato por veículo, por marco (não por versão) |
| 6 | **r/pcgaming** | Alcance grande, mas a regra de autopromoção é o risco (conferir; se proibir, não postar) | Título + corpo transparente | Máximo 1 por marco, só se a regra deixar |
| 7 | **r/emulation** | Pela pesquisa, o sub passou a mandar anúncios de ports por recompilação para o r/recomps; launcher provavelmente não cabe | Só depois de modmail | Só com ok da moderação |
| 8 | **Imprensa de fora** (PC Gamer, Tom's Hardware, TweakTown, Notebookcheck, Wololo) | Cobrem recomps; ninguém confirmou que aceita pauta de launcher | Pauta individual de 5 linhas + vídeo, só em marco (ex.: assinatura de código, winget) | 1 contato por veículo por marco |
| 9 | **YouTube/TikTok** | Existe público de conteúdo (ex.: Nerrel fez demonstração longa de recomps), mas nenhum canal confirmou interesse | Nosso próprio Short/TikTok vertical de 20 a 40 s; convite individual a criadores pequenos, sem pedir opinião positiva | 1 clipe por semana, aproveitando os do X |
| 10 | **Discord** | Só onde a regra do servidor permitir (N64Recomp não divulga projetos feitos com IA; o de modding é só para devs) | Texto curto com imagem, `discord-0.67.md` | Uma apresentação; depois só mudança útil |
| 11 | **Product Hunt, itch.io, Outer Space (fórum BR)** | Lançamento pontual / vitrine / comunidade BR; nenhuma regra confirmada | PH: um lançamento preparado, no marco "assinado + winget". itch.io: página do app + devlogs. Outer Space: um tópico, se houver seção de projetos | 1 vez cada, depois do marco de assinatura |
| - | **Não confirmei** Gamer Escape BR (não achei o veículo), TecMundo/Voxel (sem sinal de interesse em recomps) | | Deixar para depois | |

Nunca postar no Discord do N64Recomp nem na lista awesome-recompilations (regra deles contra IA), nem abrir issue
nos ports pedindo divulgação.

## Cadência

- **Por versão (cada 0.x):** notas de release + post no X/Bluesky (EN e PT) + atualizar o changelog do site. Só vai a
  Reddit/Discord/imprensa quando a versão for um marco (tela nova, assinatura, winget), no máximo 1 post por lugar.
- **Semanal:** 1 clipe vertical (do `site/video` ou gravado) no X/Bluesky/TikTok/Shorts; 1 resposta a quem perguntou
  em Issues ou nos posts; anotar números toda segunda.
- **Quinzenal:** revisar o plano e o que funcionou.

## O que medir (toda segunda-feira, na tabela do fim)

Estrelas, visitas e visitantes únicos do repositório (Insights > Traffic, só 14 dias, então copiar antes de sumir),
downloads por versão (`gh api repos/recomphub-app/recomphub/releases --jq '.[] | {tag_name, d: [.assets[].download_count]}'`),
origem das visitas (Traffic > Referring sites), issues abertas por gente de fora. Valem mais downloads que voltam
(issues, relatos) do que estrelas.

## Calendário: 15/12/2026 a 11/01/2027

Natal e Ano Novo derrubam o alcance: poucos posts novos, mais preparação.

**Semana 1 (15/12 a 21/12)**
- 16/12 (qua) ou quando der: Gustavo posta `x-0.67.md` (PT e EN com `foco.mp4`). Anota estrelas/visitas/downloads antes.
- 16/12 (qua): Claude entrega MP4 e GIFs, imagens 1200x675 e 1080x1920 e confere README e tópicos do repositório (ver checklist).
- 17/12 (qui): Gustavo lê as regras do r/recomps, r/emulation e r/pcgaming e cadastra o AlternativeTo (`alternativeto.md`).
- 18/12 (sex): Gustavo envia 2 e-mails de pauta BR (Adrenaline e Critical Hits) com `kit-imprensa.md`.
- 20/12 (dom): se a regra confirmar, Gustavo posta no r/recomps (`reddit-emulation-0.67.md`). Responde comentários no dia.
- 21/12 (seg): primeira medição semanal.

**Semana 2 (22/12 a 28/12)**
- 22/12 (seg): Claude corta um clipe vertical de 20 s do Modo TV. 
- 23/12 (ter): Gustavo posta o clipe no X/Bluesky/TikTok/Shorts.
- 24 a 26/12: sem posts novos. Só responder Issues e comentários.
- 28/12 (seg): medição.

**Semana 3 (29/12 a 04/01)**
- 29/12 (ter): Claude prepara o texto de retrospectiva "o que mudou com o retorno de vocês" (usa as respostas reais).
- 30/12 (qua): Gustavo posta a retrospectiva do ano (a tela Retrospectiva do programa dá uma imagem).
- 01/01 (sex): sem post.
- 04/01 (seg): medição; decidir se r/pcgaming vale a pena (só se a regra deixar e se o r/recomps tiver gerado retorno).

**Semana 4 (05/01 a 11/01)**
- 05/01 (ter): Claude prepara o post da próxima versão (0.67 ou o que estiver pronto) com o mesmo kit.
- 06/01 (qua): Gustavo envia pauta aos veículos de fora (PC Gamer, Tom's Hardware, TweakTown) **só se houver marco novo**; se não, esperar a assinatura.
- 08/01 (sex): X/Bluesky da nova versão; clipe semanal.
- 11/01 (seg): medição e revisão deste plano (o que repetir, o que cortar).

## Checklist de cada release

1. Notas da release em EN e PT, com uma imagem de `site/img` (sem arte de terceiros).
2. README e `README.pt-BR.md` batem com a versão (número de testes, lista de recursos, tabela de ports verificados).
3. Changelog do site atualizado; vídeos do site ainda mostram a interface atual.
4. Tópicos do repositório conferidos (`game-launcher`, `recompilation`, `native-ports`, `n64recomp`, `emulation`, `tauri`, `windows`) e descrição em inglês.
5. Rascunhos novos em `docs/divulgacao/` (X PT/EN ≤280 caracteres, Reddit só se for marco, Discord).
6. Vídeo de 10 a 20 s convertido para MP4 (e vertical 1080x1920 se for ao TikTok/Shorts).
7. Conferir: sem promessa de jogo grátis, sem ROM/ISO/BIOS, sem logo ou interface de console, IA declarada.
8. Gustavo posta; Claude anota o link e a data neste arquivo.
9. Segunda seguinte: números na tabela abaixo.

## Registro de números

| Data | Estrelas | Visitas (14 d) | Downloads (soma) | Observação |
|---|---|---|---|---|
| 14/12/2026 | (anotar) | (anotar) | 33 | 0.66.0 publicada, 0 downloads |
| 16/12/2026 | 0 | (anotar) | 37 | 0.67.0 publicada em 15/12 (3 downloads); site com capturas da biblioteca real e capítulo Conquistas; rascunhos passados para a 0.67 |

## Já publicado

(vazio; o Claude preenche com link e data quando o Gustavo avisar)

## O que só o Gustavo pode fazer

- Postar em X/Bluesky, Reddit, Discord, TikTok e YouTube, e responder às pessoas com a conta dele.
- Criar contas (AlternativeTo, Product Hunt, itch.io, Reddit se faltar, TikTok) e aceitar termos.
- Ler e confirmar as regras de autopromoção de cada subreddit (eu não consegui abrir o Reddit); mandar modmail.
- Enviar os e-mails de pauta à imprensa e entrar nos servidores de Discord.
- Entrar com o pedido de assinatura na SignPath (`docs/SIGNPATH_PEDIDO.md`), autenticação em dois fatores e o que pedir login.
- Passar os números de visualização, e decidir qualquer troca de tom ou de posicionamento.

## O que o Claude pode executar sozinho

- Site, changelog, notas de release, README (EN e PT), tópicos e descrição do repositório (via `gh`, se o Gustavo autorizar).
- Vídeos curtos com ffmpeg (MP4, vertical 1080x1920, GIF) a partir de `site/video` e das capturas, e imagens 1200x675 e 1080x1920.
- Rascunhos de todos os textos, kit de imprensa, calendário e medição semanal (`gh api` das releases).
- Pesquisa de canais e regras (Codex e Gemini via `pesquisar.sh`), e revisão deste plano.
