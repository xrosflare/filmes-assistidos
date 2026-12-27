import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaStore } from './media-store.js';
import { Recording } from './recording.entity.js';

const DAY_MS = 86_400_000;

/**
 * Apaga os arquivos que o banco não conhece mais: a API caiu entre o arquivo e o
 * banco, ou a pessoa foi apagada. Roda ao subir a API e uma vez por dia. Quem liga é
 * o `main.ts`; nos testes fica parado.
 */
@Injectable()
export class RecordingsCleaner implements OnModuleDestroy {
  private readonly logger = new Logger(RecordingsCleaner.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Recording)
    private readonly recordings: Repository<Recording>,
    private readonly store: MediaStore,
  ) {}

  start(): void {
    void this.run();
    this.timer = setInterval(() => void this.run(), DAY_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Nunca rejeita: roda solto, sem ninguém para tratar o erro. */
  async run(): Promise<void> {
    try {
      // Um arquivo novo pode ser de um envio em andamento: só os de ontem para trás.
      const files = await this.store.olderThan(new Date(Date.now() - DAY_MS));
      if (files.length === 0) return;
      const known = new Set(
        (await this.recordings.find({ select: { id: true } })).map(
          ({ id }) => id,
        ),
      );
      const lost = files.filter((id) => !known.has(id));
      for (const id of lost) await this.store.remove(id);
      if (lost.length > 0) {
        this.logger.log(`Gravações sem registro apagadas: ${lost.length}`);
      }
    } catch (error) {
      this.logger.error(
        `Gravações sem registro não apagadas: ${(error as Error).message}`,
      );
    }
  }
}
