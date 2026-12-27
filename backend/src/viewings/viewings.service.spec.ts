import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Movie } from '../movies/movie.entity.js';
import type { MoviesService } from '../movies/movies.service.js';
import type { Viewing } from './viewing.entity.js';
import { ViewingsService } from './viewings.service.js';

const USER = 'usuario-1';
const movie = {
  tmdbId: 7,
  title: 'Vingadores: Doomsday',
  originalTitle: 'Avengers: Doomsday',
  releasedOn: '2026-12-16',
  posterPath: null,
  imdbId: 'tt21357150',
  imdbRating: 8.1,
  rottenTomatoes: 92,
} as Movie;

const input = {
  watchedOn: '2026-12-26',
  place: 'cinema',
  platform: null,
  rating: 8.5,
} as const;

const viewing = {
  id: 'registro-1',
  userId: USER,
  movieId: 7,
  ...input,
  createdAt: new Date('2026-12-26T22:00:00Z'),
  movie,
} as Viewing;

const response = {
  id: 'registro-1',
  ...input,
  createdAt: '2026-12-26T22:00:00.000Z',
  movie: {
    tmdbId: 7,
    title: 'Vingadores: Doomsday',
    originalTitle: 'Avengers: Doomsday',
    year: 2026,
    posterUrl: null,
    imdbRating: 8.1,
    rottenTomatoes: 92,
  },
};

function setup() {
  const viewings = {
    find: vi.fn().mockResolvedValue([viewing]),
    findOne: vi.fn().mockResolvedValue(viewing),
    create: vi.fn((data: Partial<Viewing>) => data),
    save: vi.fn(async (data: Partial<Viewing>) => ({
      ...data,
      id: viewing.id,
      createdAt: viewing.createdAt,
    })),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const movies = { get: vi.fn().mockResolvedValue(movie) };
  const service = new ViewingsService(
    viewings as unknown as Repository<Viewing>,
    movies as unknown as MoviesService,
  );
  return { service, viewings, movies };
}

describe('ViewingsService', () => {
  it('lista só os registros da pessoa, do mais recente ao mais antigo, sem expor o dono', async () => {
    const { service, viewings } = setup();

    await expect(service.findAll(USER)).resolves.toEqual([response]);

    expect(viewings.find).toHaveBeenCalledWith({
      where: { userId: USER },
      relations: { movie: true },
      order: { watchedOn: 'DESC', createdAt: 'DESC' },
    });
  });

  it('registra o filme com as notas de fora', async () => {
    const { service, viewings } = setup();

    await expect(
      service.create(USER, { tmdbId: 7, ...input }),
    ).resolves.toEqual(response);

    expect(viewings.save).toHaveBeenCalledWith({
      userId: USER,
      movieId: 7,
      ...input,
    });
  });

  it('se o filme não existe ou o catálogo caiu, nada é gravado', async () => {
    const { service, viewings, movies } = setup();
    movies.get.mockRejectedValue(new NotFoundException());

    await expect(
      service.create(USER, { tmdbId: 7, ...input }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(viewings.save).not.toHaveBeenCalled();
  });

  it('altera só o registro da própria pessoa', async () => {
    const { service, viewings } = setup();

    await expect(service.replace(USER, viewing.id, input)).resolves.toEqual(
      response,
    );

    expect(viewings.update).toHaveBeenCalledWith(
      { id: viewing.id, userId: USER },
      input,
    );
  });

  it('registro de outra pessoa, ou que não existe, é 404', async () => {
    const { service, viewings } = setup();
    viewings.update.mockResolvedValue({ affected: 0 });
    viewings.delete.mockResolvedValue({ affected: 0 });

    await expect(service.replace(USER, 'x', input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(USER, 'x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(viewings.delete).toHaveBeenCalledWith({ id: 'x', userId: USER });
  });
});
