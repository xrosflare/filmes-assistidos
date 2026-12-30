import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import type { Env } from '../config/env.js';
import { MediaStore } from './media-store.js';
import type { Recording } from './recording.entity.js';
import { RecordingsCleaner } from './recordings.cleaner.js';

let dir: string;
let store: MediaStore;

const storeAt = (root: string) =>
  new MediaStore({ get: () => root } as unknown as ConfigService<Env, true>);
const save = (text: string) => store.write(Readable.from([Buffer.from(text)]));
/** Envelhece o arquivo, como se fosse de dias atrás. */
const age = (id: string, days: number) => {
  const then = new Date(Date.now() - days * 86_400_000);
  return utimes(join(dir, id), then, then);
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'movies-media-'));
  store = storeAt(join(dir));
  await store.onModuleInit();
});
afterEach(async () => {
  await rm(dir, { recursive: true });
});

describe('MediaStore', () => {
  it('cria a pasta que ainda não existe', async () => {
    const nested = storeAt(join(dir, 'a', 'b'));
    await nested.onModuleInit();
    await expect(nested.write(Readable.from(['x']))).resolves.toBeTruthy();
  });

  it('sem poder gravar na pasta, diz qual é e não sobe', async () => {
    await writeFile(join(dir, 'arquivo'), '');
    await expect(storeAt(join(dir, 'arquivo')).onModuleInit()).rejects.toThrow(
      /MEDIA_DIR: não foi possível gravar em .*arquivo/,
    );
  });

  it('guarda, lê o começo e apaga', async () => {
    const id = await save('conteúdo da crítica');

    await expect(readFile(join(dir, id), 'utf8')).resolves.toBe(
      'conteúdo da crítica',
    );
    expect((await store.head(id, 5)).toString()).toBe('conte');
    expect(await store.head(id, 500)).toHaveLength(21);

    await store.remove(id);
    await store.remove(id);
    await expect(readdir(dir)).resolves.toEqual([]);
  });

  it('se o envio cai no meio, não deixa resto', async () => {
    const broken = new Readable({
      read() {
        this.push('metade');
        this.destroy(new Error('caiu'));
      },
    });

    await expect(store.write(broken)).rejects.toThrow('caiu');
    await expect(readdir(dir)).resolves.toEqual([]);
  });
});

describe('RecordingsCleaner', () => {
  const cleaner = (known: string[]) =>
    new RecordingsCleaner(
      {
        find: vi.fn().mockResolvedValue(known.map((id) => ({ id }))),
      } as unknown as Repository<Recording>,
      store,
    );

  it('apaga só o arquivo antigo que o banco não conhece', async () => {
    const [known, lost, fresh] = [
      await save('no banco'),
      await save('perdido'),
      await save('envio em andamento'),
    ];
    await age(known, 3);
    await age(lost, 3);
    // Não foi a API que criou: não é dela para apagar.
    await writeFile(join(dir, 'anotacoes.txt'), 'da pessoa');
    await age('anotacoes.txt', 30);

    await cleaner([known]).run();

    expect((await readdir(dir)).sort()).toEqual(
      ['anotacoes.txt', known, fresh].sort(),
    );
  });

  it('com o banco fora do ar, não apaga nada nem derruba a API', async () => {
    const id = await save('no banco');
    await age(id, 3);
    const recordings = {
      find: vi.fn().mockRejectedValue(new Error('sem banco')),
    } as unknown as Repository<Recording>;

    await expect(
      new RecordingsCleaner(recordings, store).run(),
    ).resolves.toBeUndefined();
    await expect(readdir(dir)).resolves.toEqual([id]);
  });
});
