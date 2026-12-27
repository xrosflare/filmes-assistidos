---
data: 2026-12-27
area: backend
arquivos: [backend/src/recordings/recordings.controller.ts]
status: ativa
---

# Recusar um envio sem ler o corpo derruba a conexão

**Sintoma:** a API recusava um arquivo grande com 413, mas quem enviava recebia
`write ECANCELED`, sem saber o motivo.

**Causa:** a recusa sai pelos cabeçalhos, antes de o arquivo chegar inteiro. O cliente
ainda está escrevendo quando a resposta termina, e a conexão é cortada.

**Correção:** no erro, a rota lê e descarta o resto do corpo (`request.resume()`), espera
o fim dele e só então responde.

**Como evitar:** toda rota que lê o corpo aos poucos precisa disso em todos os caminhos de
erro. Teste a recusa com um arquivo de alguns MB: com poucos bytes o defeito não aparece.

**Ocorrências:** 2026-12-27 (crítica em áudio e vídeo).
