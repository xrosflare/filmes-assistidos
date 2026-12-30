import type { Readable } from 'node:stream';
import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Viewing, VIEWING_NOT_FOUND } from '../viewings/viewing.entity.js';
import { MediaStore } from './media-store.js';
import { Recording, type RecordingKind } from './recording.entity.js';
import {
  toRecordingResponse,
  type RecordingResponse,
} from './recording.response.js';
import {
  matchesType,
  RECORDING_LIMITS,
  SIGNATURE_BYTES,
} from './recordings.schemas.js';

export const RECORDING_NOT_FOUND = 'Gravação não encontrada';

const UNSUPPORTED = 'Este formato de gravação não é aceito';

/** O corpo da requisição, ainda por ler, e o que os cabeçalhos dizem dele. */
export interface Upload {
  /** `Content-Type`, como veio: pode trazer os codecs. */
  type: string | undefined;
  /** `Content-Length`. O Node só entrega o corpo se ele tiver esse tamanho. */
  size: number | undefined;
  body: Readable;
}

/**
 * As críticas gravadas. Como nos registros, todo método recebe o dono e filtra por
 * ele: a gravação de outra pessoa responde 404.
 */
@Injectable()
export class RecordingsService {
  private readonly logger = new Logger(RecordingsService.name);

  constructor(
    @InjectRepository(Recording)
    private readonly recordings: Repository<Recording>,
    @InjectRepository(Viewing) private readonly viewings: Repository<Viewing>,
    private readonly store: MediaStore,
  ) {}

  /** Guarda a gravação no registro, no lugar da que houver do mesmo tipo. */
  async save(
    userId: string,
    viewingId: string,
    kind: RecordingKind,
    seconds: number,
    upload: Upload,
  ): Promise<RecordingResponse> {
    const mimeType = this.check(kind, seconds, upload);
    // Antes de ler o corpo: ninguém enche o disco com o registro de outra pessoa.
    if (!(await this.viewings.existsBy({ id: viewingId, userId }))) {
      throw new NotFoundException(VIEWING_NOT_FOUND);
    }

    const id = await this.write(upload.body);
    try {
      if (!matchesType(await this.store.head(id, SIGNATURE_BYTES), mimeType)) {
        throw new UnsupportedMediaTypeException(UNSUPPORTED);
      }
      const recording = Object.assign(new Recording(), {
        id,
        viewingId,
        kind,
        mimeType,
        seconds,
        size: upload.size,
      });
      const previous = await this.swap(userId, recording);
      if (previous) await this.removeFiles([previous]);
      return toRecordingResponse(recording);
    } catch (error) {
      await this.store.remove(id);
      throw error;
    }
  }

  async remove(
    userId: string,
    viewingId: string,
    kind: RecordingKind,
  ): Promise<void> {
    const recording = await this.recordings.findOneBy({
      kind,
      viewing: { id: viewingId, userId },
    });
    if (!recording) throw new NotFoundException(RECORDING_NOT_FOUND);
    await this.recordings.delete({ id: recording.id });
    await this.removeFiles([recording.id]);
  }

  async find(userId: string, id: string): Promise<Recording> {
    const recording = await this.recordings.findOneBy({
      id,
      viewing: { userId },
    });
    if (!recording) throw new NotFoundException(RECORDING_NOT_FOUND);
    return recording;
  }

  /** Os arquivos de um registro, para apagar depois dele. */
  async filesOf(userId: string, viewingId: string): Promise<string[]> {
    const recordings = await this.recordings.find({
      select: { id: true },
      where: { viewing: { id: viewingId, userId } },
    });
    return recordings.map(({ id }) => id);
  }

  /**
   * O banco já não conhece estes arquivos: se um não sair agora, a pessoa não tem o
   * que fazer, e o `RecordingsCleaner` o apaga depois.
   */
  async removeFiles(ids: string[]): Promise<void> {
    for (const id of ids) {
      try {
        await this.store.remove(id);
      } catch (error) {
        this.logger.warn(
          `Gravação ${id} não apagada: ${(error as Error).message}`,
        );
      }
    }
  }

  /** Recusa pelos cabeçalhos, sem ler o corpo. Devolve o formato, sem os codecs. */
  private check(
    kind: RecordingKind,
    seconds: number,
    { type, size }: Upload,
  ): string {
    const limits = RECORDING_LIMITS[kind];
    const mimeType = type?.split(';')[0].trim().toLowerCase() ?? '';
    if (!limits.types.includes(mimeType)) {
      throw new UnsupportedMediaTypeException(UNSUPPORTED);
    }
    if (seconds > limits.seconds) {
      throw new BadRequestException(
        `A gravação pode ter até ${limits.seconds} segundos`,
      );
    }
    if (size === undefined) {
      throw new HttpException('Informe o tamanho da gravação', 411);
    }
    if (size === 0) throw new BadRequestException('A gravação está vazia');
    if (size > limits.bytes) {
      throw new PayloadTooLargeException(
        `A gravação passou de ${limits.bytes / 1024 / 1024} MB. Grave uma mais curta`,
      );
    }
    return mimeType;
  }

  private async write(body: Readable): Promise<string> {
    try {
      return await this.store.write(body);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOSPC') {
        this.logger.error('MEDIA_DIR sem espaço');
        throw new HttpException('O servidor está sem espaço', 507);
      }
      // A pessoa fechou a página ou a rede caiu no meio do envio.
      if (body.errored || !body.readableEnded) {
        throw new BadRequestException('O envio da gravação foi interrompido');
      }
      throw error;
    }
  }

  /** Põe a gravação nova no banco e devolve o arquivo da anterior, se havia. */
  private swap(
    userId: string,
    recording: Recording,
  ): Promise<string | undefined> {
    const { viewingId, kind } = recording;
    return this.recordings.manager.transaction(async (manager) => {
      // Prende o registro: dois envios juntos entram um de cada vez, e ele não é
      // excluído no meio.
      const viewing = await manager.findOne(Viewing, {
        select: { id: true },
        where: { id: viewingId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!viewing) throw new NotFoundException(VIEWING_NOT_FOUND);
      const previous = await manager.findOneBy(Recording, { viewingId, kind });
      if (previous) await manager.delete(Recording, { id: previous.id });
      await manager.insert(Recording, recording);
      return previous?.id;
    });
  }
}
