# Minha Coleção: instruções para o Claude

Registro pessoal do que a pessoa viu e leu, em seções: Filmes, pronta; Animes e Livros,
ainda "Em breve". Em Filmes, a pessoa procura um filme, diz onde viu, em qual plataforma,
a nota e a data, e compara a nota dela com as do IMDb e do Rotten Tomatoes.

O app nasceu como Filmes Assistidos: só o nome na tela mudou. Portas, containers, banco,
cookie e o repositório continuam com `movies` e `filmes-assistidos`. Responda e escreva textos de interface em **português do Brasil**; nomes
no código ficam em inglês.

## Estrutura

- `backend/`: API NestJS 12 (ESM), TypeORM e PostgreSQL. Documentação da versão
  atual do Nest: https://docs.nestjs.com/llms.txt.
- `frontend/`: React 19, Vite e React Router, com CSS Modules.
- `database/`: imagem do PostgreSQL. `database/backup/`: a cópia diária do banco e das
  gravações.
- Raiz: `docker-compose.yml`, `.env.example` e scripts no `package.json`.
- `.github/workflows/ci.yml`: lint, testes, e2e, build e teste de fumaça das
  imagens Docker em todo push e PR. `.github/rulesets/`: proteção da `main`, da
  `develop` e das tags, para importar no GitHub.

## Comandos

```bash
npm run setup                 # instala dependências dos dois projetos
npm run db:up                 # só o PostgreSQL (porta 5452)
npm run dev:backend           # API em http://localhost:3020/api
npm run dev:frontend          # site em http://localhost:5193 (proxy de /api)
npm run docker:up             # tudo em containers -> http://localhost:8100
docker compose up -d          # aplica uma troca de APP_ENV no .env, sem reconstruir
npm run lint && npm test && npm run test:e2e && npm run build   # antes de dar como pronto
```

## Modo DEV e modo PROD (`APP_ENV`)

`APP_ENV` diz quem valida os usuários. Fica no `.env` da raiz (Docker) e no
`backend/.env` (`npm run dev:backend`); o frontend não tem a variável, a API é que
responde diferente.

- **`DEV`**: ninguém valida. A tela `/entrar` mostra três usuários fictícios
  (`backend/src/auth/dev/`), e a Central não é consultada nem precisa estar no ar.
- **`PROD`** (também quando falta): só a Central valida.
- Vai modificar o app? Ponha `APP_ENV=DEV` nos dois `.env` e trabalhe sem a Central.
  Mexeu em login, sessão ou saída? Confira também em `PROD`, com a Central no ar.
  No resumo, diga em que modo os `.env` ficaram.
- Três travas que não podem cair: sem a variável vale `PROD`; `DEV` não sobe com
  `NODE_ENV=production` nem com `APP_URL` ou `LAN_HOST` público; a sessão de um modo não
  vale no outro (`SessionAuth`).
- Em `PROD` as rotas `/auth/dev/*` não existem (`DevLoginModule` nem é carregado).
  O que for só de desenvolvimento entra nesse módulo.

## Rede local (`LAN_HOST`)

- Com `LAN_HOST` no `.env` da raiz, o nginx atende também em `https://<LAN_HOST>:8463`,
  para abrir o app em outro aparelho. Passo a passo no README, "Abrir em outro aparelho".
- `frontend/lan-https.sh` cria o certificado quando o container sobe. O arquivo é igual na
  Central, no Hábitos e aqui: mudou, mude nos três.
- O certificado raiz vale só para `localhost` e redes domésticas (`nameConstraints`), e a
  chave dele nunca chega ao backend, que recebe apenas a pasta `public`.
- Na rede aparece só o site: banco e API ficam presos a `127.0.0.1` na compose.
- Não troque o `$host` do nginx por `$http_host`: sem a porta, a proteção contra CSRF
  recusa um site que aponte o próprio nome para este computador.

## Cópia de segurança (`database/backup/`)

- O banco em uso tem dados de verdade. Nunca rode `docker compose down -v` nele, e teste
  numa cópia separada (`docker compose -p`, com outras portas, outros nomes de container e
  outro `BACKUP_DIR`).
- O serviço `backup` faz uma cópia por dia em `BACKUP_DIR` e só dá o nome definitivo depois
  de abri-la num PostgreSQL descartável.
