import { z } from 'zod';
import { CATALOG_TIMEOUT_MS } from './catalog.fetch.js';
import type { Ratings } from './movie-catalog.js';

const API = 'https://www.omdbapi.com/';

const responseSchema = z.object({
  Response: z.literal('True'),
  imdbRating: z.string().optional(),
  Ratings: z
    .array(z.object({ Source: z.string(), Value: z.string() }))
    .optional(),
});

/** "8.4" → 8.4; "N/A" ou fora da escala → `null`. */
function score(text: string | undefined, max: number): number | null {
  const value = Number.parseFloat(text ?? '');
  return value >= 0 && value <= max ? value : null;
}

/** Notas do IMDb e do Rotten Tomatoes (https://www.omdbapi.com). */
export class OmdbClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetch: typeof globalThis.fetch,
  ) {}

  /**
   * Rejeita com o motivo, sem o endereço chamado: a chave vai nele e não pode
   * parar no log.
   */
  async ratings(imdbId: string): Promise<Ratings> {
    const search = new URLSearchParams({ i: imdbId, apikey: this.apiKey });
    let response: Response;
    try {
      response = await this.fetch(`${API}?${search.toString()}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
      });
    } catch {
      throw new Error('o OMDb não respondeu');
    }
    if (response.status === 401) {
      throw new Error(
        'o OMDb recusou a chave (OMDB_API_KEY) ou o limite do dia acabou',
      );
    }
    const parsed = responseSchema.safeParse(
      await response.json().catch(() => null),
    );
    if (!response.ok || !parsed.success) {
      throw new Error(`o OMDb respondeu ${response.status}, sem as notas`);
    }
    const { imdbRating, Ratings: list } = parsed.data;
    return {
      imdb: score(imdbRating, 10),
      rottenTomatoes: score(
        list?.find(({ Source }) => Source === 'Rotten Tomatoes')?.Value,
        100,
      ),
    };
  }
}
