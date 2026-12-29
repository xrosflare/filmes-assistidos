# Pendências

O que falta e foi percebido durante outras tarefas. Não é o roteiro do produto:
é o que ficou para trás, anotado para não se perder.

## Como usar

- Percebeu algo que falta enquanto fazia outra tarefa? Não desvie: anote aqui e
  siga. Só resolva na hora se a tarefa atual depender disso.
- Cada item diz o que falta, a área, por que importa, onde está no código e de
  onde veio (tarefa e data).
- Item resolvido sai da lista no mesmo PR que o resolve.

## Alta

Nada pendente.

## Média

- [ ] **Conferência com as chaves de verdade** (backend). O TMDB e o OMDb só foram
  testados com respostas de mentira, no formato da documentação. Com as chaves no
  `.env`, procurar um filme novo e um antigo e conferir título, pôster e as duas notas.
  Em `backend/src/catalog/`. *Origem:* criação do projeto (2026-12-27).
- [ ] **Entrada pela Central de verdade** (login). O modo PROD foi testado com uma
  Central falsa, que assina tokens como a real. Falta cadastrar o app nela e percorrer
  entrar, sair daqui e sair de lá. *Origem:* criação do projeto (2026-12-27).
- [ ] **Backup do banco e das gravações** (infra). Os volumes `movies_pgdata` e
  `movies_media` são a única cópia dos registros e das críticas em áudio e vídeo. A
  Central e o Hábitos têm a mesma pendência no banco: vale uma rotina só para os três,
  que aqui copie também a pasta. *Origem:* criação do projeto (2026-12-27).
- [ ] **Gravar no Safari de verdade** (frontend). O WebKit do Windows toca as gravações,
  mas não grava: a gravação só foi testada no Chrome e no Firefox, com câmera e
  microfone simulados. Num iPhone ou Mac, gravar áudio e vídeo, salvar e ouvir; e
  abrir neles uma crítica gravada no Firefox (WebM e Ogg). *Origem:* crítica em áudio e
  vídeo (2026-12-27).
- [ ] **Conferência nos navegadores automatizada** (frontend, CI). Chrome, Firefox
  e WebKit, de 280 px a 4K, são conferidos com um roteiro do Playwright que não
  está no repositório: nada no CI acusa uma tela quebrada num deles. Criar os
  testes no projeto e um job no `ci.yml`, com HTTPS para o WebKit. *Origem:* criação
  do projeto (2026-12-27).
- [ ] **Dados de quem foi excluído na Central** (backend). A Central avisa que o
  login acabou, mas não que a conta foi apagada: os registros dessa pessoa ficam no
  banco sem dono que entre. Vale decidir por quanto tempo guardar e como apagar. Em
  `users`, ligada ao `sub`. *Origem:* criação do projeto (2026-12-27).

## Baixa

- [ ] **Lista inteira de uma vez** (backend e frontend). `GET /viewings` devolve todos os
  registros. Com alguns milhares a tela fica pesada: aí vale paginar por ano e
  procurar dentro da própria lista. *Origem:* criação do projeto (2026-12-27).
- [ ] **`VITE_API_URL` sem uso** (frontend). Com o login pela Central, a API
  precisa estar no endereço do site (`APP_URL`), então a variável só serve vazia.
  Tirar do `client.ts`, do `Dockerfile`, do `docker-compose.yml` e dos
  `.env.example`. Veio do modelo do Hábitos. *Origem:* criação do projeto (2026-12-27).
- [ ] **Aviso em cima da janela, no celular** (frontend). Em telas estreitas, o aviso
  vermelho cobre o título da janela do registro por 8 s, ou até ser fechado. Vale
  mostrar o aviso embaixo quando houver uma janela aberta. Em `Toaster.module.css`.
  *Origem:* criação do projeto (2026-12-27).
- [ ] **Espaço das gravações por pessoa** (backend). Cada gravação tem limite, mas a
  soma não: muitos vídeos podem encher o disco (a API avisa que está sem espaço).
  Com mais gente usando, vale uma cota por pessoa. Em `RecordingsService`. *Origem:*
  crítica em áudio e vídeo (2026-12-27).
- [ ] **Nome antigo na Central** (documentação). O app passou a se chamar Minha Coleção,
  mas a tabela de portas do `INTEGRACAO.md` da Central e o comentário do `lan-https.sh`,
  que é igual nos três projetos, ainda dizem Filmes Assistidos. No portal, quem muda é um
  administrador, em Administração → Sistemas → Editar. *Origem:* menu inicial
  (2026-12-28).
- [ ] **Rede local num aparelho de verdade** (frontend, infra). O acesso pelo IP foi
  testado neste computador, no Chrome, no Firefox e no WebKit do Playwright. Falta
  instalar o certificado num iPhone e num Android e percorrer o app: gravar e
  tocar áudio e vídeo, sobretudo.
  *Origem:* acesso pela rede local (2026-12-27).
