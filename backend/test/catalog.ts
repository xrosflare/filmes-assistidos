import { DEFAULT_ANIME, DEFAULT_MOVIE } from '../src/covers/default-covers.js';

/** O que o vitest.config.e2e.ts põe no ambiente: o e2e nunca sai para a internet. */
export const CATALOG_ENV = {
  TMDB_TOKEN: 'token-do-e2e',
  OMDB_API_KEY: 'chave-do-e2e',
} as const;

/** Longe dos ids de verdade: o banco local tem os filmes de quem desenvolve. */
const FIRST_ID = 2_000_000_000;

/** Filmes que só existem no e2e. */
export const DOOMSDAY = FIRST_ID + 1;
export const UNRATED = FIRST_ID + 2;
export const E2E_MOVIES = [DOOMSDAY, UNRATED];

/** Pôsteres das capas padrão do menu. A API não guarda esses filmes no banco. */
const DEFAULT_COVERS = new Map([
  [DEFAULT_MOVIE, '/filme-padrao.jpg'],
  [DEFAULT_ANIME, '/anime-padrao.jpg'],
]);

const MOVIES = [
  {
    id: DOOMSDAY,
    title: 'Vingadores: Doomsday (e2e)',
    original_title: 'Avengers: Doomsday (e2e)',
    release_date: '2026-12-16',
    poster_path: '/e2e.jpg',
    imdb_id: 'tt9000001',
  },
  {
    id: UNRATED,
    title: 'Filme Sem Nota (e2e)',
    original_title: 'Filme Sem Nota (e2e)',
    release_date: '',
    poster_path: null,
    imdb_id: '',
  },
];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

/** O TMDB e o OMDb, em memória. */
export class FakeCatalog {
  /** Os dois sites fora do ar. */
  down = false;

  readonly fetch: typeof fetch = async (input) => {
    if (this.down) throw new TypeError('fetch failed');
    const url = new URL(input as string);
    if (url.hostname === 'www.omdbapi.com') return this.omdb(url);
    if (url.hostname === 'api.themoviedb.org') return this.tmdb(url);
    throw new Error(`Chamada inesperada: ${url.origin}`);
  };

  private tmdb(url: URL): Response {
    const id = /^\/3\/movie\/(\d+)$/.exec(url.pathname)?.[1];
    if (id) {
      const poster = DEFAULT_COVERS.get(Number(id));
      const movie = poster
        ? { ...MOVIES[0], id: Number(id), poster_path: poster }
        : MOVIES.find((item) => item.id === Number(id));
      return movie ? json(200, movie) : json(404, {});
    }
    const query = url.searchParams.get('query')!.toLowerCase();
    return json(200, {
      results: MOVIES.filter(({ title }) =>
        title.toLowerCase().includes(query),
      ),
    });
  }

  private omdb(url: URL): Response {
    if (url.searchParams.get('i') !== 'tt9000001') {
      return json(200, { Response: 'False' });
    }
    return json(200, {
      Response: 'True',
      imdbRating: '8.1',
      Ratings: [{ Source: 'Rotten Tomatoes', Value: '92%' }],
    });
  }
}
