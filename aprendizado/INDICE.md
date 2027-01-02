# Índice de aprendizado

Uma regra por linha. Abra a lição (em `aprendizado/`) quando a tarefa mexer
naquela área. Como registrar uma nova: [README.md](README.md).

## Backend

- [`Object.assign` perde o tipo](backend-object-assign-perde-o-tipo.md): no máximo três fontes; e rode o build depois de todo ajuste, porque nem o Vitest nem o lint conferem os tipos.
- [Site de fora falha de vez em quando](backend-site-de-fora-falha-de-passagem.md): consulta a outro site repete uma vez quando a conexão falha, e o log leva o código de `error.cause`; `fetch failed` sozinho não diz nada.
- [Recusar sem ler o corpo](backend-recusa-antes-de-ler-o-corpo.md): rota que recebe arquivo descarta o resto do corpo antes de responder o erro; senão o cliente vê a conexão cair, e não o motivo.
- [`upsert` altera o objeto](backend-upsert-altera-o-objeto.md): `upsert`, `insert` e `save` do TypeORM escrevem no objeto recebido; se ele continua em uso (constante, cache), passe uma cópia.

## Frontend

- [Safari e cookie Secure no localhost](frontend-safari-cookie-secure-localhost.md): o WebKit não guarda a sessão em `http://localhost`; teste nele por HTTPS e não afrouxe o cookie.
- [Desenho torto passa na medição](frontend-medida-nao-ve-desenho-torto.md): olhe as fotos e meça as peças que precisam bater uma com a outra, não só cada uma contra a tela.
- [Medir nos pontos de quebra](frontend-medir-nos-pontos-de-quebra.md): além dos tamanhos de sempre, meça 1 px antes e 1 px depois de cada `@media`; o ponto mais apertado fica logo depois da quebra.
- [Salto ao trocar de tela](frontend-salto-ao-trocar-de-tela.md): rolagem ou medida que corrige a tela nova vai em `useLayoutEffect`; em `useEffect`, a pessoa vê a tela errada por um instante.
- [Trava de ida e volta no login](frontend-trava-de-ida-e-volta-no-login.md): para saber se a pessoa voltou da Central, use a marca no endereço (`#entrou`), não o tempo; percorra também os caminhos de quem desiste no meio.

## Testes e banco

- [Teste de navegador apagou dados](testes-navegador-apaga-dados-de-quem-usa.md): rode numa pilha separada (`docker compose -p movies-check`), nunca no app de quem usa, e apague só pelo `id` do que criou.
- [Busca na página inteira](testes-busca-na-pagina-inteira.md): procure itens genéricos (`listitem`, `link`, `button`) dentro da região deles, com `within`; o cabeçalho muda e quebra o teste de outra tela.
- [Navegação no meio do download](testes-navegacao-no-meio-do-download.md): no roteiro dos navegadores, espere a rede parar antes de trocar de página; senão o Firefox acusa imagem ou fonte corrompida que está boa.
- [WebKit sem 3D no Windows](testes-webkit-sem-3d.md): o WebKit do Playwright ignora `perspective` e `backface-visibility`; efeito 3D precisa ficar aceitável também achatado.
- [API falsa e arquivos do Vite](testes-api-falsa-no-vite.md): em `page.route`, compare o começo do caminho (`/api/`); `**/api/**` também pega `src/api/` e a tela não abre.
- [Teste que não protegia nada](testes-que-nao-protegem.md): apague a linha que o teste diz proteger e veja-o falhar; animação só se confere em navegador de verdade.
- [e2e em paralelo no mesmo banco](testes-e2e-paralelo-mesmo-banco.md): arquivos que dividem o banco rodam um por vez; o mesmo commit verde numa branch e vermelho em outra é interferência entre testes, não azar.

## Docker

- [Dono do volume vazio](docker-dono-do-volume-vazio.md): vale o da pasta na imagem de quem monta, não o do primeiro container; na dúvida, teste com um volume novo.

## Git e ferramentas

- [Teste de fumaça antes do CI](ferramentas-teste-de-fumaca-antes-do-ci.md): mudou o passo do Docker no `ci.yml`, rode o trecho aqui com as variáveis do job antes de enviar; no CI não há Central no ar.
- [`curl` do Windows e certificado próprio](ferramentas-curl-do-windows-certificado-proprio.md): no Git Bash, teste o https da rede local com `--ssl-no-revoke`; certificados se comparam pela impressão digital, não pelo texto.
- [Vite que continua no ar](ferramentas-vite-que-continua-no-ar.md): suba o servidor temporário com `node node_modules/vite/bin/vite.js`, não com `npx`, e confira a porta depois de encerrar.
