---
data: 2026-12-27
area: frontend
arquivos: [frontend/src/movies/RatingField.module.css, frontend/src/movies/Poster.module.css, frontend/src/recordings/Player.module.css]
status: ativa
---

# Desenho torto passava na medição

**Sintoma:** nos três navegadores, a medição (rolagem lateral, texto maior que a caixa,
elemento fora da tela) não acusava nada. Nas fotos, os números da régua estavam 5 px à
direita dos riscos, e o pôster de letras cortava o acento de "Último" e a última linha
dos títulos longos.

**Causa:** os números ficam em caixas de largura zero. Com `display: grid` e
`justify-items: center`, o conteúdo maior que a coluna começa na borda dela, em vez de
ficar no meio; com `flex` e `justify-content: center`, ele sobra igual dos dois lados.
No pôster, `overflow: hidden` com `line-height` menor que 1 corta o que passa da linha.

**Correção:** `flex` nos riscos; no pôster, `line-clamp` (corta por linha inteira),
folga no alto para os acentos e letra menor em título longo. O roteiro dos navegadores
passou a medir a distância do número ao risco e a clicar em cada risco.

**Como evitar:** olhe as fotos sempre, e meça a relação entre as peças que precisam
bater (número e risco, risco e campo), não só cada uma contra a tela.

**Ocorrências:** 2026-12-27 (criação do projeto); 2026-12-27 (crítica em áudio e vídeo:
no Firefox, uma grade reserva 150 px para um `<audio>` de 40 e abre um vão. A primeira
correção, `align-self: start`, passou na medição da altura e só mudou o vão de lugar, o
que a foto mostrou; a que vale é pôr o `<audio>` dentro de um `<div>`. Meça a distância
até o elemento seguinte, não só o tamanho da peça).
