import { Controller, Get, Param, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  toMovieResponse,
  toMovieSummary,
  type MovieResponse,
  type MovieSearchResponse,
} from './movie.response.js';
import {
  searchQuerySchema,
  tmdbIdParam,
  type SearchQuery,
} from './movies.schemas.js';
import { MoviesService } from './movies.service.js';

/** O catálogo, igual para todos: quem viu o quê fica em `/viewings`. */
@Can.Anyone()
@Controller('movies')
export class MoviesController {
  constructor(private readonly movies: MoviesService) {}

  @Get('search')
  async search(
    @Query({ schema: searchQuerySchema }) { query }: SearchQuery,
  ): Promise<MovieSearchResponse> {
    const results = await this.movies.search(query);
    return { sample: this.movies.sample, results: results.map(toMovieSummary) };
  }

  /** O filme com as notas do IMDb e do Rotten Tomatoes. */
  @Get(':tmdbId')
  async findOne(
    @Param('tmdbId', { schema: tmdbIdParam }) tmdbId: number,
  ): Promise<MovieResponse> {
    return toMovieResponse(await this.movies.get(tmdbId));
  }
}
