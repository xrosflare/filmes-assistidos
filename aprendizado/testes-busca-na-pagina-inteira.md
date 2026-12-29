---
data: 2026-12-28
area: testes
arquivos: [frontend/src/hints.test.tsx]
status: ativa
---

# Um item novo no cabeçalho quebrou o teste da lista de filmes

**Sintoma:** `getByRole('listitem')` falhou com "Found multiple elements" depois que o
cabeçalho ganhou as abas das seções. A lista de filmes não tinha mudado.

**Causa:** o teste abre o app inteiro e supunha que o único item de lista da página era o
do filme. As abas também são uma lista.

**Correção:** a busca passou a olhar só o conteúdo:
`within(screen.getByRole('main')).getByRole('listitem')`.

**Como evitar:** papel genérico (`listitem`, `link`, `button` sem nome) se procura dentro da
região dele (`main`, `banner`, `navigation`, `region`), com `within`. Na página inteira, só
o que tem nome próprio.

**Ocorrências:** 2026-12-28 (menu inicial).
