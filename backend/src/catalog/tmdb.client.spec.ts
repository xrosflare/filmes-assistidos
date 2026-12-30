import { ServiceUnavailableException } from '@nestjs/common';
import { SEARCH_LIMIT, TmdbClient } from './tmdb.client.js';

const DOOMSDAY = {
  id: 1003596,
  title: 'Vingadores: Doomsday',
  original_title: 'Avengers: Doomsday',
  release_date: '2026-12-16',
  poster_path: '/abc-1_2.jpg',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

function setup(answer: () => Response | Promise<Response>) {
  const send = vi.fn<typeof fetch>(async () => answer());
  return { client: new TmdbClient('token-secreto', send), send };
}

describe('TmdbClient', () => {
  it('busca em português, sem conteúdo adulto, com a chave no cabeçalho', async () => {
    const { client, send } = setup(() => json(200, { results: [DOOMSDAY] }));

    await expect(client.search('vingadores doomsday')).resolves.toEqual([
      {
        tmdbId: 1003596,
        title: 'Vingadores: Doomsday',
        originalTitle: 'Avengers: Doomsday',
        releasedOn: '2026-12-16',
        posterPath: '/abc-1_2.jpg',
      },
    ]);

    const [address, init] = send.mock.calls[0];
    const url = new URL(address as string);
    expect(url.origin + url.pathname).toBe(
      'https://api.themoviedb.org/3/search/movie',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      language: 'pt-BR',
      query: 'vingadores doomsday',
      include_adult: 'false',
    });
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer token-secreto',
    );
  });

  it('aceita filme sem data nem pôster, e pula o que vier quebrado', async () => {
    const { client } = setup(() =>
      json(200, {
        results: [
          { ...DOOMSDAY, id: 1, release_date: '', poster_path: null },
          { id: 'x', title: '' },
          { ...DOOMSDAY, id: 2, poster_path: '//site.exemplo.com/a.jpg' },
        ],
      }),
    );

    await expect(client.search('ab')).resolves.toMatchObject([
      { tmdbId: 1, releasedOn: null, posterPath: null },
      { tmdbId: 2, posterPath: null },
    ]);
  });

  it(`mostra no máximo ${SEARCH_LIMIT} filmes`, async () => {
    const results = Array.from({ length: 20 }, (_, index) => ({
      ...DOOMSDAY,
      id: index + 1,
    }));
    const { client } = setup(() => json(200, { results }));

    await expect(client.search('ab')).resolves.toHaveLength(SEARCH_LIMIT);
  });

  it('traz o id do IMDb, que leva às notas', async () => {
    const { client, send } = setup(() =>
      json(200, { ...DOOMSDAY, imdb_id: 'tt21357150' }),
    );

    await expect(client.details(1003596)).resolves.toMatchObject({
      tmdbId: 1003596,
      imdbId: 'tt21357150',
    });
    expect(send.mock.calls[0][0]).toBe(
      'https://api.themoviedb.org/3/movie/1003596?language=pt-BR',
    );
  });

  it.each([null, '', undefined, 'nm001'])(
    'id do IMDb %j vira "ainda não tem"',
    async (imdb_id) => {
      const { client } = setup(() => json(200, { ...DOOMSDAY, imdb_id }));
      await expect(client.details(1)).resolves.toMatchObject({ imdbId: null });
    },
  );

  it('uma falha de conexão não chega a quem busca: a segunda tentativa vale', async () => {
    const { client, send } = setup(() => json(200, { results: [DOOMSDAY] }));
    send.mockRejectedValueOnce(new TypeError('fetch failed'));

    await expect(client.search('vingadores')).resolves.toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('filme que não existe é null, e o de exemplo nem é procurado', async () => {
    const { client, send } = setup(() => json(404, {}));

    await expect(client.details(5)).resolves.toBeNull();
    await expect(client.details(-5)).resolves.toBeNull();
    expect(send).toHaveBeenCalledOnce();
  });

  it.each([
    ['chave recusada', () => json(401, {})],
    ['limite de uso', () => json(429, {})],
    ['erro deles', () => json(500, {})],
    ['resposta que não é JSON', () => new Response('<html>')],
    ['sem conexão', () => Promise.reject(new TypeError('fetch failed'))],
  ])('%s: lança 503', async (_name, answer) => {
    const { client } = setup(answer);

    await expect(client.search('ab')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(client.details(1)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
