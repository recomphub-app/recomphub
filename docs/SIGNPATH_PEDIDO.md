# Pedido de assinatura grátis (SignPath Foundation)

O pedido é feito pelo Gustavo, no site da SignPath, com a conta dele. Este arquivo tem o passo a passo e as
respostas prontas (em inglês, a língua do formulário). As condições foram lidas em signpath.org/terms em
01/12/2026.

## Antes de pedir

1. **Autenticação em dois fatores no GitHub.** A SignPath exige que todos da equipe usem 2FA no GitHub e na
   SignPath. No GitHub: foto > Settings > Password and authentication > Enable two-factor authentication.
2. **Publicar a 0.64 com o nome Shelfport.** A SignPath só aceita projeto "já lançado na forma que vai ser
   assinada". Por isso a 0.64 vai primeiro, sem assinatura.
3. **A página "Code signing policy" no ar.** Ela é o `CODE_SIGNING_POLICY.md` do repositório, com link no
   rodapé do site e nos dois READMEs. Ela já tem os papéis da equipe e a declaração de privacidade que a
   SignPath pede.

## O pedido

Endereço: https://signpath.org/apply

Respostas sugeridas para as perguntas mais prováveis (o formulário é montado na hora pelo site, então as
perguntas podem mudar):

| Pergunta provável | Resposta |
| --- | --- |
| Project name | Shelfport |
| Repository | https://github.com/recomphub-app/recomphub |
| Homepage / download page | https://recomphub-app.github.io/recomphub/ |
| License | MIT |
| Description | A free Windows launcher for native PC ports of console games. It installs each port from its official GitHub release, checks the player's own game files, counts play time and backs up saves. It never downloads games, ROMs or BIOS files. |
| What will be signed | The NSIS installer (`Shelfport_x.y.z_x64-setup.exe`) and the program inside it, built by GitHub Actions from tagged releases. |
| Build system | GitHub Actions, `windows-latest`, Tauri 2 (Rust) with `npx tauri build`; tests run before each build (`.github/workflows/build.yml`). |
| Code signing policy | https://github.com/recomphub-app/recomphub/blob/main/CODE_SIGNING_POLICY.md |
| Team | One maintainer (Gustavo, GitHub owner of recomphub-app), who is author, reviewer and approver. |
| Proprietary components | None. All dependencies are open source (Rust crates and npm packages under MIT/Apache-2.0). |
| Third-party binaries in the package | None. Ports and emulators are downloaded by the user from their official pages at run time and are not part of the signed package. |
| AI | Most of the code is written with AI assistance (Claude), reviewed and released by the maintainer. This is stated in the README. |

## Depois da aprovação

A SignPath manda os dados da organização e do projeto. Aí:

1. Crie o segredo `SIGNPATH_API_TOKEN` no GitHub (repositório > Settings > Secrets and variables > Actions >
   New repository secret). O token é seu e não deve ser colado no chat.
2. Me passe o "Organization ID", o "Project slug" e o nome da "signing policy". Esses dados não são segredo.
3. Eu ligo a etapa de assinatura no `build.yml`, com a ação oficial da SignPath para o GitHub Actions. Cada
   versão espera a sua aprovação no site da SignPath antes de ser assinada.
4. Eu ponho a frase obrigatória na página e nas notas das versões assinadas: "Free code signing provided by
   SignPath.io, certificate by SignPath Foundation".

## O que pode dar errado

- A SignPath pode recusar sem explicar e não tem recurso.
- O certificado sai em nome da "SignPath Foundation", não do Shelfport nem do Gustavo. O aviso do Windows
  some aos poucos, conforme mais gente baixa (o SmartScreen também olha a reputação do arquivo).
- As regras da SignPath não falam de código feito com IA. Declaramos isso mesmo assim.
