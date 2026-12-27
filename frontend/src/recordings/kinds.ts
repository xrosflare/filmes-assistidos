import { Mic, Video, type LucideIcon } from 'lucide-react'
import type { RecordingKind } from '../api/types'

const MB = 1024 * 1024

interface KindArt {
  /** Com o artigo: "o áudio". */
  name: string
  label: string
  Icon: LucideIcon
  /** Limites iguais aos da API (`recordings.schemas.ts`). */
  seconds: number
  bytes: number
  help: string
  /** O que o navegador vai pedir para usar. */
  device: string
  constraints: MediaStreamConstraints
  /**
   * Em ordem de preferência. MP4 toca em todo navegador, mas o Firefox não o grava:
   * nele, o áudio vai em Ogg, porque o WebM sai sem a duração.
   */
  formats: string[]
  quality: MediaRecorderOptions
}

export const KIND_ORDER: RecordingKind[] = ['audio', 'video']

export const KINDS: Record<RecordingKind, KindArt> = {
  audio: {
    name: 'o áudio',
    label: 'Áudio',
    Icon: Mic,
    seconds: 120,
    bytes: 8 * MB,
    help: 'Até 2 minutos, pelo microfone.',
    device: 'o microfone',
    constraints: { audio: true },
    formats: ['audio/mp4;codecs=mp4a.40.2', 'audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'],
    quality: { audioBitsPerSecond: 96_000 },
  },
  video: {
    name: 'o vídeo',
    label: 'Vídeo',
    Icon: Video,
    seconds: 60,
    bytes: 40 * MB,
    help: 'Até 1 minuto, pela câmera e pelo microfone.',
    device: 'a câmera e o microfone',
    constraints: { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } },
    formats: ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
    quality: { audioBitsPerSecond: 96_000, videoBitsPerSecond: 2_000_000 },
  },
}
