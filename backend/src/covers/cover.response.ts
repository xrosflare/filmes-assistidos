import { posterAt } from '../movies/movie.response.js';

/** Uma capa em duas larguras: o navegador escolhe pela tela. */
export interface CoverResponse {
  /** 342 px */
  small: string;
  /** 780 px */
  large: string;
}

/** A capa de cada seção no menu. `null`: não há, ou não deu para saber agora. */
export interface CoversResponse {
  movies: CoverResponse | null;
  anime: CoverResponse | null;
}

export const toCoverResponse = (
  posterPath: string | null,
): CoverResponse | null =>
  posterPath
    ? { small: posterAt(posterPath, 342), large: posterAt(posterPath, 780) }
    : null;
