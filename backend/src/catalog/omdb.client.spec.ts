import { OmdbClient } from './omdb.client.js';

const FOUND = {
  Response: 'True',
  imdbRating: '8.4',
  Ratings: [
    { Source: 'Internet Movie Database', Value: '8.4/10' },
    { Source: 'Rotten Tomatoes', Value: '94%' },
    { Source: 'Metacritic', Value: '78/100' },
  ],
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

function setup(answer: () => Response | Promise<Response>) {
  const send = vi.fn<typeof fetch>(async () => answer());
  return { client: new OmdbClient('chave-secreta', send), send };
}

describe('OmdbClient', () => {
  it('lê a nota do IMDb e a porcentagem do Rotten Tomatoes', async () => {
    const { client, send } = setup(() => json(200, FOUND));

    await expect(client.ratings('tt4154796')).resolves.toEqual({
      imdb: 8.4,
      rottenTomatoes: 94,
    });
    const url = new URL(send.mock.calls[0][0] as string);
    expect(url.origin).toBe('https://www.omdbapi.com');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      i: 'tt4154796',
      apikey: 'chave-secreta',
    });
  });

  it.each([
    [
      { imdbRating: 'N/A', Ratings: [] },
      { imdb: null, rottenTomatoes: null },
    ],
    [
      { imdbRating: undefined, Ratings: undefined },
      { imdb: null, rottenTomatoes: null },
    ],
    [
      { Ratings: [{ Source: 'Rotten Tomatoes', Value: '0%' }] },
      { imdb: 8.4, rottenTomatoes: 0 },
    ],
    [
      {
        imdbRating: '84',
        Ratings: [{ Source: 'Rotten Tomatoes', Value: '940%' }],
      },
      { imdb: null, rottenTomatoes: null },
    ],
  ])('%j dá %j', async (changes, expected) => {
    const { client } = setup(() => json(200, { ...FOUND, ...changes }));
    await expect(client.ratings('tt1')).resolves.toEqual(expected);
  });

  it('uma falha de conexão não deixa o filme sem nota: a segunda tentativa vale', async () => {
    const { client, send } = setup(() => json(200, FOUND));
    send.mockRejectedValueOnce(new TypeError('fetch failed'));

    await expect(client.ratings('tt4154796')).resolves.toMatchObject({
      imdb: 8.4,
    });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['chave recusada ou limite do dia', () => json(401, { Response: 'False' })],
    ['filme que ele não conhece', () => json(200, { Response: 'False' })],
    ['erro deles', () => json(500, {})],
    ['resposta que não é JSON', () => new Response('<html>')],
    [
      'sem conexão',
      () => Promise.reject(new TypeError('https://…?apikey=chave-secreta')),
    ],
  ])('%s: rejeita, sem mostrar a chave no motivo', async (_name, answer) => {
    const { client } = setup(answer);

    const reason = await client.ratings('tt1').catch((error: Error) => error);

    expect(reason).toBeInstanceOf(Error);
    expect((reason as Error).message).not.toContain('chave-secreta');
  });
});
