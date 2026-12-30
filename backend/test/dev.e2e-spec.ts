/**
 * Modo DEV (APP_ENV=DEV) contra o PostgreSQL do .env: a entrada escolhendo um
 * usuário fictício, sem a Central, e o catálogo de exemplo, sem as chaves. Mexe só nos usuários fictícios e tira no fim
 * o que criou.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { DEV_USERS } from '../src/auth/dev/dev-users.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import { SessionEntity } from '../src/auth/session.entity.js';
import type { CoversResponse } from '../src/covers/cover.response.js';
import { UsersService } from '../src/users/users.service.js';
import {
  LOGIN,
  newPerson,
  removeMovies,
  removePeople,
  sessionSetCookie,
  startApp,
} from './app.js';

// Antes dos imports: o AppModule lê o ambiente ao ser carregado. Vazias, e não
// ausentes, para o .env de quem desenvolve não preencher os dados da Central nem as chaves.
vi.hoisted(() => {
  vi.stubEnv('APP_ENV', 'DEV');
  vi.stubEnv('CENTRAL_ISSUER', '');
  vi.stubEnv('CENTRAL_CLIENT_ID', '');
  vi.stubEnv('CENTRAL_CLIENT_SECRET', '');
  vi.stubEnv('TMDB_TOKEN', '');
  vi.stubEnv('OMDB_API_KEY', '');
  vi.stubEnv('LAN_HOST', '192.168.0.10');
  vi.stubEnv('HTTPS_PORT', '8463');
});

describe('Modo DEV (e2e)', () => {
  let app: NestExpressApplication;
  const centralFetch = vi.fn<typeof fetch>();
  const catalogFetch = vi.fn<typeof fetch>();
  const [ana, bruno] = DEV_USERS;
  const real = newPerson('Pessoa da Central');
  const viewings: string[] = [];
  const cookies: string[] = [];

  const http = () => request(app.getHttpServer());
  const me = (cookie: string) =>
    http().get('/api/auth/me').set('Cookie', cookie);

  async function enter(userId: string): Promise<string> {
    const response = await http()
      .post('/api/auth/dev/login')
      .send({ userId })
      .expect(204);
    const cookie = sessionSetCookie(response)!.split(';')[0];
    cookies.push(cookie);
    return cookie;
  }

  beforeAll(async () => {
    centralFetch.mockRejectedValue(new Error('O modo DEV falou com a Central'));
    catalogFetch.mockRejectedValue(new Error('Saiu para a internet'));
    app = await startApp(centralFetch, catalogFetch);
  });

  afterAll(async () => {
    // Quem desenvolve usa estes mesmos usuários: sai só o que o teste criou.
    for (const cookie of cookies) {
      await http().post('/api/auth/logout').set('Cookie', cookie);
    }
    await app
      .get(DataSource)
      .query('DELETE FROM viewings WHERE id = ANY($1)', [viewings]);
    await removeMovies(app, [-1]);
    await removePeople(app, real);
    await app.close();
    vi.unstubAllEnvs();
  });

  it('a API sobe sem os dados da Central', async () => {
    await http().get('/api/health').expect(200, { status: 'ok' });
  });

  it('sem sessão, continua respondendo 401', async () => {
    await http().get('/api/auth/me').expect(401);
    await http().get('/api/viewings').expect(401);
  });

  it('o endereço do login leva à escolha do usuário, com a página de volta', async () => {
    await http().get(LOGIN).expect(302).expect('Location', '/entrar');
    await http()
      .get(LOGIN)
      .query({ redirectTo: '/pagina?x=1#entrou' })
      .expect(302)
      .expect('Location', '/entrar?voltar=%2Fpagina%3Fx%3D1%23entrou');
  });

  it('lista os três usuários fictícios', async () => {
    const response = await http().get('/api/auth/dev/users').expect(200);

    expect(response.body).toEqual([
      { id: ana.id, name: 'Ana Souza', username: 'ana', dev: true },
      { id: bruno.id, name: 'Bruno Lima', username: 'bruno', dev: true },
      { id: DEV_USERS[2].id, name: 'Carla Dias', username: 'carla', dev: true },
    ]);
  });

  it('escolher um abre a sessão dele, com o mesmo cookie protegido', async () => {
    const response = await http()
      .post('/api/auth/dev/login')
      .send({ userId: ana.id })
      .expect(204);

    const cookie = sessionSetCookie(response)!;
    cookies.push(cookie.split(';')[0]);
    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/; SameSite=Lax/i);
    await me(cookie.split(';')[0]).expect(200, { ...ana, dev: true });
  });

  it('só entra quem está na lista', async () => {
    await http()
      .post('/api/auth/dev/login')
      .send({ userId: real.id })
      .expect(404);
    const invalid = await http()
      .post('/api/auth/dev/login')
      .send({ userId: 'ana' })
      .expect(400);
    expect(JSON.stringify(invalid.body)).toContain(
      'Escolha um dos usuários da lista',
    );
  });

  it('outro site não consegue abrir a sessão', async () => {
    await http()
      .post('/api/auth/dev/login')
      .set('Origin', 'https://malicioso.exemplo.com')
      .send({ userId: ana.id })
      .expect(403);
  });

  it('pela rede local, só o endereço https do próprio app abre a sessão', async () => {
    const enterFrom = (origin: string) =>
      http()
        .post('/api/auth/dev/login')
        .set('Origin', origin)
        .send({ userId: ana.id });

    const response = await enterFrom('https://192.168.0.10:8463').expect(204);
    cookies.push(sessionSetCookie(response)!.split(';')[0]);

    await enterFrom('http://192.168.0.10:8100').expect(403);
    await enterFrom('https://192.168.0.11:8463').expect(403);
  });

  it('o registro de um não aparece para o outro', async () => {
    const [anaCookie, brunoCookie] = [
      await enter(ana.id),
      await enter(bruno.id),
    ];
    const viewing = await http()
      .post('/api/viewings')
      .set('Cookie', anaCookie)
      .send({ tmdbId: -1, watchedOn: '2026-12-20', place: 'tv', rating: 7 })
      .expect(201);
    const { id } = viewing.body as { id: string };
    viewings.push(id);

    const list = async (cookie: string) =>
      JSON.stringify(
        (await http().get('/api/viewings').set('Cookie', cookie).expect(200))
          .body,
      );
    expect(await list(anaCookie)).toContain(id);
    expect(await list(brunoCookie)).not.toContain(id);
    await http()
      .delete(`/api/viewings/${id}`)
      .set('Cookie', brunoCookie)
      .expect(404);
  });

  it('sem as chaves, a busca avisa que é o catálogo de exemplo e não sai para a internet', async () => {
    const cookie = await enter(ana.id);

    const search = await http()
      .get('/api/movies/search')
      .query({ query: 'trem' })
      .set('Cookie', cookie)
      .expect(200);

    expect(search.body).toMatchObject({
      sample: true,
      results: [
        { title: 'O Último Trem para Marte' },
        { title: 'Trem das Onze e Quinze' },
      ],
    });
    expect(catalogFetch).not.toHaveBeenCalled();
  });

  it('"Sair" encerra a sessão e volta à escolha', async () => {
    const cookie = await enter(ana.id);

    await http()
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(200, { redirectTo: '/entrar' });

    await me(cookie).expect(401);
  });

  it('a sessão de uma pessoa da Central não vale aqui', async () => {
    await app
      .get(UsersService)
      .saveOnLogin({ id: real.id, name: real.name, username: null });
    const cookie = await enter(ana.id);
    // A mesma sessão, agora de alguém de verdade, com um login recente da Central.
    const sessions = app.get(DataSource).getRepository(SessionEntity);
    const [latest] = await sessions.find({
      where: { userId: ana.id },
      order: { createdAt: 'DESC' },
      take: 1,
    });
    await sessions.update(
      { id: latest.id },
      { userId: real.id, refreshToken: 'token', checkedAt: new Date() },
    );

    expect(cookie).toContain(SESSION_COOKIE);
    await me(cookie).expect(401);
  });

  it('sem as chaves, o menu fica sem as capas de fora e não sai para a internet', async () => {
    const cookie = await enter(DEV_USERS[2].id);

    const response = await http()
      .get('/api/covers')
      .set('Cookie', cookie)
      .expect(200);

    expect((response.body as CoversResponse).anime).toBeNull();
    expect(catalogFetch).not.toHaveBeenCalled();
  });

  it('em nenhum momento fala com a Central', async () => {
    const cookie = await enter(ana.id);
    await app
      .get(DataSource)
      .query(
        `UPDATE sessions SET checked_at = now() - interval '1 hour' WHERE user_id = $1`,
        [ana.id],
      );

    await me(cookie).expect(200);
    await http()
      .get('/api/auth/central')
      .expect(302)
      .expect('Location', '/entrar');

    expect(centralFetch).not.toHaveBeenCalled();
  });
});
