/**
 * `fetch` das chamadas ao TMDB e ao OMDb. Injetado por este nome para os testes
 * trocarem os dois sites por outros de mentira.
 */
export const CATALOG_FETCH = Symbol('CATALOG_FETCH');

/** Tempo máximo de espera por um dos dois sites. */
export const CATALOG_TIMEOUT_MS = 5_000;
