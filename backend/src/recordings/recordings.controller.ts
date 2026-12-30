import { finished } from 'node:stream/promises';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  Logger,
  NotFoundException,
  Param,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { Request, Response } from 'express';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import { MediaStore } from './media-store.js';
import type { RecordingKind } from './recording.entity.js';
import type { RecordingResponse } from './recording.response.js';
import {
  recordingKind,
  recordingQuery,
  type RecordingQuery,
} from './recordings.schemas.js';
import { RecordingsService } from './recordings.service.js';

/** A crítica em áudio e em vídeo de quem está na sessão. */
@Can.Anyone()
@Controller()
export class RecordingsController {
  private readonly logger = new Logger(RecordingsController.name);

  constructor(
    private readonly recordings: RecordingsService,
    private readonly store: MediaStore,
  ) {}

  /** O corpo é o próprio arquivo, lido aos poucos: nunca fica inteiro na memória. */
  @Put('viewings/:id/recordings/:kind')
  async save(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('kind', { schema: recordingKind }) kind: RecordingKind,
    @Query({ schema: recordingQuery }) { seconds }: RecordingQuery,
    @Req() request: Request,
  ): Promise<RecordingResponse> {
    const length = request.headers['content-length'];
    try {
      return await this.recordings.save(user.id, id, kind, seconds, {
        type: request.headers['content-type'],
        size: length === undefined ? undefined : Number(length),
        body: request,
      });
    } catch (error) {
      // Recusada sem ler tudo: descarta o resto antes de responder. Senão quem ainda
      // está enviando vê a conexão cair, e não o motivo.
      request.resume();
      await finished(request).catch(() => undefined);
      throw error;
    }
  }

  @Delete('viewings/:id/recordings/:kind')
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('kind', { schema: recordingKind }) kind: RecordingKind,
  ): Promise<void> {
    return this.recordings.remove(user.id, id, kind);
  }

  /** O arquivo. Atende pedidos de um trecho (`Range`): sem isso o Safari não toca. */
  @Get('recordings/:id')
  async open(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const { mimeType } = await this.recordings.find(user.id, id);
    await new Promise<void>((resolve, reject) => {
      response.sendFile(
        id,
        {
          root: this.store.root,
          cacheControl: false,
          headers: {
            'Content-Type': mimeType,
            // Quem saiu não vê mais: o navegador pergunta à API antes de reusar.
            'Cache-Control': 'private, no-cache',
          },
        },
        (error?: NodeJS.ErrnoException & { status?: number }) => {
          // Sem erro, ou a pessoa parou de ver no meio.
          if (!error || response.headersSent || error.code === 'ECONNABORTED') {
            resolve();
          } else if (error.code === 'ENOENT') {
            this.logger.warn(`Gravação ${id} sem arquivo em MEDIA_DIR`);
            reject(
              new NotFoundException('O arquivo da gravação não foi encontrado'),
            );
          } else if (error.status === 416) {
            reject(
              new HttpException('Esse trecho não existe na gravação', 416),
            );
          } else {
            reject(error);
          }
        },
      );
    });
  }
}
