---
data: 2026-12-28
area: testes
arquivos: []
status: ativa
---

# Com a API falsa, a tela não abria no servidor do Vite

**Sintoma:** o roteiro dos navegadores esperou 30 s pelo menu, que nunca apareceu.

**Causa:** `page.route('**/api/**')` também casa com `/src/api/client.ts`. No servidor de
desenvolvimento, cada arquivo do código é um endereço, e o roteiro respondia JSON no lugar
dele.

**Correção:** `page.route((url) => url.pathname.startsWith('/api/'), …)`.

**Como evitar:** compare o começo do caminho, nunca um pedaço dele. E dê ao roteiro um limite
de espera curto (`setDefaultTimeout`), para a falha aparecer logo.

**Ocorrências:** 2026-12-28 (título do menu).
