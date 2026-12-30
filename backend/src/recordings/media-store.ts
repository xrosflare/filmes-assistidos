import { randomUUID } from 'node:crypto';
import { constants, createWriteStream } from 'node:fs';
import { access, mkdir, open, readdir, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/**
 * Os arquivos das gravações, na pasta `MEDIA_DIR`. O nome é um UUID criado aqui: nada
 * que venha da pessoa entra num caminho do disco.
 */
@Injectable()
export class MediaStore implements OnModuleInit {
  readonly root: string;

  constructor(config: ConfigService<Env, true>) {
    this.root = resolve(config.get('MEDIA_DIR', { infer: true }));
  }

  /** Sem poder gravar, a API não sobe: melhor que perder a primeira crítica. */
  async onModuleInit(): Promise<void> {
    try {
      await mkdir(this.root, { recursive: true });
      await access(this.root, constants.W_OK);
    } catch (error) {
      throw new Error(
        `MEDIA_DIR: não foi possível gravar em ${this.root} (${(error as NodeJS.ErrnoException).code})`,
        { cause: error },
      );
    }
  }

  /** Guarda o conteúdo e devolve o nome. Se falhar no meio, não deixa resto. */
  async write(source: Readable): Promise<string> {
    const id = randomUUID();
    try {
      await pipeline(source, createWriteStream(this.path(id), { flags: 'wx' }));
      return id;
    } catch (error) {
      await this.remove(id);
      throw error;
    }
  }

  /** Os primeiros bytes do arquivo. */
  async head(id: string, length: number): Promise<Buffer> {
    const file = await open(this.path(id));
    try {
      const { buffer, bytesRead } = await file.read(
        Buffer.alloc(length),
        0,
        length,
        0,
      );
      return buffer.subarray(0, bytesRead);
    } finally {
      await file.close();
    }
  }

  /** Apagar o que já não existe não é erro. */
  async remove(id: string): Promise<void> {
    await rm(this.path(id), { force: true });
  }

  /** Arquivos gravados antes de `limit`. Ignora o que não foi criado aqui. */
  async olderThan(limit: Date): Promise<string[]> {
    const names = (await readdir(this.root)).filter((name) => UUID.test(name));
    const old: string[] = [];
    for (const name of names) {
      const { mtime } = await stat(this.path(name));
      if (mtime < limit) old.push(name);
    }
    return old;
  }

  private path(id: string): string {
    return join(this.root, id);
  }
}
