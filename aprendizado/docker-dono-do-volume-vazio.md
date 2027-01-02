---
data: 2027-01-02
area: docker
arquivos: [docker-compose.yml, backend/Dockerfile, database/backup/backup.sh]
status: ativa
---

# O volume vazio não fica com o dono de quem o montou primeiro

**Sintoma:** o serviço `backup` monta o volume das gravações e pode subir antes da API.
Parecia que a pasta nasceria do root, sem a API poder gravar, e a compose chegou a levar um
`nocopy` por causa disso.

**Causa:** suposição errada. Enquanto o volume está vazio, cada container que o monta aplica
nele o dono e as permissões da pasta da própria imagem. A da API tem `media`, do `node`; a do
backup não tem `/files` e não muda nada. Com um arquivo dentro, o dono não muda mais.

**Correção:** `nocopy` retirado. Conferido com o backup antes da API e com os dois juntos.

**Como evitar:** volume dividido por dois containers: a imagem de quem grava cria a pasta com
o dono certo (`mkdir` e `chown` no `Dockerfile`), e ninguém põe arquivo nele antes. Na dúvida,
teste com um volume novo e `stat -c %u:%g`, antes de configurar.

**Ocorrências:** 2027-01-02 (cópia de segurança).
