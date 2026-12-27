import {
  toMovieResponse,
  type MovieResponse,
} from '../movies/movie.response.js';
import type { Place, Viewing } from './viewing.entity.js';

export interface ViewingResponse {
  id: string;
  /** `AAAA-MM-DD` */
  watchedOn: string;
  place: Place;
  platform: string | null;
  /** Nota da pessoa, 0 a 10. */
  rating: number;
  /** Desempata dois registros do mesmo dia. */
  createdAt: string;
  movie: MovieResponse;
}

export function toViewingResponse(viewing: Viewing): ViewingResponse {
  const { id, watchedOn, place, platform, rating, createdAt, movie } = viewing;
  return {
    id,
    watchedOn,
    place,
    platform,
    rating,
    createdAt: createdAt.toISOString(),
    movie: toMovieResponse(movie),
  };
}
