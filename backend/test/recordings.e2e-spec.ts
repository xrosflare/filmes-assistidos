/**
 * A crítica escrita, em áudio e em vídeo, contra o PostgreSQL do .env. Os arquivos vão
 * para uma pasta temporária (MEDIA_DIR em vitest.config.e2e.ts), apagada no fim.
 */
import { createHash, randomBytes } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { RecordingResponse } from '../src/recordings/recording.response.js';
import type { ViewingResponse } from '../src/viewings/viewing.response.js';
import {
  createApp,
  newPerson,
  removeMovies,
  removePeople,
  signInAs,
  type Session,
} from './app.js';
import { DOOMSDAY, E2E_MOVIES } from './catalog.js';

const MEDIA_DIR = process.env.MEDIA_DIR!;
const MB = 1024 * 1024;

/** Conteúdo qualquer com o começo de um arquivo de verdade. */
const mp4 = (size = 5000) =>
  Buffer.concat([Buffer.from('\0\0\0\x24ftyp', 'latin1'), randomBytes(size)]);
const webm = (size = 5000) =>
  Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), randomBytes(size)]);
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');

describe('Crítica do filme (e2e)', () => {
  let app: NestExpressApplication;
  let ana: Session;
  let bruno: Session;
  let viewing: ViewingResponse;

  const as = (
    session: Session,
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
  ) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set('Cookie', session.cookie);
  const input = {
    watchedOn: '2026-12-20',
    place: 'cinema',
    rating: 8.5,
    review: 'Chorei no final.\n\nVeria de novo.',
  };
  const send = (
    data: Buffer,
    {
      session = ana,
      kind = 'video',
      type = 'video/mp4;codecs=avc1,mp4a.40.2',
      seconds = 42 as unknown,
    } = {},
  ) =>
    as(
      session,
      'put',
      `/viewings/${viewing.id}/recordings/${kind}?seconds=${String(seconds)}`,
    )
      .set('Content-Type', type)
      .send(data);
  const saved = async (...args: Parameters<typeof send>) =>
    (await send(...args).expect(200)).body as RecordingResponse;
  const current = async () =>
    (
      (await as(ana, 'get', '/viewings').expect(200)).body as ViewingResponse[]
    ).find(({ id }) => id === viewing.id);
  const files = () => readdir(MEDIA_DIR);

  beforeAll(async () => {
    await rm(MEDIA_DIR, { recursive: true, force: true });
    const started = await createApp();
    app = started.app;
    ana = await signInAs(app, started.central, newPerson('Ana'));
    bruno = await signInAs(app, started.central, newPerson('Bruno'));
  });

  beforeEach(async () => {
    const response = await as(ana, 'post', '/viewings')
      .send({ tmdbId: DOOMSDAY, ...input })
      .expect(201);
    viewing = response.body as ViewingResponse;
  });

  afterEach(async () => {
    const mine = (await as(ana, 'get', '/viewings')).body as ViewingResponse[];
    for (const { id } of mine) await as(ana, 'delete', `/viewings/${id}`);
    await removeMovies(app, E2E_MOVIES);
  });

  afterAll(async () => {
    await removePeople(app, ana.person, bruno.person);
    await app.close();
    await rm(MEDIA_DIR, { recursive: true, force: true });
  });

  it('a crítica escrita é criada, alterada e apagada com o registro', async () => {
    expect(viewing).toMatchObject({
      review: input.review,
      audio: null,
      video: null,
    });
    const path = `/viewings/${viewing.id}`;

    const changed = await as(ana, 'put', path)
      .send({ ...input, review: ' Mudei de ideia. ' })
      .expect(200);
    expect(changed.body).toMatchObject({ review: 'Mudei de ideia.' });

    await as(ana, 'put', path)
      .send({ ...input, review: '' })
      .expect(200);
    expect(await current()).toMatchObject({ review: null });

    await as(ana, 'put', path)
      .send({ ...input, review: 'a'.repeat(5001) })
      .expect(400);
  });

  it('guarda o áudio e o vídeo e os devolve iguais, só a quem gravou', async () => {
    const [video, audio] = [mp4(), webm()];
    const savedVideo = await saved(video);
    const savedAudio = await saved(audio, {
      kind: 'audio',
      type: 'audio/webm;codecs=opus',
      seconds: 120,
    });

    expect(await current()).toMatchObject({
      review: input.review,
      video: { id: savedVideo.id, seconds: 42 },
      audio: { id: savedAudio.id, seconds: 120 },
    });

    const file = await as(ana, 'get', `/recordings/${savedVideo.id}`)
      .buffer(true)
      .expect(200)
      .expect('Content-Type', 'video/mp4')
      .expect('Accept-Ranges', 'bytes')
      .expect('Cache-Control', 'private, no-cache')
      .expect('X-Content-Type-Options', 'nosniff');
    expect(hash(file.body as Buffer)).toBe(hash(video));
    await as(ana, 'get', `/recordings/${savedAudio.id}`)
      .expect(200)
      .expect('Content-Type', 'audio/webm');

    await as(bruno, 'get', `/recordings/${savedVideo.id}`).expect(404);
    await request(app.getHttpServer())
      .get(`/api/recordings/${savedVideo.id}`)
      .expect(401);
  });

  it('entrega só o trecho pedido, como o Safari exige', async () => {
    const video = mp4();
    const { id } = await saved(video);

    const part = await as(ana, 'get', `/recordings/${id}`)
      .set('Range', 'bytes=100-199')
      .buffer(true)
      .expect(206)
      .expect('Content-Range', `bytes 100-199/${video.length}`);
    expect((part.body as Buffer).equals(video.subarray(100, 200))).toBe(true);

    await as(ana, 'get', `/recordings/${id}`)
      .set('Range', `bytes=${video.length + 5}-`)
      .expect(416);
  });

  it('gravar de novo troca a anterior e não deixa o arquivo velho', async () => {
    const first = await saved(mp4());
    const second = await saved(webm(), { type: 'video/webm' });

    expect(second.id).not.toBe(first.id);
    expect(await current()).toMatchObject({ video: { id: second.id } });
    await as(ana, 'get', `/recordings/${first.id}`).expect(404);
    expect(await files()).toEqual([second.id]);
  });

  it('dois envios ao mesmo tempo: fica um só, sem erro nem sobra', async () => {
    const answers = await Promise.all([send(mp4()), send(mp4()), send(mp4())]);

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
    const left = (await current())?.video?.id;
    expect(await files()).toEqual([left]);
  });

  it('exclui uma gravação sem mexer na outra', async () => {
    await saved(mp4());
    const audio = await saved(webm(), { kind: 'audio', type: 'audio/webm' });
    const path = `/viewings/${viewing.id}/recordings/video`;

    await as(bruno, 'delete', path).expect(404);
    await as(ana, 'delete', path).expect(204);
    await as(ana, 'delete', path).expect(404);

    expect(await current()).toMatchObject({
      video: null,
      audio: { id: audio.id },
    });
    expect(await files()).toEqual([audio.id]);
  });

  it('excluir o registro apaga os arquivos dele', async () => {
    await saved(mp4());
    await saved(webm(), { kind: 'audio', type: 'audio/webm' });
    expect(await files()).toHaveLength(2);

    await as(bruno, 'delete', `/viewings/${viewing.id}`).expect(404);
    expect(await files()).toHaveLength(2);
    await as(ana, 'delete', `/viewings/${viewing.id}`).expect(204);

    expect(await files()).toEqual([]);
    const rows: unknown[] = await app
      .get(DataSource)
      .query('SELECT 1 FROM recordings WHERE viewing_id = $1', [viewing.id]);
    expect(rows).toEqual([]);
  });

  it('não grava no registro de outra pessoa', async () => {
    await send(mp4(), { session: bruno }).expect(404);

    expect(await files()).toEqual([]);
    expect(await current()).toMatchObject({ video: null });
  });

  it.each([
    ['formato fora da lista', { type: 'text/html' }, 415],
    ['áudio no lugar do vídeo', { type: 'audio/mp4' }, 415],
    ['conteúdo que não é do formato', { type: 'video/webm' }, 415],
    ['tipo que não existe', { kind: 'foto' }, 400],
    ['duração acima do limite', { seconds: 61 }, 400],
    ['sem duração', { seconds: '' }, 400],
  ])('recusa %s e não deixa arquivo', async (_, options, status) => {
    await send(mp4(), options).expect(status);

    expect(await files()).toEqual([]);
    expect(await current()).toMatchObject({ video: null });
  });

  it('recusa gravação vazia e grande demais, com o limite na mensagem', async () => {
    await send(Buffer.alloc(0)).expect(400);
    const response = await send(webm(8 * MB), {
      kind: 'audio',
      type: 'audio/webm',
    }).expect(413);

    expect(response.body).toMatchObject({
      message: 'A gravação passou de 8 MB. Grave uma mais curta',
    });
    expect(await files()).toEqual([]);
  });

  it('se a conexão cai no meio do envio, nada fica pela metade', async () => {
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const socket = connect(port, '127.0.0.1');
    socket.write(
      [
        `PUT /api/viewings/${viewing.id}/recordings/video?seconds=5 HTTP/1.1`,
        'Host: localhost',
        `Cookie: ${ana.cookie}`,
        'Content-Type: video/mp4',
        'Content-Length: 1000000',
        '',
        '',
      ].join('\r\n'),
    );
    socket.write(mp4(2000));
    await vi.waitFor(async () => expect(await files()).toHaveLength(1));

    socket.destroy();

    await vi.waitFor(async () => expect(await files()).toEqual([]));
    expect(await current()).toMatchObject({ video: null });
  });

  it('se o arquivo sumiu do disco, responde 404 e o resto continua', async () => {
    const { id } = await saved(mp4());
    await rm(`${MEDIA_DIR}/${id}`);

    const response = await as(ana, 'get', `/recordings/${id}`).expect(404);

    expect(response.body).toMatchObject({
      message: 'O arquivo da gravação não foi encontrado',
    });
    await as(ana, 'delete', `/viewings/${viewing.id}/recordings/video`).expect(
      204,
    );
  });
});