- A pasta é igual na Central, no Hábitos e no Minha Coleção: mudou aqui, mude nos três. O que
  é de um app só vem das variáveis do Compose.
- Só apaga cópia com o nome exato de uma diária, e nunca a primeira do mês.
- Tabela nova com token ou segredo entra em `BACKUP_SKIP_DATA`.
- Os áudios e vídeos vão junto pela consulta `BACKUP_FILES_SQL`, uma vez cada: a cópia conta
  com o arquivo nunca mudar depois de gravado (`MediaStore`). Arquivo novo fora do banco, como
  a capa de um livro, entra na mesma consulta e na mesma pasta.
- Subiu a versão do PostgreSQL? Mude os dois `Dockerfile` juntos.

## Relação com a Central App

Este app é **integrado** à Central App: não tem login próprio, e quem
diz quem é o usuário, e se pode entrar, é ela. O contrato é o `INTEGRACAO.md` da
Central: uma mudança no fluxo daqui precisa continuar valendo para ele.

- Não crie login, cadastro nem senha aqui. O único jeito de entrar sem a Central é o
  `APP_ENV=DEV`. Os testes têm a Central falsa deles (`backend/test/central.ts`).
- O id do usuário é o `sub` da Central. Nome e `username` vêm dela a cada login:
  não os edite aqui nem use o `username` para identificar alguém.
- A sessão fica no servidor (`TypeOrmSessionStore`, cookie `__Host-movies_sid`),
  presa ao `sid` da Central. Nenhum token vai para o navegador.
- Caminhos que derrubam a sessão, e os três precisam continuar funcionando: o
  aviso de saída (`POST /auth/backchannel-logout`), a conferência a cada 5
  minutos (`CentralSessions.isStillValid`) e o "Sair".
- Central recusou a renovação: a sessão acaba (401). Central não respondeu: 503,
  sem encerrar nada e sem deixar passar.
- Portas e nomes são a faixa 2 do `INTEGRACAO.md` da Central: 8100 (site), 3020
  (API), 5452 (PostgreSQL), 5193 (Vite), 8463 (https na rede local) e prefixo `movies`. Nunca use as portas
  da Central (8080, 3000, 5432, 5173) nem as do
  Hábitos (8090, 3010, 5442, 5183).

## Seções e menu inicial

- `/` é o menu (`MenuPage`), onde cai quem entra; cada seção tem o próprio endereço
  (`/filmes`). A lista fica em `src/sections/sections.ts` e alimenta os cartões do menu e
  as abas do cabeçalho (`SectionTabs`), que só aparecem dentro de uma seção.
- Seção sem `path` ainda não existe: fica bloqueada, com "Em breve" escrito e o motivo na
  dica, e o endereço dela volta ao menu. Ao criá-la, ponha a rota no `App.tsx` e o `path`
  e o `about` em `sections.ts`.
- Trocar de seção não recarrega a página. O que uma tela liga (câmera, microfone, relógio,
  endereço temporário de arquivo) ela mesma desliga ao sair, inclusive pelo Voltar.
- O nome na tela vem de `src/lib/appName.ts`; o `index.html` o repete.
- Os três cartões são capas em pé (2:3), do mesmo tamanho. Bloqueado é a capa apagada. A
  altura para onde o nome da seção ainda aparece na janela. Nome novo ou maior: confira em
  280 px, o ponto mais apertado.
- A capa de Filmes é a do último filme visto que tenha pôster (`GET /covers`,
  `src/covers/` no backend). Ao criar Animes e Livros, a regra é a mesma: o último
  registro da pessoa e, sem nenhum, a padrão.
- Capa é enfeite: se não vier ou não carregar, o cartão fica na cor dele, sem aviso.
- O título (`MenuTitle`) se completa com o `question` da seção, e o efeito é escolhido pelo
  id dela (`data-effect`). Seção nova precisa dos dois. O lugar da palavra é guardado pelas
  maiores (`.slot`): palavra mais larga que elas entra ali, senão os cartões se mexem.
- Sem mouse, o título passa sozinho pelas seções uma vez, em menos de 5 s (acima disso, a
  pessoa precisaria poder parar). Com movimento reduzido, não há efeito nem passagem. Quem
  ouve a tela recebe sempre a pergunta inteira, pelo `aria-label`.
- O ponteiro do que ainda não existe é a ampulheta (`--cursor-soon`, no `index.css`). Mudou
  o `hourglass.svg`? Gere de novo o `hourglass.png`, de 32 px, que é o do Safari.
