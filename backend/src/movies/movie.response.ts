import type { CatalogMovie } from '../catalog/movie-catalog.js';
import type { Movie } from './movie.entity.js';

/** Um filme na lista da busca, ainda sem as notas. */
export interface MovieSummary {
  tmdbId: number;
  title: string;
  /** Só quando é diferente do título em português. */
  originalTitle: string | null;
  year: number | null;
  posterUrl: string | null;
}

export interface MovieResponse extends MovieSummary {
  /** 0 a 10; `null` sem nota. */
  imdbRating: number | null;
  /** 0 a 100 (%); `null` sem nota. */
  rottenTomatoes: number | null;
}

export interface MovieSearchResponse {
  /** Catálogo de exemplo (modo DEV sem as chaves): os filmes são inventados. */
  sample: boolean;
  results: MovieSummary[];
}

/** O navegador busca a imagem direto no TMDB, na largura de 342 px. */
const POSTERS = 'https://image.tmdb.org/t/p/w342';

export function toMovieSummary(movie: CatalogMovie): MovieSummary {
  const { tmdbId, title, originalTitle, releasedOn, posterPath } = movie;
  return {
    tmdbId,
    title,
    originalTitle:
      originalTitle && originalTitle !== title ? originalTitle : null,
    year: releasedOn ? Number(releasedOn.slice(0, 4)) : null,
    posterUrl: posterPath && POSTERS + posterPath,
  };
}

export function toMovieResponse(movie: Movie): MovieResponse {
  const { imdbRating, rottenTomatoes } = movie;
  return { ...toMovieSummary(movie), imdbRating, rottenTomatoes };
}
