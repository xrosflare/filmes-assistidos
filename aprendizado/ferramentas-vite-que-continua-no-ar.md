---
data: 2026-12-28
area: ferramentas
arquivos: []
status: ativa
---

# O Vite temporário continuou no ar depois de encerrado

**Sintoma:** um servidor temporário não subiu: "Found another Vite dev process for this
project". O outro era o da conferência anterior, que já tinha sido encerrado.

**Causa:** ele foi aberto com `npx vite`, no Windows. O `npx` abre o Vite num processo
separado, e encerrar a tarefa fechou só o de fora.

**Correção:** conferido pela porta, pelo comando e pelo horário que os processos eram os da
conferência, eles foram encerrados pelo número.

**Como evitar:** abra com `node node_modules/vite/bin/vite.js --port <porta> --strictPort`,
que é um processo só, e confirme com `curl` que a porta parou de responder. Não encerre
"todo node" nem um Vite de outra porta: pode ser o de quem está trabalhando.

**Ocorrências:** 2026-12-28 (textos da Central).
