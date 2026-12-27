import { chooseCatalog } from './catalog.module.js';
import { OnlineCatalog } from './online-catalog.js';
import { SAMPLE_MOVIES, SampleCatalog } from './sample-catalog.js';

describe('chooseCatalog', () => {
  it('com as duas chaves, usa o catálogo de verdade', () => {
    const catalog = chooseCatalog(
      { TMDB_TOKEN: 'a', OMDB_API_KEY: 'b' },
      vi.fn(),
    );

    expect(catalog).toBeInstanceOf(OnlineCatalog);
    expect(catalog.sample).toBe(false);
  });

  it.each([{}, { TMDB_TOKEN: 'a' }, { OMDB_API_KEY: 'b' }])(
    'só com %j, usa o de exemplo',
    (env) => {
      const catalog = chooseCatalog(env, vi.fn());

      expect(catalog).toBeInstanceOf(SampleCatalog);
      expect(catalog.sample).toBe(true);
    },
  );
});

describe('SampleCatalog', () => {
  const catalog = new SampleCatalog();
  const titles = async (query: string) =>
    (await catalog.search(query)).map((movie) => movie.title);

  it('acha por qualquer parte do nome, sem ligar para acento e maiúscula', async () => {
    await expect(titles('TREM')).resolves.toEqual([
      'O Último Trem para Marte',
      'Trem das Onze e Quinze',
    ]);
    await expect(titles('marte ultimo')).resolves.toHaveLength(1);
    await expect(titles('glass')).resolves.toEqual(['O Farol de Vidro']);
    await expect(titles('vingadores')).resolves.toEqual([]);
  });

  it('todos têm id negativo e próprio: nunca se misturam com os do TMDB', () => {
    const ids = SAMPLE_MOVIES.map((movie) => movie.tmdbId);

    expect(ids.every((id) => id < 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('dá os dados e as notas de cada um', async () => {
    const movie = await catalog.details(-1);

    expect(movie).toMatchObject({ title: 'O Último Trem para Marte' });
    await expect(catalog.ratings(movie!.imdbId!)).resolves.toEqual({
      imdb: 8.1,
      rottenTomatoes: 92,
    });
    await expect(catalog.details(299534)).resolves.toBeNull();
  });
});
