import { Column, Entity, PrimaryColumn } from 'typeorm';
import { numeric } from '../database/numeric.js';

/**
 * Um filme do catálogo, dividido por todos que o registraram. É uma cópia
 * temporária: os termos do TMDB não deixam guardar os dados por mais de 6 meses, e
 * as notas mudam. Quem a mantém em dia é o `MoviesService` (`isStale`).
 */
@Entity({ name: 'movies' })
export class Movie {
  /** Id no TMDB; negativo nos filmes do catálogo de exemplo. */
  @PrimaryColumn({ name: 'tmdb_id', type: 'integer' })
  tmdbId: number;

  @Column({ type: 'text' })
  title: string;

  @Column({ name: 'original_title', type: 'text' })
  originalTitle: string;

  /** Estreia (`AAAA-MM-DD`), quando se sabe. */
  @Column({ name: 'released_on', type: 'date', nullable: true })
  releasedOn: string | null;

  @Column({ name: 'poster_path', type: 'text', nullable: true })
  posterPath: string | null;

  @Column({ name: 'imdb_id', type: 'text', nullable: true })
  imdbId: string | null;

  /** 0 a 10. `null`: o IMDb ainda não tem nota, ou não deu para saber. */
  @Column({
    name: 'imdb_rating',
    type: 'numeric',
    precision: 3,
    scale: 1,
    nullable: true,
    transformer: numeric,
  })
  imdbRating: number | null;

  /** Porcentagem, 0 a 100. */
  @Column({ name: 'rotten_tomatoes', type: 'smallint', nullable: true })
  rottenTomatoes: number | null;

  /** Quando os dados vieram do TMDB. */
  @Column({ name: 'details_at', type: 'timestamptz' })
  detailsAt: Date;

  /** Quando as notas vieram do OMDb; `null` se nunca vieram. */
  @Column({ name: 'ratings_at', type: 'timestamptz', nullable: true })
  ratingsAt: Date | null;
}
