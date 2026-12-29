import { Injectable } from '@nestjs/common';
import { MovieCatalog } from '../catalog/movie-catalog.js';
import { ViewingsService } from '../viewings/viewings.service.js';
import { toCoverResponse, type CoversResponse } from './cover.response.js';
import { DEFAULT_ANIME, DEFAULT_MOVIE } from './default-covers.js';

/** As capas padrão quase nunca mudam: uma consulta por dia basta. */
const DEFAULTS_MAX_MS = 86_400_000;

/** As capas do menu inicial. */
@Injectable()
export class CoversService {
  /** Só na memória: as padrão não são filmes que alguém registrou. */
  private readonly defaults = new Map<
    number,
    { posterPath: string | null; at: number }
  >();

  constructor(
    private readonly viewings: ViewingsService,
    private readonly catalog: MovieCatalog,
  ) {}

  async findAll(userId: string): Promise<CoversResponse> {
    const [movies, anime] = await Promise.all([
      this.viewings
        .lastPoster(userId)
        .then((path) => path ?? this.defaultPoster(DEFAULT_MOVIE)),
      // Ainda não há registro de anime: a capa é sempre a padrão.
      this.defaultPoster(DEFAULT_ANIME),
    ]);
    return { movies: toCoverResponse(movies), anime: toCoverResponse(anime) };
  }

  /** Nunca rejeita: a capa é enfeite, e o menu funciona sem ela. */
  private async defaultPoster(tmdbId: number): Promise<string | null> {
    const known = this.defaults.get(tmdbId);
    if (known && Date.now() - known.at < DEFAULTS_MAX_MS) {
      return known.posterPath;
    }
    try {
      const movie = await this.catalog.details(tmdbId);
      const posterPath = movie?.posterPath ?? null;
      this.defaults.set(tmdbId, { posterPath, at: Date.now() });
      return posterPath;
    } catch {
      // O catálogo já registrou o motivo no log. Serve a de ontem, se houver.
      return known?.posterPath ?? null;
    }
  }
}
