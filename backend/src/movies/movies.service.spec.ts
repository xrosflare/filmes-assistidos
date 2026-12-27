import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { MovieCatalog } from '../catalog/movie-catalog.js';
import type { Movie } from './movie.entity.js';
import { MoviesRefresher, REFRESH_BATCH } from './movies.refresher.js';
import { isStale, MoviesService } from './movies.service.js';

const NOW = new Date('2026-12-27T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000 - 1);

const details = {
  tmdbId: 7,
  title: 'Vingadores: Doomsday',
  originalTitle: 'Avengers: Doomsday',
  releasedOn: '2026-12-16',
  posterPath: '/abc.jpg',
  imdbId: 'tt21357150',
};

const stored = (changes: Partial<Movie> = {}): Movie => ({
  ...details,
  imdbRating: 8.1,
  rottenTomatoes: 92,
  detailsAt: NOW,
  ratingsAt: NOW,
  ...changes,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('isStale', () => {
  const old = '2019-01-01';

  it.each<[string, Partial<Movie>, boolean]>([
    ['acabou de buscar', {}, false],
    ['notas de 6 dias', { ratingsAt: daysAgo(6) }, false],
    ['notas de 7 dias', { ratingsAt: daysAgo(7) }, true],
    ['dados de 29 dias', { detailsAt: daysAgo(29) }, false],
    ['dados de 30 dias', { detailsAt: daysAgo(30) }, true],
    ['as notas nunca vieram', { ratingsAt: null }, true],
    [
      'filme novo sem uma das notas, ontem',
      { rottenTomatoes: null, ratingsAt: daysAgo(1) },
      true,
    ],
    [
      'filme antigo sem uma das notas, ontem',
      { rottenTomatoes: null, ratingsAt: daysAgo(1), releasedOn: old },
      false,
    ],
    [
      'filme novo ainda fora do IMDb, ontem',
      { imdbId: null, ratingsAt: null, detailsAt: daysAgo(1) },
      true,
    ],
    [
      'filme antigo fora do IMDb, ontem',
      {
        imdbId: null,
        ratingsAt: null,
        detailsAt: daysAgo(1),
        releasedOn: old,
      },
      false,
    ],
    [
      'filme sem data de estreia e sem notas, ontem',
      { releasedOn: null, imdbRating: null, ratingsAt: daysAgo(1) },
      true,
    ],
  ])('%s: %j → %s', (_name, changes, expected) => {
    expect(isStale(stored(changes), NOW)).toBe(expected);
  });
});

function setup(known: Movie | null) {
  const repository = {
    findOneBy: vi.fn().mockResolvedValue(known),
    upsert: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue(undefined),
  };
  const catalog = {
    sample: false,
    search: vi.fn(),
    details: vi.fn().mockResolvedValue(details),
    ratings: vi.fn().mockResolvedValue({ imdb: 8.3, rottenTomatoes: 90 }),
  };
  const service = new MoviesService(
    repository as unknown as Repository<Movie>,
    catalog as unknown as MovieCatalog,
  );
  return { service, repository, catalog };
}

describe('MoviesService.get', () => {
  it('filme novo: busca os dados e as notas, e guarda', async () => {
    const { service, repository } = setup(null);

    const movie = await service.get(7);

    expect(movie).toEqual({
      ...details,
      imdbRating: 8.3,
      rottenTomatoes: 90,
      detailsAt: NOW,
      ratingsAt: NOW,
    });
    expect(repository.upsert).toHaveBeenCalledExactlyOnceWith(movie, [
      'tmdbId',
    ]);
  });

  it('filme em dia: não chama ninguém', async () => {
    const { service, catalog, repository } = setup(stored());

    await expect(service.get(7)).resolves.toEqual(stored());

    expect(catalog.details).not.toHaveBeenCalled();
    expect(catalog.ratings).not.toHaveBeenCalled();
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('só as notas venceram: busca só elas', async () => {
    const { service, catalog } = setup(stored({ ratingsAt: daysAgo(8) }));

    await expect(service.get(7)).resolves.toMatchObject({ imdbRating: 8.3 });

    expect(catalog.details).not.toHaveBeenCalled();
  });

  it('OMDb fora do ar: o filme vale sem as notas, e elas ficam para depois', async () => {
    const { service, catalog } = setup(null);
    catalog.ratings.mockRejectedValue(new Error('o OMDb não respondeu'));

    await expect(service.get(7)).resolves.toMatchObject({
      title: details.title,
      imdbRating: null,
      rottenTomatoes: null,
      ratingsAt: null,
    });
  });

  it('OMDb fora do ar: as notas que já tinha continuam', async () => {
    const old = stored({ ratingsAt: daysAgo(8) });
    const { service, catalog } = setup(old);
    catalog.ratings.mockRejectedValue(new Error('o OMDb não respondeu'));

    await expect(service.get(7)).resolves.toEqual(old);
  });

  it('TMDB fora do ar: a cópia velha serve; sem cópia, o erro sobe', async () => {
    const old = stored({ detailsAt: daysAgo(40) });
    const known = setup(old);
    known.catalog.details.mockRejectedValue(new Error('503'));
    await expect(known.service.get(7)).resolves.toEqual(old);

    const unknown = setup(null);
    unknown.catalog.details.mockRejectedValue(new Error('503'));
    await expect(unknown.service.get(7)).rejects.toThrow('503');
  });

  it('filme que não existe: 404; o que saiu do TMDB continua com a cópia', async () => {
    const unknown = setup(null);
    unknown.catalog.details.mockResolvedValue(null);
    await expect(unknown.service.get(7)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const old = stored({ detailsAt: daysAgo(40) });
    const known = setup(old);
    known.catalog.details.mockResolvedValue(null);
    await expect(known.service.get(7)).resolves.toEqual(old);
  });
});

describe('MoviesRefresher', () => {
  function setupRefresher(movies: Movie[]) {
    const base = setup(null);
    const query = {
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(movies),
    };
    const repository = {
      ...base.repository,
      createQueryBuilder: vi.fn(() => query),
    };
    const refresher = new MoviesRefresher(
      repository as unknown as Repository<Movie>,
      base.service,
    );
    return { ...base, repository, refresher };
  }

  const stale = (tmdbId: number) => stored({ tmdbId, ratingsAt: daysAgo(8) });

  it('atualiza só o que venceu', async () => {
    const { refresher, repository, catalog } = setupRefresher([
      stored({ tmdbId: 1 }),
      stale(2),
    ]);

    await refresher.run();

    expect(catalog.ratings).toHaveBeenCalledOnce();
    expect(repository.upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ tmdbId: 2, imdbRating: 8.3 }),
      ['tmdbId'],
    );
  });

  it('para no primeiro que falhar, para não gastar o limite do dia', async () => {
    const { refresher, catalog } = setupRefresher([stale(1), stale(2)]);
    catalog.ratings.mockRejectedValue(new Error('limite do dia'));

    await refresher.run();

    expect(catalog.ratings).toHaveBeenCalledOnce();
  });

  it(`atualiza no máximo ${REFRESH_BATCH} por rodada`, async () => {
    const { refresher, catalog } = setupRefresher(
      Array.from({ length: REFRESH_BATCH + 5 }, (_, index) => stale(index + 1)),
    );

    await refresher.run();

    expect(catalog.ratings).toHaveBeenCalledTimes(REFRESH_BATCH);
  });

  it('com o catálogo de exemplo, não há o que atualizar', async () => {
    const { refresher, repository, catalog } = setupRefresher([stale(1)]);
    catalog.sample = true;

    await refresher.run();

    expect(repository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('nunca rejeita: um banco fora do ar vira só uma linha no log', async () => {
    const { refresher, repository } = setupRefresher([]);
    repository.query.mockRejectedValue(new Error('banco fora do ar'));

    await expect(refresher.run()).resolves.toBeUndefined();
  });
});
