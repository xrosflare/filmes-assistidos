/**
 * Busca de filmes e registros contra o PostgreSQL do .env. Requer o banco rodando
 * (`npm run db:up` na raiz). Cria pessoas e filmes próprios e os apaga no fim: os
 * de quem desenvolve ficam como estavam.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { CoversResponse } from '../src/covers/cover.response.js';
import type { MovieSearchResponse } from '../src/movies/movie.response.js';
import type { ViewingResponse } from '../src/viewings/viewing.response.js';
import {
  createApp,
  newPerson,
  removeMovies,
  removePeople,
  signInAs,
  type Session,
} from './app.js';
import { DOOMSDAY, E2E_MOVIES, UNRATED, type FakeCatalog } from './catalog.js';

const input = {
  tmdbId: DOOMSDAY,
  watchedOn: '2026-12-20',
  place: 'streaming',
  platform: 'Disney+',
  rating: 8.5,
};

describe('Filmes assistidos (e2e)', () => {
  let app: NestExpressApplication;
  let catalog: FakeCatalog;
  let ana: Session;
  let bruno: Session;

  /** Requisição já com o cookie da sessão. */
  const as = (
    session: Session,
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
  ) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set('Cookie', session.cookie);

  const register = async (
    session: Session,
    changes: object = {},
  ): Promise<ViewingResponse> => {
    const response = await as(session, 'post', '/viewings')
      .send({ ...input, ...changes })
      .expect(201);
    return response.body as ViewingResponse;
  };

  const listOf = async (session: Session) =>
    (await as(session, 'get', '/viewings').expect(200))
      .body as ViewingResponse[];

  beforeAll(async () => {
    const started = await createApp();
    ({ app, catalog } = started);
    ana = await signInAs(app, started.central, newPerson('Ana'));
    bruno = await signInAs(app, started.central, newPerson('Bruno'));
  });

  afterEach(async () => {
    catalog.down = false;
    await app
      .get(DataSource)
      .query('DELETE FROM viewings WHERE user_id = ANY($1)', [
        [ana.person.id, bruno.person.id],
      ]);
    await removeMovies(app, E2E_MOVIES);
  });

  afterAll(async () => {
    await removePeople(app, ana.person, bruno.person);
    await app.close();
  });

  describe('catálogo', () => {
    it('acha o filme pelo nome em português', async () => {
      const response = await as(ana, 'get', '/movies/search')
        .query({ query: 'vingadores' })
        .expect(200);

      expect(response.body).toEqual({
        sample: false,
        results: [
          {
            tmdbId: DOOMSDAY,
            title: 'Vingadores: Doomsday (e2e)',
            originalTitle: 'Avengers: Doomsday (e2e)',
            year: 2026,
            posterUrl: 'https://image.tmdb.org/t/p/w342/e2e.jpg',
          },
        ],
      } satisfies MovieSearchResponse);
    });

    it('traz as notas do IMDb e do Rotten Tomatoes', async () => {
      const rated = await as(ana, 'get', `/movies/${DOOMSDAY}`).expect(200);
      expect(rated.body).toMatchObject({ imdbRating: 8.1, rottenTomatoes: 92 });

      const unrated = await as(ana, 'get', `/movies/${UNRATED}`).expect(200);
      expect(unrated.body).toMatchObject({
        imdbRating: null,
        rottenTomatoes: null,
      });
    });

    it('recusa busca curta (400), filme inválido (400) e inexistente (404)', async () => {
      await as(ana, 'get', '/movies/search').query({ query: 'a' }).expect(400);
      await as(ana, 'get', '/movies/search').expect(400);
      await as(ana, 'get', '/movies/abc').expect(400);
      await as(ana, 'get', '/movies/1999999999').expect(404);
    });

    it('com os sites fora do ar, a busca responde 503 e o filme já guardado continua', async () => {
      await as(ana, 'get', `/movies/${DOOMSDAY}`).expect(200);
      catalog.down = true;

      const search = await as(ana, 'get', '/movies/search')
        .query({ query: 'vingadores' })
        .expect(503);
      expect((search.body as { message: string }).message).toContain(
        'O catálogo de filmes não respondeu',
      );
      await as(ana, 'get', `/movies/${DOOMSDAY}`).expect(200);
      await as(ana, 'post', '/viewings')
        .send({ ...input, tmdbId: UNRATED })
        .expect(503);
      expect(await listOf(ana)).toEqual([]);
    });

    it('só responde a quem tem sessão', async () => {
      const http = request(app.getHttpServer());
      await http.get('/api/movies/search?query=vingadores').expect(401);
      await http.get(`/api/movies/${DOOMSDAY}`).expect(401);
      await http.get('/api/viewings').expect(401);
      await http.post('/api/viewings').send(input).expect(401);
    });
  });

  it('registra, lista, altera e exclui', async () => {
    const viewing = await register(ana);
    expect(viewing).toEqual({
      id: viewing.id,
      watchedOn: '2026-12-20',
      place: 'streaming',
      platform: 'Disney+',
      rating: 8.5,
      review: null,
      audio: null,
      video: null,
      createdAt: viewing.createdAt,
      movie: {
        tmdbId: DOOMSDAY,
        title: 'Vingadores: Doomsday (e2e)',
        originalTitle: 'Avengers: Doomsday (e2e)',
        year: 2026,
        posterUrl: 'https://image.tmdb.org/t/p/w342/e2e.jpg',
        imdbRating: 8.1,
        rottenTomatoes: 92,
      },
    });
    expect(await listOf(ana)).toEqual([viewing]);

    const changed = await as(ana, 'put', `/viewings/${viewing.id}`)
      .send({ watchedOn: '2026-12-18', place: 'cinema', rating: 10 })
      .expect(200);
    expect(changed.body).toEqual({
      ...viewing,
      watchedOn: '2026-12-18',
      place: 'cinema',
      platform: null,
      rating: 10,
    });
    expect(await listOf(ana)).toEqual([changed.body]);

    await as(ana, 'delete', `/viewings/${viewing.id}`).expect(204);
    await as(ana, 'delete', `/viewings/${viewing.id}`).expect(404);
    expect(await listOf(ana)).toEqual([]);
  });

  it('ver de novo é outro registro, com a própria nota; o mais recente vem primeiro', async () => {
    const first = await register(ana, { watchedOn: '2026-12-17', rating: 7 });
    const third = await register(ana, { watchedOn: '2026-12-20', rating: 9 });
    const second = await register(ana, { watchedOn: '2026-12-18', rating: 0 });

    expect((await listOf(ana)).map(({ id }) => id)).toEqual([
      third.id,
      second.id,
      first.id,
    ]);
  });

  it('recusa corpo inválido (400), com os motivos em português', async () => {
    const invalid = await as(ana, 'post', '/viewings')
      .send({ watchedOn: '2999-01-01', place: 'avião', rating: 8.3 })
      .expect(400);

    const text = JSON.stringify(invalid.body);
    expect(text).toContain('Filme inválido');
    expect(text).toContain('A data ainda não chegou');
    expect(text).toContain('Escolha onde você assistiu');
    expect(text).toContain('A nota deve ser de 0 a 10, de meio em meio');

    const platform = await as(ana, 'post', '/viewings')
      .send({ ...input, platform: '' })
      .expect(400);
    expect(JSON.stringify(platform.body)).toContain(
      'Escolha a plataforma em que você assistiu',
    );
  });

  it('ninguém vê nem mexe no registro de outra pessoa', async () => {
    const viewing = await register(ana);

    expect(await listOf(bruno)).toEqual([]);
    await as(bruno, 'put', `/viewings/${viewing.id}`)
      .send({ ...input, rating: 0 })
      .expect(404);
    await as(bruno, 'delete', `/viewings/${viewing.id}`).expect(404);
    expect(await listOf(ana)).toEqual([viewing]);
  });

  it.each([
    [
      'nota quebrada',
      `INSERT INTO viewings (user_id, movie_id, watched_on, place, rating) VALUES ($1, $2, '2026-01-01', 'tv', 8.3)`,
      'ck_viewings_rating',
    ],
    [
      'streaming sem plataforma',
      `INSERT INTO viewings (user_id, movie_id, watched_on, place, rating) VALUES ($1, $2, '2026-01-01', 'streaming', 8)`,
      'ck_viewings_platform',
    ],
  ])('o banco também recusa %s', async (_name, sql, constraint) => {
    await register(ana);
    await expect(
      app.get(DataSource).query(sql, [ana.person.id, DOOMSDAY]),
    ).rejects.toThrow(constraint);
  });

  describe('capas do menu', () => {
    const coversOf = async (session: Session) =>
      (await as(session, 'get', '/covers').expect(200)).body as CoversResponse;
    const cover = (name: string) => ({
      small: `https://image.tmdb.org/t/p/w342/${name}.jpg`,
      large: `https://image.tmdb.org/t/p/w780/${name}.jpg`,
    });

    it('sem sessão, responde 401', async () => {
      await request(app.getHttpServer()).get('/api/covers').expect(401);
    });

    it('quem não viu nada recebe a padrão; quem viu, a do último filme, só dela', async () => {
      const defaults = {
        movies: cover('filme-padrao'),
        anime: cover('anime-padrao'),
      };
      expect(await coversOf(ana)).toEqual(defaults);

      await register(ana);

      expect(await coversOf(ana)).toEqual({
        ...defaults,
        movies: cover('e2e'),
      });
      expect(await coversOf(bruno)).toEqual(defaults);
    });

    it('filme sem pôster não conta, mesmo sendo o último', async () => {
      await register(ana, { watchedOn: '2026-12-01' });
      await register(ana, { tmdbId: UNRATED, watchedOn: '2026-12-20' });

      expect((await coversOf(ana)).movies).toEqual(cover('e2e'));
    });

    it('as capas padrão não entram no banco: ninguém as registrou', async () => {
      const count = () =>
        app
          .get(DataSource)
          .query<[{ total: string }]>('SELECT count(*) AS total FROM movies')
          .then(([row]) => row.total);
      const before = await count();

      await coversOf(bruno);

      expect(await count()).toBe(before);
    });
  });
});
