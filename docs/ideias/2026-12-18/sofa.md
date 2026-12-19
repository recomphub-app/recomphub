# Sofá dentro do Shelfport (18/12/2026)

Pedido do Gustavo: integrar as partes interessantes do Sofá (programa de controles dele) ou trazer ideia melhor.
Situação: **etapa 1 aprovada e programada** (18/12/2026, decisão 114, branch jogar-junto). Etapas 2 a 4 esperam aprovação.

**Ideia:** uma página "Jogar junto" no Shelfport, com o Sofá como motor escondido (processo auxiliar sem janela, em C#,
falando por named pipe). Não reescrever em Rust: a leitura do DualSense já foi testada com o aparelho real.

| Etapa | O que entra | Esforço | Precisa do motor e do ViGEmBus |
|---|---|---|---|
| 1 | Jogadores 2 a 4 no Dolphin (GameCube) e 2 no PCSX2 e DuckStation, nos emuladores instalados pelo Shelfport; só o controle do dono mexe no Shelfport e o traz de volta | M | não |
| 2 | Motor, pipe, instalador; página com os 4 lugares e o lugar 1 guardado; botão "Jogar junto" no jogo, que espera o pessoal antes de abrir | G | sim |
| 3 | Celular como controle (QR); modo do controle por jogo, escolhido antes de abrir; aviso de antitrapaça | M + M | sim |
| 4 | Consertos (GameInput, controle duplicado, zona morta) em Testar controle | M | não |

Cuidados confirmados no código: fechar a janela do Shelfport encerra o programa (`on_window_event`), então o motor
precisa sobreviver a ele com ícone próprio; o instalador só fecha o exe principal, então atualizar e desinstalar
precisam encerrar o motor (`hooks.nsh`); o `pad.rs` atende qualquer um dos 4 controles, inclusive convidados do Parsec;
o lugar guardado é um controle virtual sempre ligado e esconde a queda e a bateria do controle real.
O ViGEmBus foi arquivado em 02/11/2023 e não tem sucessor pronto: sem ele, a página explica e abre a página oficial.
Para assinar o motor, o código dele precisa morar no repositório do Shelfport.
Antes da etapa 2, testar no Sofá avulso: celular real no Wi-Fi, firewall, convidados reais no Parsec, Desfazer do GameInput.
