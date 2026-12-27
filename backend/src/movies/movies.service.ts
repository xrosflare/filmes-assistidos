import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MovieCatalog, type CatalogMovie } from '../catalog/movie-catalog.js';
import { Movie } from './movie.entity.js';

export const MOVIE_NOT_FOUND = 'Filme não encontrado';

const DAY_MS = 86_400_000;

/** O TMDB só deixa guardar os dados por 6 meses: um mês dá folga de sobra. */
export const DETAILS_MAX_DAYS = 30;
export const RATINGS_MAX_DAYS = 7;
/** Filme recente ainda sem nota: ela pode aparecer a qualquer momento. */
export const MISSING_MAX_DAYS = 1;
const RECENT_DAYS = 365;

const olderThan = (date: Date, days: number, now: Date) =>
  now.getTime() - date.getTime() > days * DAY_MS;

function isRecent({ releasedOn }: Movie, now: Date): boolean {
  return !releasedOn || !olderThan(new Date(releasedOn), RECENT_DAYS, now);
}

function detailsAreStale(movie: Movie, now: Date): boolean {
  // Sem o id do IMDb não há notas; num filme novo, ele ainda deve aparecer.
  const waiting = !movie.imdbId && isRecent(movie, now);
  return olderThan(
    movie.detailsAt,
    waiting ? MISSING_MAX_DAYS : DETAILS_MAX_DAYS,
    now,
  );
}

function ratingsAreStale(movie: Movie, now: Date): boolean {
  if (!movie.imdbId) return false;
  if (!movie.ratingsAt) return true;
  const missing = movie.imdbRating === null || movie.rottenTomatoes === null;
  const waiting = missing && isRecent(movie, now);
  return olderThan(
    movie.ratingsAt,
    waiting ? MISSING_MAX_DAYS : RATINGS_MAX_DAYS,
    now,
  );
}

/** Se a cópia guardada precisa ser buscada de novo. */
export const isStale = (movie: Movie, now: Date): boolean =>
  detailsAreStale(movie, now) || ratingsAreStale(movie, now);

/** Os filmes do catálogo e a cópia deles no banco. */
@Injectable()
export class MoviesService {
  private readonly logger = new Logger(MoviesService.name);

  constructor(
    @InjectRepository(Movie) private readonly movies: Repository<Movie>,
    private readonly catalog: MovieCatalog,
  ) {}

  get sample(): boolean {
    return this.catalog.sample;
  }

  search(query: string): Promise<CatalogMovie[]> {
    return this.catalog.search(query);
  }

  /**
   * O filme com as notas, do banco ou, se faltar ou estiver velho, do catálogo.
   * Com o catálogo fora do ar, a cópia velha serve; sem cópia, lança 503.
   */
  async get(tmdbId: number): Promise<Movie> {
    const known = await this.movies.findOneBy({ tmdbId });
    if (known && !isStale(known, new Date())) return known;
    let fresh: Movie | null;
    try {
      ({ movie: fresh } = await this.update(tmdbId, known));
    } catch (error) {
      if (known) return known;
      throw error;
    }
    const movie = fresh ?? known;
    if (!movie) throw new NotFoundException(MOVIE_NOT_FOUND);
    return movie;
  }

  /**
   * Busca o que venceu e grava. `complete` é falso quando as notas não vieram: o
   * filme vale assim mesmo, com as que já tinha.
   */
  async update(
    tmdbId: number,
    known: Movie | null,
  ): Promise<{ movie: Movie | null; complete: boolean }> {
    const now = new Date();
    let movie = known;
    if (!movie || detailsAreStale(movie, now)) {
      const details = await this.catalog.details(tmdbId);
      if (!details) return { movie: null, complete: true };
      const blank = { imdbRating: null, rottenTomatoes: null, ratingsAt: null };
      movie = Object.assign(new Movie(), blank, known, {
        ...details,
        detailsAt: now,
      });
    }

    let complete = true;
    if (movie.imdbId && ratingsAreStale(movie, now)) {
      try {
        const { imdb, rottenTomatoes } = await this.catalog.ratings(
          movie.imdbId,
        );
        movie = Object.assign(new Movie(), movie, {
          imdbRating: imdb,
          rottenTomatoes,
          ratingsAt: now,
        });
      } catch (error) {
        complete = false;
        this.logger.warn(`Notas não atualizadas: ${(error as Error).message}`);
      }
    }
    // Uma cópia: o `upsert` escreve no objeto que recebe.
    await this.movies.upsert(Object.assign(new Movie(), movie), ['tmdbId']);
    return { movie, complete };
  }
}
