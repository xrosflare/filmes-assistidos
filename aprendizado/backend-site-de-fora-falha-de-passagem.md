---
data: 2026-12-27
area: backend
arquivos: [backend/src/catalog/catalog.fetch.ts]
status: ativa
---

# Uma conexão que falha de passagem virava erro na tela

**Sintoma:** na primeira conferência com as chaves reais, uma busca no TMDB respondeu 503
e a tela pediu "Tentar de novo". As mais de 80 consultas seguintes passaram.

**Causa:** a conexão falhou uma vez e a API desistia na primeira. O motivo dessa falha não
se sabe: o log guardou só `fetch failed`, a mensagem genérica do Node. O código útil
(`ECONNRESET`, `ENOTFOUND`…) fica em `error.cause`, ou em `error.cause.errors` quando o
site tem vários endereços. Os testes, com o site de mentira, só tinham "no ar" e "fora".

**Correção:** `fetchCatalog` repete uma vez quando a conexão falha e registra o código.

**Como evitar:** consulta que só lê, a um site de fora, repete uma vez em falha de conexão;
nunca em tempo esgotado (dobra a espera) nem em resposta de erro (gasta o limite do dia).
No log, só o código da causa: a mensagem pode citar o endereço, e nele vai a chave.

**Ocorrências:** 2026-12-27 (conferência com as chaves reais).
