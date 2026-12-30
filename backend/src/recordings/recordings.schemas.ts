import { z } from 'zod';
import { RECORDING_KINDS, type RecordingKind } from './recording.entity.js';

const MB = 1024 * 1024;

interface Limits {
  seconds: number;
  /** Bem acima do que o app grava nesse tempo: há navegador que ignora a qualidade pedida. */
  bytes: number;
  /** Os formatos que os navegadores gravam, sem os codecs. */
  types: readonly string[];
}

/** Os mesmos tempos do frontend (`recordings/kinds.ts`). O nginx aceita um pouco mais que o maior. */
export const RECORDING_LIMITS: Record<RecordingKind, Limits> = {
  audio: {
    seconds: 120,
    bytes: 8 * MB,
    types: ['audio/mp4', 'audio/ogg', 'audio/webm'],
  },
  video: {
    seconds: 60,
    bytes: 40 * MB,
    types: ['video/mp4', 'video/webm'],
  },
};

/** `:kind` nas rotas. */
export const recordingKind = z.enum(RECORDING_KINDS, {
  error: 'A gravação deve ser de áudio ou de vídeo',
});

/** `?seconds=`. O limite depende do tipo: quem confere é o serviço. */
export const recordingQuery = z.object({
  seconds: z.coerce
    .number({ error: 'Informe a duração da gravação' })
    .int('Informe a duração em segundos inteiros')
    .min(1, 'A gravação está vazia'),
});
export type RecordingQuery = z.output<typeof recordingQuery>;

const MP4_BRAND = Buffer.from('ftyp');
const OGG = Buffer.from('OggS');
const WEBM = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);

/** Quantos bytes do começo bastam para `matchesType`. */
export const SIGNATURE_BYTES = 8;

/** O começo do arquivo é mesmo do formato que o navegador disse? */
export function matchesType(head: Buffer, mimeType: string): boolean {
  if (mimeType.endsWith('/mp4')) return head.subarray(4, 8).equals(MP4_BRAND);
  return head.subarray(0, 4).equals(mimeType.endsWith('/ogg') ? OGG : WEBM);
}
