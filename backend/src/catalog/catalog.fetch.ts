import { Logger } from '@nestjs/common';

/**
 * `fetch` das chamadas ao TMDB e ao OMDb. Injetado por este nome para os testes
 * trocarem os dois sites por outros de mentira.
 */
export const CATALOG_FETCH = Symbol('CATALOG_FETCH');

/** Tempo máximo de espera por um dos dois sites, em cada tentativa. */
const TIMEOUT_MS = 5_000;

const logger = new Logger('Catalog');

/**
 * Consulta um dos dois sites. Se a conexão falha, tenta mais uma vez: costuma ser um
 * tropeço da rede, e as consultas só leem. Não repete quando o tempo acaba (a pessoa já
 * esperou) nem quando o site responde, mesmo com erro.
 *
 * Rejeita com o motivo, sem o endereço chamado: a chave do OMDb vai nele e não pode
 * parar no log.
 */
export async function fetchCatalog(
  send: typeof globalThis.fetch,
  address: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  const attempt = () =>
    send(address, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  try {
    return await attempt();
  } catch (error) {
    if (timedOut(error)) throw new Error(reasonOf(error));
    const { hostname } = new URL(address);
    logger.warn(`${hostname}: ${reasonOf(error)}; tentando de novo`);
  }
  try {
    return await attempt();
  } catch (error) {
    throw new Error(reasonOf(error));
  }
}

const timedOut = (error: unknown) =>
  error instanceof Error && error.name === 'TimeoutError';

/** Só os códigos do Node (`ECONNRESET`…): as mensagens dele podem citar o endereço. */
function reasonOf(error: unknown): string {
  if (timedOut(error)) return `sem resposta em ${TIMEOUT_MS / 1000} s`;
  const cause = error instanceof Error ? error.cause : undefined;
  // Um erro para cada endereço do site que não atendeu.
  const causes = cause instanceof AggregateError ? cause.errors : [cause];
  const codes = causes
    .map((item) => (item as { code?: unknown } | undefined)?.code)
    .filter((code) => typeof code === 'string');
  return codes.length
    ? `falha de conexão (${[...new Set(codes)].join(', ')})`
    : 'falha de conexão';
}