- As padrão ficam em `default-covers.ts`, só pelo id do TMDB: não ponha no repositório o
  endereço nem a imagem de um pôster deles, pelo limite de 6 meses. Imagem guardada com o
  app, só em domínio público, com a origem no README.

## Regras do domínio

- Um registro (`viewings`) é **uma vez** que a pessoa viu um filme. Ver de novo é outro
  registro: não crie chave única de pessoa e filme.
- `movies` é uma cópia temporária do catálogo, dividida por todos. Nada da pessoa
  fica nela.
- Plataforma existe se, e só se, o lugar é `streaming`. A nota é de 0 a 10, de meio em
  meio. O schema Zod e o banco (`CHECK`) conferem os dois.
- `watchedOn` é o dia do calendário da pessoa, em texto `AAAA-MM-DD`, sem hora nem
  fuso. No frontend, só `toDay` (`src/lib/calendar.ts`) olha o relógio.
- O servidor não sabe o fuso da pessoa: aceita até o dia seguinte em UTC. Quem
  bloqueia o futuro com exatidão é o frontend.

## Crítica: texto, áudio e vídeo

- O texto é a coluna `review` de `viewings`. Cada registro tem no máximo um áudio e um
  vídeo (`recordings`): regravar troca o `id`, e com ele o endereço do arquivo.
- O arquivo fica em `MEDIA_DIR` (`MediaStore`), com o `id` como nome. Nada que venha da
  pessoa entra num caminho do disco. Ordem das escritas: grava o arquivo, depois o
  banco; apaga do banco, depois o arquivo. O que sobrar de uma queda no meio, o
  `RecordingsCleaner` apaga.
- São dados íntimos: só saem por `GET /recordings/:id`, que confere o dono. Nunca
  sirva a pasta pelo nginx nem crie link público.
- Os limites de tempo e tamanho estão em `recordings.schemas.ts` (backend) e
  `recordings/kinds.ts` (frontend), e o do nginx, em `nginx.conf`: mude os três juntos.
- No frontend, `recorder.ts` cuida da câmera e do microfone. Todo caminho de saída
  (parar, cancelar, fechar a janela, erro) tem de desligá-los: a luz acesa assusta.
- Grave sem intervalo (`recorder.start()` sem argumento): em pedaços, o arquivo sai sem
  duração, e o player não deixa pular.
- O registro é salvo antes das gravações, que precisam do `id` dele. Se uma falhar, a
  janela continua aberta com ela, e salvar de novo manda só o que faltou.

## Catálogo de filmes (TMDB e OMDb)

- O resto do backend só conhece `MovieCatalog` (`src/catalog/`). `OnlineCatalog` usa
  os dois sites; `SampleCatalog`, filmes inventados com id **negativo**, só em DEV sem
  as chaves. Em PROD a API não sobe sem elas.
- Termos do TMDB, que não podem cair: o logo e a frase em inglês do rodapé
  (`Credits.tsx`), nada guardado por mais de 6 meses (`DETAILS_MAX_DAYS`), uso não
  comercial, e **nunca** usar o conteúdo dele para treinar IA. Do OMDb: crédito e
  uso não comercial.
- A chave do OMDb vai no endereço da chamada: nunca registre esse endereço no log.
- Toda chamada aos dois passa por `fetchCatalog`: repete uma vez se a conexão falha e
  dá o motivo só com o código do erro. Não repete tempo esgotado nem resposta de erro.
- OMDb fora do ar não impede registrar: o filme vale sem as notas. TMDB fora do ar:
  serve a cópia do banco; sem cópia, 503.
- Quem mantém as notas em dia é o `MoviesRefresher`, ligado no `main.ts` (nos testes
  ele fica parado). Ele para na primeira falha, por causa do limite diário do OMDb.
- IMDb e Rotten Tomatoes aparecem só como texto: os logos são marcas deles.

## Regras do backend

- Toda rota passa pelo guard de autenticação: abra com `@Public()` ou declare
  quem pode usar com `@Can…`. Rota sem declaração responde 403.
- Todo método de `ViewingsService` recebe o `userId` e filtra por ele. O registro de
  outra pessoa responde 404, nunca 403.
