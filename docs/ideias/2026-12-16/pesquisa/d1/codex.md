## Padrões úteis para o Shelfport

A pesquisa confirma exemplos concretos para vários dos sete pontos. Quando a documentação não descreve uma função ou não dá evidência suficiente, marco isso como não confirmado. São referências de comportamento e princípios; a ideia é reinterpretá-los sem copiar marcas, ícones, sons ou composições reconhecíveis.

### 1. Mostrar novidades de uma atualização sem incomodar

- **Steam Deck / Steam Client:** a página oficial de notícias mantém notas de atualização acessíveis; as notas podem ser consultadas sem interromper a navegação. É uma boa referência para um painel “Novidades” opcional ou um selo discreto que abre um resumo. **Não confirmei** se existe uma tela automática e dispensável de novidades no primeiro início após cada atualização. [Steam Deck — News](https://www.steamdeck.com/en/news)
- **Nintendo Switch 2:** as notas de sistema são publicadas numa página de histórico, separada do fluxo de uso diário. É um exemplo para mostrar o resumo no próprio app e manter o histórico completo numa área de informações. A documentação consultada não confirma uma tela de novidades dentro do programa. [Histórico de atualizações do Switch 2](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68526/)
- **Playnite:** verifica atualizações ao iniciar e depois a cada quatro horas; a documentação confirma esse comportamento, mas não descreve uma apresentação de mudanças no launcher após a atualização. [FAQ de atualização do Playnite](https://api.playnite.link/docs/manual/gettingStarted/helpAndTroubleshooting/faq.html)

### 2. Primeira abertura e onboarding com controle

- **ES-DE:** se não encontra jogos, apresenta uma janela que explica o problema e oferece importar jogos, alterar o diretório ou criar a estrutura de diretórios. Também configura controles conectados com mapeamentos padrão; normalmente não exige configuração adicional. Bom modelo para começar por uma tarefa concreta e evitar um tutorial longo. [Guia do ES-DE](https://docs.es-de.org/userguide/)
- **Pegasus:** oferece uma tela de controles separada das configurações e navegação por direcional ou analógico, com confirmação e voltar definidos. É uma referência para ensinar os controles no contexto e deixar o mapa consultável depois. [Getting started](https://pegasus-frontend.org/docs/user-guide/getting-started/) · [Controles padrão](https://pegasus-frontend.org/docs/user-guide/controls/)
- **Xbox Full Screen Experience no Windows:** oferece biblioteca em tela cheia navegável por controle, incluindo jogos de várias lojas de PC. A fonte oficial descreve o objetivo de reduzir o atrito até iniciar um jogo, mas não detalha onboarding inicial. [Anúncio oficial do Xbox](https://news.xbox.com/en-us/2025/11/21/the-full-screen-Experience-is-available-for-xbox-insiders-starting-today/)

### 3. Protetor de tela e modo vitrine ocioso

- **ES-DE:** permite escurecer, apagar a tela, fazer slideshow ou mostrar vídeos da coleção. O usuário pode limitar a favoritos; no modo slideshow/vídeo, pode avançar, iniciar o jogo em exibição ou abrir sua ficha. É um exemplo forte de vitrine que também leva de volta à biblioteca. [Configurações de screensaver](https://docs.es-de.org/userguide/)
- **Kodi:** oferece protetor de tela com tempo de espera ajustável, prévia e opção de não ativá-lo durante áudio. A prévia ajuda a configurar o comportamento antes de deixá-lo rodando. [Configurações de screensaver](https://kodi.wiki/view/Settings/Interface/Screensaver)
- **PS5 Welcome Hub:** permite slideshow ou mostrar o fundo em tela cheia quando o console está ocioso. É um modo vitrine visual, mas a fonte não indica que ele navegue pela biblioteca durante a espera. [Welcome Hub](https://www.playstation.com/en-us/support/account/welcome-hub/)
- **Steam Big Picture:** uma atualização oficial de outubro de 2026 acrescentou slideshow de arte de jogos e capturas recentes, protetor de tela personalizável e opção de desativá-lo durante o jogo. Como é uma mudança recente, vale tratá-la como exemplo documentado dessa versão. [Notas oficiais do Steam Client](https://store.steampowered.com/news/app/593110/?emclan=103582791457287600&emgid=710037059469839141)

### 4. Ajustes legíveis a distância e navegáveis com controle

- **Kodi:** foi projetado segundo o princípio de interface a cerca de 10 pés; as páginas de configurações são categorizadas e oferecem níveis de detalhe. Serve como referência para hierarquia, categorias e foco em legibilidade à distância. **Não confirmei** um padrão específico de sliders ou toggles nessa documentação. [Controles básicos e princípio “10-foot”](https://kodi.wiki/view/Basic_controls) · [Configurações](https://kodi.wiki/view/Settings)
- **Microsoft Xbox Accessibility Guidelines:** recomenda texto de interface legível também à distância da TV, com tamanho e espaçamento mínimos, além de opções configuráveis. A diretriz indica como referência de console pelo menos 26 px a 1080p ou 52 px a 4K para texto. [Diretriz de exibição de texto](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)
- **RetroArch:** permite navegar e ajustar o programa pelo controle, incluindo acesso ao menu durante um jogo; também tem diferentes estilos de menu. Boa referência para separar configurações globais e ações rápidas, embora a documentação consultada não confirme regras específicas de tamanho de texto. [Interface](https://www.retroarch.com/interface.php) · [Estilos de menu](https://docs.libretro.com/guides/gui/)

### 5. Apresentar várias edições ou versões do mesmo jogo

- **Playnite:** documenta Game Actions para iniciar versões diferentes do mesmo jogo ou executáveis diferentes. Isso sustenta um seletor explícito de ação/versão dentro da ficha, embora a documentação não prescreva como apresentá-lo visualmente. [FAQ da biblioteca](https://api.playnite.link/docs/manual/library/games/faq.html)
- **Nintendo Switch 2:** o menu de software oferece opções para atualizar e consultar informações do software a partir do item selecionado. É útil como referência para manter ações relacionadas ao jogo perto do próprio jogo. **Não confirmei** um seletor geral de edições ou versões na interface do sistema. [Opções do software](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68291/p/1095/c/950)

### 6. Avisos calmos de estado: informação versus erro

- **ES-DE:** usa indicadores discretos para estados de sistema como bateria, Wi‑Fi e Bluetooth; a documentação separa esses indicadores de erros, que podem ser explicados em diálogo e registrados em log. Bom ponto de partida para não usar a mesma intensidade visual em todo aviso. [Guia do ES-DE](https://docs.es-de.org/userguide/)
- **Playnite:** informa sobre atualizações disponíveis para extensões por notificação. Isso mostra um canal de aviso sem exigir que o usuário procure manualmente, mas não define níveis visuais ou sonoros de gravidade. [FAQ de extensões](https://api.playnite.link/docs/manual/features/extensionsSupport/faq.html)
- **Steam Big Picture:** as notas de outubro de 2026 mencionam texto de aviso explícito em confirmações de energia quando a ação fecharia um jogo ativo. É um bom exemplo de explicar a consequência no próprio ponto de decisão. [Notas oficiais](https://store.steampowered.com/news/app/593110/?emclan=103582791470414830&emgid=710037059469839141)

### 7. Som de interface sutil ou silêncio

- **ES-DE:** tem volume de sons de navegação configurável, que pode ser reduzido ou zerado. É uma referência direta para oferecer controle sobre o feedback sonoro. [Guia do ES-DE](https://docs.es-de.org/userguide/)
- **Playnite:** temas Fullscreen podem personalizar som de navegação, ativação e música de fundo. Isso permite que o som acompanhe o tema; para o Shelfport, o princípio útil é permitir desligar cada tipo separadamente. [Documentação de temas](https://api.playnite.link/docs/tutorials/themes/various.html)
- **RetroArch:** oferece controles separados para sons de confirmar, cancelar, aviso e música de fundo. Essa separação permite manter feedback funcional e silenciar ambientação. [Mapa de menus do RetroArch](https://docs.libretro.com/guides/xmb-menu-map/)

### Netflix na TV

A Netflix redesenhou a experiência de TV em 2025 para mostrar mais informações sobre títulos à primeira vista e oferecer prévias maiores e dinâmicas. Isso inspira uma ficha de jogo que apresente contexto antes da escolha. A reprodução automática de prévias pode ser configurada, segundo a central de ajuda — útil como preferência para evitar movimento ou áudio inesperado. [Anúncio da nova experiência](https://about.netflix.com/en/news/unveiling-our-innovative-new-tv-experience) · [Configuração de autoplay](https://help.netflix.com/en/node/2102)

### Ideias originais para o Shelfport

- **Novidades:** um cartão “Shelfport atualizado” que aparece uma vez, pode ser fechado com um botão e fica disponível depois em “Sobre”; resumir poucas mudanças visíveis ao usuário.
- **Onboarding:** primeira pergunta simples — “Quer usar controle ou teclado?” — seguida por teste de navegação e descoberta de bibliotecas. Permitir pular e retomar.
- **Modo vitrine:** transformar ociosidade em uma sequência lenta de jogos favoritos ou adicionados recentemente, com informações discretas e retorno imediato ao último foco.
- **Ajustes:** usar categorias curtas, prévias do efeito, valores numéricos em sliders e rótulos explícitos para toggles; manter texto grande e foco bem visível.
- **Edições:** agrupar versões sob uma ficha principal e mostrar cada variante por nome claro, origem e ação (“Iniciar versão nativa”, “Iniciar via loja”, por exemplo).
- **Estados:** informar sucesso e sincronização com indicadores discretos; reservar contraste e texto explicativo para falhas que exigem ação.
- **Som:** oferecer volume independente para navegação, confirmação, alertas e ambiente, com prévia curta e opção de silêncio total.
