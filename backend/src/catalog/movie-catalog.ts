/** Um filme como o catálogo o descreve, com o título em português. */
export interface CatalogMovie {
  /** Id no TMDB. Os do catálogo de exemplo são negativos, para nunca coincidir. */
  tmdbId: number;
  title: string;
  originalTitle: string;
  /** Estreia (`AAAA-MM-DD`), quando já se sabe. */
  releasedOn: string | null;
  /** Caminho do pôster no TMDB (`/abc.jpg`). */
  posterPath: string | null;
}

export interface CatalogDetails extends CatalogMovie {
  /** Liga o filme às notas (`tt4154796`). Filme novo pode ainda não ter. */
  imdbId: string | null;
}

/** Notas de fora. `null`: o site ainda não tem nota para o filme. */
export interface Ratings {
  /** 0 a 10, com uma casa. */
  imdb: number | null;
  /** Porcentagem de críticas positivas. */
  rottenTomatoes: number | null;
}

export const CATALOG_DOWN =
  'O catálogo de filmes não respondeu. Tente de novo em instantes.';

/**
 * De onde vêm os filmes e as notas: `OnlineCatalog` (TMDB e OMDb) ou, em DEV sem
 * as chaves, `SampleCatalog`. Quem usa não sabe qual dos dois está no lugar.
 */
export abstract class MovieCatalog {
  /** Filmes inventados: a tela avisa que não é o catálogo de verdade. */
  abstract readonly sample: boolean;

  /** Os mais parecidos primeiro. Lança 503 se o catálogo não responder. */
  abstract search(query: string): Promise<CatalogMovie[]>;

  /** `null` se o filme não existe. Lança 503 se o catálogo não responder. */
  abstract details(tmdbId: number): Promise<CatalogDetails | null>;

  /** Rejeita se não der para saber as notas agora: não é o mesmo que não ter. */
  abstract ratings(imdbId: string): Promise<Ratings>;
}
