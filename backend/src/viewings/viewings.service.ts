import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { MoviesService } from '../movies/movies.service.js';
import { RecordingsService } from '../recordings/recordings.service.js';
import { Viewing, VIEWING_NOT_FOUND } from './viewing.entity.js';
import { toViewingResponse, type ViewingResponse } from './viewing.response.js';
import type {
  CreateViewingDto,
  ReplaceViewingDto,
} from './viewings.schemas.js';

/**
 * Os filmes que cada pessoa viu. Todo método recebe o dono e filtra por ele: o
 * registro de outra pessoa responde 404, como se não existisse.
 */
@Injectable()
export class ViewingsService {
  constructor(
    @InjectRepository(Viewing) private readonly viewings: Repository<Viewing>,
    private readonly movies: MoviesService,
    private readonly recordings: RecordingsService,
  ) {}

  /** Do mais recente ao mais antigo. */
  async findAll(userId: string): Promise<ViewingResponse[]> {
    const viewings = await this.viewings.find({
      where: { userId },
      relations: { movie: true, recordings: true },
      order: { watchedOn: 'DESC', createdAt: 'DESC' },
    });
    return viewings.map(toViewingResponse);
  }

  /** O pôster do último filme visto. Filme sem pôster não conta; sem nenhum, `null`. */
  async lastPoster(userId: string): Promise<string | null> {
    const viewing = await this.viewings.findOne({
      where: { userId, movie: { posterPath: Not(IsNull()) } },
      relations: { movie: true },
      order: { watchedOn: 'DESC', createdAt: 'DESC' },
    });
    return viewing?.movie.posterPath ?? null;
  }

  async create(
    userId: string,
    { tmdbId, watchedOn, place, platform, rating, review }: CreateViewingDto,
  ): Promise<ViewingResponse> {
    // Antes do registro: ele aponta para o filme guardado no banco.
    const movie = await this.movies.get(tmdbId);
    const viewing = await this.viewings.save(
      this.viewings.create({
        userId,
        movieId: movie.tmdbId,
        watchedOn,
        place,
        platform,
        rating,
        review,
      }),
    );
    viewing.movie = movie;
    return toViewingResponse(viewing);
  }

  async replace(
    userId: string,
    id: string,
    { watchedOn, place, platform, rating, review }: ReplaceViewingDto,
  ): Promise<ViewingResponse> {
    const { affected } = await this.viewings.update(
      { id, userId },
      { watchedOn, place, platform, rating, review },
    );
    const viewing = affected
      ? await this.viewings.findOne({
          where: { id, userId },
          relations: { movie: true, recordings: true },
        })
      : null;
    if (!viewing) throw new NotFoundException(VIEWING_NOT_FOUND);
    return toViewingResponse(viewing);
  }

  async remove(userId: string, id: string): Promise<void> {
    // Excluído o registro, o banco esquece os arquivos: anota antes, apaga depois.
    const files = await this.recordings.filesOf(userId, id);
    const { affected } = await this.viewings.delete({ id, userId });
    if (!affected) throw new NotFoundException(VIEWING_NOT_FOUND);
    await this.recordings.removeFiles(files);
  }
}
