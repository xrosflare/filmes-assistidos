---
data: 2026-12-28
area: testes
arquivos: [frontend/src/sections/MenuTitle.module.css]
status: ativa
---

# A folha virada cobria o texto ao lado, só no WebKit

**Sintoma:** no efeito de Livros, a folha que já tinha virado aparecia em cima de "você" no
WebKit. No Chrome e no Firefox, ela sumia, como esperado.

**Causa:** o WebKit do Playwright no Windows não desenha em 3D:
`matchMedia('(-webkit-transform-3d)')` responde `false`. Sem 3D, `backface-visibility:
hidden` não esconde o verso, e a folha girada 180° vira um espelho achatado. O Safari de
verdade tem 3D.

**Correção:** a folha gira só até 90°, de lado para quem olha, e some ali com `opacity`.

**Como evitar:** não dependa do verso escondido para tirar algo da tela. Faça o efeito
terminar certo mesmo achatado e diga no resumo que o giro não foi visto no Safari.

**Ocorrências:** 2026-12-28 (título do menu).
