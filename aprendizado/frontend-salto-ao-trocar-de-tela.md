---
data: 2026-12-28
area: frontend
arquivos: [frontend/src/components/useScrollToTop.ts]
status: ativa
---

# A tela nova aparecia rolada e dava um salto

**Sintoma:** abrindo Filmes com o menu rolado, o roteiro dos navegadores leu a página fora
do alto, uma vez, só no WebKit. Repetido com uma espera, passava sempre, como se fosse azar.

**Causa:** a volta ao alto estava em `useEffect`, que pode rodar depois de a tela ser
pintada. Contando quadro a quadro, o salto aparecia em 12 de 12 aberturas no WebKit, 6 no
Firefox e 3 no Chrome.

**Correção:** `useLayoutEffect`, que roda antes de pintar: 0 de 12 nos três.

**Como evitar:** o que corrige a posição ou o tamanho do que acabou de entrar vai em
`useLayoutEffect`. E falha que some quando se espera um pouco é pista de instabilidade
visível: conte quadros com `requestAnimationFrame` antes de culpar o teste. O jsdom não
pinta a tela, então nenhum teste automático pega isto.

**Ocorrências:** 2026-12-28 (capas no menu inicial).