- Valide entradas com Zod (`*.schemas.ts`), com mensagens em português.
- Nunca devolva entidades: mapeie com `to*Response`.
- O banco muda só por migration (`npm run migration:generate`). Nunca ligue
  `synchronize`. Leia o SQL gerado.
- Imports relativos terminam em `.js`; testes usam Vitest (`vi.fn()`).

## Regras do frontend

- Chamadas à API passam por `src/api/client.ts`. Os registros ficam em
  `src/viewings/useViewings.ts`: não grave por fora dele.
- Sem sessão, ou com qualquer 401, o `AuthProvider` leva à Central
  (`src/auth/central.ts`), que tem a trava contra ida e volta sem fim. As páginas
  `/saiu`, `/nao-entrou` e `/entrar` (modo DEV) são públicas e ficam fora dele. Para sair do React, use
  `leaveFor` (`src/lib/leave.ts`), que os testes trocam por um espião.
- Identidade: tela prateada e o magenta das cópias de filme desbotadas. Uma família só,
  Archivo, e a largura da letra diz o papel: larga (`--wide`) em títulos e notas,
  condensada (`--condensed`) nos dados, como os créditos de um pôster. A cor forte é da
  pessoa: a nota dela (`--yours`) e a ação principal (`--accent`). Use os tokens de
  `src/index.css`; nada de cor fixa em CSS de componente, e todo token de cor existe
  nos dois temas.
- Cores de status: **verde** (`--ok`; `--ok-mark` sobre a folha) é tudo certo, ligado
  ou selecionado; **âmbar** (`--attention`) é espera ou atenção; **vermelho**
  (`--danger`) é erro. Não use as três para mais nada, nem para dizer se a nota é boa.
- A régua de 0 a 10 (`Scores.tsx`, `RatingField.tsx`) põe as três notas na mesma escala:
  disco é a pessoa, triângulo de cima é o IMDb, de baixo é o Rotten Tomatoes. A
  conta da posição usa `--thumb`, a largura do botão: mudou um, confira se clicar no
  risco 3 ainda dá nota 3.
- Lugar ou plataforma nova: `src/viewings/places.ts`. Lugar entra também em `PLACES`,
  no backend (`viewing.entity.ts`), e em `api/types.ts`; plataforma é texto livre.
- Toda ação passa por `toast.action` (`src/toast/`): espera âmbar depois de 1 s,
  verde ou vermelho no fim. Erro de formulário aparece ao lado do campo **e** no
  aviso. O botão em andamento fica desabilitado e diz o que faz ("Salvando…").
- Tem dica (`title`) o que não se explica sozinho: ícone, sinal da régua, botão sem
  texto claro e o que está bloqueado, com o motivo. Em botão com texto claro e campo
  com rótulo é opcional: só se acrescentar algo. Cite o filme e o dia, para não
  repetir a mesma dica. `hintProblems` (`src/test/hints.ts`) acusa o que faltar.
- O que a pessoa precisa saber para preencher um campo (limite, formato) fica escrito
  embaixo dele, na classe `hint`, ligado por `aria-describedby`.
- Mantenha responsivo, com foco visível e `prefers-reduced-motion`.

## Variáveis de ambiente

Ao criar ou mudar uma variável, atualize `backend/src/config/env.ts`,
`backend/.env.example`, `.env.example`, `docker-compose.yml` e, se preciso, o
`ci.yml`. Arquivos `.env` nunca são commitados.

## Testes

@TESTES.md

## Aprendizado

Teste que falhou sem ser de propósito, comando quebrado ou suposição errada vira
lição em `aprendizado/` antes de dar a tarefa como pronta
([como escrever](aprendizado/README.md)). Só o índice fica sempre no contexto:

@aprendizado/INDICE.md

## Pendências

Percebeu algo que falta durante outra tarefa? Anote em
[PENDENCIAS.md](PENDENCIAS.md) e siga. Item resolvido sai da lista no mesmo PR.

## Commits e pull requests

- Branches: `main` é produção e `develop` junta o que está pronto. As duas só
  recebem pull request com o CI verde: crie `feat/*` ou `fix/*` a partir da
  `develop` e abra o PR para ela.
- Commits pequenos, no formato Conventional Commits com descrição em português
  (`feat(backend): ...`, `docs: ...`).
- Sem linhas de co-autoria nem assinaturas de IA em commits e PRs.
- Só faça commit ou push quando a pessoa pedir.
