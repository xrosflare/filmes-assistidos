---
data: 2026-12-28
area: frontend
arquivos: [frontend/src/pages/MenuPage.module.css]
status: ativa
---

# O texto só saía do cartão logo depois do ponto de quebra

**Sintoma:** no menu inicial, "Livros" passava da borda do cartão em 993 px (o tablet
deitado), nos três navegadores. Nos oito tamanhos de sempre, de 280 a 3840 px, estava tudo
certo.

**Causa:** em 992 px os cartões ficam em duas linhas; em 993, os três dividem uma só, e o
mais estreito cai de 246 para 122 px. A letra seguia a largura do menu, mas a margem do
cartão estava presa no máximo do `clamp`. Os tamanhos de sempre pulam de 768 para 1366 px.

**Correção:** letra e margem do cartão na mesma unidade (`cqi`), com a conta feita para o
mais estreito.

**Como evitar:** no roteiro dos navegadores, meça também 1 px antes e 1 px depois de cada
`@media` da tela que mudou. Em texto dentro de caixa proporcional, use a mesma unidade para
a letra e para a margem.

**Ocorrências:** 2026-12-28 (menu inicial).
