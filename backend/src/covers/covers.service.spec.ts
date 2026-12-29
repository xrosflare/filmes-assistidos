import { ServiceUnavailableException } from '@nestjs/common';
import type { MovieCatalog } from '../catalog/movie-catalog.js';
import type { ViewingsService } from '../viewings/viewings.service.js';
import { CoversService } from './covers.service.js';
import { DEFAULT_ANIME, DEFAULT_MOVIE } from './default-covers.js';

const cover = (name: string) => ({
  small: `https://image.tmdb.org/t/p/w342/${name}.jpg`,
  large: `https://image.tmdb.org/t/p/w780/${name}.jpg`,
});

const DAY_MS = 86_400_000;
const POSTERS = new Map([
  [DEFAULT_MOVIE, '/filme.jpg'],
  [DEFAULT_ANIME, '/anime.jpg'],
]);

function setup(lastPoster: string | null = null) {
  const viewings = { lastPoster: vi.fn().mockResolvedValue(lastPoster) };
  const details = vi.fn((tmdbId: number) =>
    Promise.resolve({ posterPath: POSTERS.get(tmdbId) } as object | null),
  );
  const service = new CoversService(
    viewings as unknown as ViewingsService,
    { details } as unknown as MovieCatalog,
  );
  return { service, viewings, details };
}

describe('CoversService', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-28T12:00:00Z'),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa a capa do último filme que a pessoa viu, sem consultar a padrão', async () => {
    const { service, viewings, details } = setup('/visto.jpg');

    expect(await service.findAll('usuario-1')).toEqual({
      movies: cover('visto'),
      anime: cover('anime'),
    });
    expect(viewings.lastPoster).toHaveBeenCalledWith('usuario-1');
    expect(details).toHaveBeenCalledExactlyOnceWith(DEFAULT_ANIME);
  });

  it('quem ainda não viu nada recebe as capas padrão', async () => {
    const { service } = setup();

    expect(await service.findAll('usuario-1')).toEqual({
      movies: cover('filme'),
      anime: cover('anime'),
    });
  });

  it('consulta as padrão uma vez por dia, não a cada visita', async () => {
    const { service, details } = setup();
    await service.findAll('usuario-1');
    await service.findAll('usuario-2');
    expect(details).toHaveBeenCalledTimes(2);

    vi.setSystemTime(Date.now() + DAY_MS);
    await service.findAll('usuario-1');
    expect(details).toHaveBeenCalledTimes(4);
  });

  it('com o catálogo fora do ar, responde sem capa e tenta de novo na próxima', async () => {
    const { service, details } = setup();
    const down = new ServiceUnavailableException();
    details.mockRejectedValueOnce(down).mockRejectedValueOnce(down);

    expect(await service.findAll('usuario-1')).toEqual({
      movies: null,
      anime: null,
    });
    expect(await service.findAll('usuario-1')).toEqual({
      movies: cover('filme'),
      anime: cover('anime'),
    });
  });

  it('se o catálogo cair depois, a capa de ontem continua', async () => {
    const { service, details } = setup();
    await service.findAll('usuario-1');

    vi.setSystemTime(Date.now() + DAY_MS);
    details.mockRejectedValue(new ServiceUnavailableException());
    expect(await service.findAll('usuario-1')).toEqual({
      movies: cover('filme'),
      anime: cover('anime'),
    });
  });

  it('no catálogo de exemplo, sem esses filmes, não há capa', async () => {
    const { service, details } = setup();
    details.mockResolvedValue(null);

    expect(await service.findAll('usuario-1')).toEqual({
      movies: null,
      anime: null,
    });
  });
});
