---
data: 2026-12-28
area: testes
arquivos: [frontend/src/sections/MenuTitle.tsx, frontend/src/pages/MenuPage.test.tsx]
status: ativa
---

# O teste passava sem o código que dizia proteger

**Sintoma:** um teste garantia que o efeito do título recomeça ao ir de Filmes para Animes,
graças a um `key`. Apagado o `key`, o teste continuou passando.

**Causa:** a suposição estava errada. Trocar o `data-effect` já troca a animação no CSS, e
ela recomeça sozinha: o `key` não fazia nada. O jsdom não anima, então o teste também não
tinha como mostrar isso.

**Correção:** saíram o `key` e o teste. O reinício foi conferido nos três navegadores, com
`getAnimations()` logo depois de o mouse trocar de cartão.

**Como evitar:** antes de dar um teste como pronto, apague a linha que ele protege e veja-o
falhar. Se passar, um dos dois está sobrando.

**Ocorrências:** 2026-12-28 (título do menu).
