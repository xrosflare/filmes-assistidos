---
data: 2026-12-27
area: testes
arquivos: [docker-compose.yml]
status: ativa
---

# O teste de navegador apagou um registro de quem usava o app

**Sintoma:** o roteiro do Playwright parou porque a lista de um usuário fictício não
estava vazia. O registro era da pessoa, que tinha aberto o app enquanto o trabalho
corria, e a limpeza do fim do roteiro o apagou. Foi recriado a partir da foto da tela.

**Causa:** o roteiro rodava no mesmo app que a pessoa usa, com os mesmos três usuários
do modo DEV, e no fim apagava **todos** os registros do usuário, não só os que criou.

**Correção:** o roteiro passou a rodar numa pilha só dele: outro nome de projeto, outras
portas e volumes próprios, derrubada no fim.

**Como evitar:** nunca rode teste de navegador contra o `http://localhost:8100` de quem
usa. Suba outra pilha com `docker compose -p movies-check`, trocando as portas, o
`APP_URL`, o `CORS_ORIGINS` e os `container_name`, e derrube-a com `down -v` **com o mesmo
`-p`**: sem ele, os volumes apagados são os de verdade. Em qualquer limpeza, apague pelo
`id` do que foi criado, nunca "tudo do usuário".

**Ocorrências:** 2026-12-27 (crítica em áudio e vídeo).
