---
data: 2026-12-27
area: backend
arquivos: [backend/src/movies/movies.service.ts]
status: ativa
---

# `Object.assign` com mais de três fontes perde o tipo

**Sintoma:** lint e testes passavam, e a imagem Docker não compilava: `TS18047: 'movie'
is possibly 'null'`, logo depois de `movie` receber um valor.

**Causa:** o TypeScript só declara `Object.assign` com até três fontes; com quatro, o
resultado é `any`. Atribuir `any` a uma variável `Movie | null` não a estreita para
`Movie`. O Vitest não confere tipos, e o lint não acusa erro de tipo.

**Correção:** as duas últimas fontes viraram um objeto só.

**Como evitar:** depois de qualquer ajuste, mesmo o que foi só para calar o lint, rode
também `npm run build`: é ele que confere os tipos do backend. Passe no máximo três
fontes ao `Object.assign`.

**Ocorrências:** 2026-12-27 (criação do projeto).
