import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Movie } from './movie.entity.js';
import { isStale, MoviesService } from './movies.service.js';

const EVERY_MS = 60 * 60_000;

/** Por rodada: o plano gratuito do OMDb tem limite de consultas por dia. */
export const REFRESH_BATCH = 30;

/**
 * Mantém em dia os filmes que alguém registrou, sem ninguém esperar por isso: ao
 * subir a API e de hora em hora. Quem liga é o `main.ts`; nos testes fica parado,
 * para não mexer nos filmes de quem desenvolve.
 */
@Injectable()
export class MoviesRefresher implements OnModuleDestroy {
  private readonly logger = new Logger(MoviesRefresher.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Movie) private readonly movies: Repository<Movie>,
    private readonly service: MoviesService,
  ) {}

  start(): void {
    void this.run();
    this.timer = setInterval(() => void this.run(), EVERY_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Nunca rejeita: roda solto, sem ninguém para tratar o erro. */
  async run(): Promise<void> {
    try {
      await this.removeUnused();
      await this.refresh();
    } catch (error) {
      this.logger.error(`Filmes não atualizados: ${(error as Error).message}`);
    }
  }

  /** Filme consultado e não registrado por ninguém: sai depois de um dia. */
  private async removeUnused(): Promise<void> {
    await this.movies.query(
      `DELETE FROM movies WHERE details_at < now() - interval '1 day'
       AND NOT EXISTS (SELECT 1 FROM viewings WHERE viewings.movie_id = movies.tmdb_id)`,
    );
  }

  private async refresh(): Promise<void> {
    if (this.service.sample) return;
    const now = new Date();
    const registered = await this.movies
      .createQueryBuilder('movie')
      // Os negativos são do catálogo de exemplo: não existem no de verdade.
      .where('movie.tmdbId > 0')
      .andWhere(
        'EXISTS (SELECT 1 FROM viewings WHERE viewings.movie_id = movie.tmdbId)',
      )
      .getMany();
    const stale = registered
      .filter((movie) => isStale(movie, now))
      .slice(0, REFRESH_BATCH);
    for (const movie of stale) {
      const { complete } = await this.service.update(movie.tmdbId, movie);
      // Site fora do ar ou limite do dia: insistir nos outros só gastaria consulta.
      if (!complete) return;
    }
  }
}
