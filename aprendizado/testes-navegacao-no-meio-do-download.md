---
data: 2026-12-28
area: testes
arquivos: []
status: ativa
---

# O Firefox acusou imagem corrompida que estava boa

**Sintoma:** no roteiro dos navegadores, o console do Firefox mostrou "Image corrupt or
truncated" na capa do livro e, em outra rodada, "download failed" na fonte. Nem sempre.

**Causa:** o roteiro trocava de página antes de os arquivos terminarem de baixar. O erro da
fonte traz o código 2152398850 (`NS_BINDING_ABORTED`): download interrompido. O da imagem
não traz código, mas o arquivo servido é idêntico ao do projeto e carregou 10 vezes sem
erro.

**Correção:** o roteiro espera `networkidle` antes de cada `goto`.

**Como evitar:** espere a rede parar antes de navegar, em vez de ignorar mensagens do
console: ignorada, uma imagem corrompida de verdade também passaria. Na dúvida, compare o
arquivo servido com o do projeto (`sha1sum`).

**Ocorrências:** 2026-12-28 (capas no menu inicial).
