import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import { CATALOG_TIMEOUT_MS } from './catalog.fetch.js';
import {
  CATALOG_DOWN,
  type CatalogDetails,
  type CatalogMovie,
} from './movie-catalog.js';

const API = 'https://api.themoviedb.org/3';

/** Quantos filmes a busca mostra. */
export const SEARCH_LIMIT = 8;

/** O TMDB manda `""` quando não sabe a data. */
const releaseDate = z
  .string()
  .nullish()
  .transform((value) =>
    value && z.iso.date().safeParse(value).success ? value : null,
  );

const movieSchema = z.object({
  id: z.int().positive(),
  title: z.string().min(1),
  original_title: z.string(),
  release_date: releaseDate,
  // Vai para o endereço de uma imagem: só o formato que o TMDB usa.
  poster_path: z
    .string()
    .regex(/^\/[\w.-]+$/)
    .nullish()
    .catch(null),
});

const searchSchema = z.object({ results: z.array(z.unknown()) });

const detailsSchema = movieSchema.extend({
  imdb_id: z
    .string()
    .regex(/^tt\d+$/)
    .nullish()
    .catch(null),
});

function toMovie(movie: z.infer<typeof movieSchema>): CatalogMovie {
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title,
    releasedOn: movie.release_date,
    posterPath: movie.poster_path ?? null,
  };
}

/** Busca e dados dos filmes, em português (https://developer.themoviedb.org). */
export class TmdbClient {
  private readonly logger = new Logger(TmdbClient.name);

  constructor(
    private readonly token: string,
    private readonly fetch: typeof globalThis.fetch,
  ) {}

  async search(query: string): Promise<CatalogMovie[]> {
    const response = await this.get('/search/movie', {
      query,
      include_adult: 'false',
    });
    const parsed = searchSchema.safeParse(await this.json(response));
    if (!parsed.success) throw this.down('a busca veio em outro formato');
    // Um filme com dados quebrados não derruba a lista inteira.
    return parsed.data.results
      .flatMap((item) => {
        const movie = movieSchema.safeParse(item);
        return movie.success ? [toMovie(movie.data)] : [];
      })
      .slice(0, SEARCH_LIMIT);
  }

  async details(tmdbId: number): Promise<CatalogDetails | null> {
    if (tmdbId <= 0) return null;
    const response = await this.get(`/movie/${tmdbId}`);
    if (response.status === 404) return null;
    const parsed = detailsSchema.safeParse(await this.json(response));
    if (!parsed.success) throw this.down('o filme veio em outro formato');
    return { ...toMovie(parsed.data), imdbId: parsed.data.imdb_id ?? null };
  }

  /** Só devolve sucesso ou 404; qualquer outra resposta vira 503. */
  private async get(
    path: string,
    params: Record<string, string> = {},
  ): Promise<Response> {
    const search = new URLSearchParams({ language: 'pt-BR', ...params });
    let response: Response;
    try {
      response = await this.fetch(`${API}${path}?${search.toString()}`, {
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${this.token}`,
        },
        signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
      });
    } catch (error) {
      throw this.down((error as Error).message);
    }
    if (response.status === 401) {
      throw this.down('a chave foi recusada: confira o TMDB_TOKEN');
    }
    if (!response.ok && response.status !== 404) {
      throw this.down(`respondeu ${response.status}`);
    }
    return response;
  }

  private json(response: Response): Promise<unknown> {
    return response.json().catch(() => null);
  }

  private down(reason: string): ServiceUnavailableException {
    this.logger.error(`TMDB indisponível: ${reason}`);
    return new ServiceUnavailableException(CATALOG_DOWN);
  }
}
