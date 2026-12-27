import {
  MovieCatalog,
  type CatalogDetails,
  type CatalogMovie,
  type Ratings,
} from './movie-catalog.js';
import { OmdbClient } from './omdb.client.js';
import { TmdbClient } from './tmdb.client.js';

/** O catálogo de verdade: os filmes vêm do TMDB, e as notas, do OMDb. */
export class OnlineCatalog extends MovieCatalog {
  readonly sample = false;
  private readonly tmdb: TmdbClient;
  private readonly omdb: OmdbClient;

  constructor(
    keys: { tmdbToken: string; omdbApiKey: string },
    fetch: typeof globalThis.fetch,
  ) {
    super();
    this.tmdb = new TmdbClient(keys.tmdbToken, fetch);
    this.omdb = new OmdbClient(keys.omdbApiKey, fetch);
  }

  search(query: string): Promise<CatalogMovie[]> {
    return this.tmdb.search(query);
  }

  details(tmdbId: number): Promise<CatalogDetails | null> {
    return this.tmdb.details(tmdbId);
  }

  ratings(imdbId: string): Promise<Ratings> {
    return this.omdb.ratings(imdbId);
  }
}
