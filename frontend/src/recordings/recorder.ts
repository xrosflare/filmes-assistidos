import type { NewRecording, RecordingKind } from '../api/types'
import { KINDS } from './kinds'

const TICK_MS = 200

interface Handlers {
  /** A pessoa deixou, e a gravação começou. */
  onStart: (stream: MediaStream) => void
  onTick: (seconds: number) => void
  onDone: (recording: NewRecording) => void
  /** Texto pronto para a tela. */
  onProblem: (message: string) => void
}

export interface RecorderHandle {
  /** Termina e entrega o que foi gravado. */
  stop: () => void
  /** Desiste: desliga a câmera e o microfone, e nada é entregue. */
  cancel: () => void
}

const formatOf = (kind: RecordingKind) =>
  typeof MediaRecorder === 'undefined'
    ? undefined
    : KINDS[kind].formats.find((format) => MediaRecorder.isTypeSupported(format))

/** Por que este navegador não consegue gravar, ou `null` se consegue. */
export function recordingBlocker(kind: RecordingKind): string | null {
  const { name } = KINDS[kind]
  // Fora de https e de localhost, o navegador nem oferece a câmera e o microfone.
  if (window.isSecureContext === false) return `Para gravar ${name}, abra o site por https ou em http://localhost.`
  if ('mediaDevices' in navigator && formatOf(kind)) return null
  return `Este navegador não grava ${name.slice(2)}. Use uma versão atual do Chrome, Edge, Firefox ou Safari.`
}

function problemText(kind: RecordingKind, error: unknown): string {
  const { name, device } = KINDS[kind]
  switch ((error as DOMException | undefined)?.name) {
    case 'NotAllowedError':
      return `O navegador não liberou ${device}. Permita o acesso no ícone ao lado do endereço e tente de novo.`
    case 'NotFoundError':
      return kind === 'audio'
        ? 'Nenhum microfone encontrado. Conecte um e tente de novo.'
        : 'Câmera ou microfone não encontrado. O vídeo precisa dos dois.'
    case 'NotReadableError':
    case 'AbortError':
      return `Não foi possível usar ${device}. Feche outros programas que estejam usando e tente de novo.`
    default:
      return `Não foi possível gravar ${name}. Tente de novo.`
  }
}

/** Uma gravação, do pedido de permissão ao arquivo. Para sozinha no limite de tempo. */
export function startRecording(kind: RecordingKind, { onStart, onTick, onDone, onProblem }: Handlers): RecorderHandle {
  const { constraints, quality, seconds: limit, bytes, name } = KINDS[kind]
  let cancelled = false
  let stopRecorder = () => {}

  async function run() {
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    // Sem isto a luz da câmera continuaria acesa.
    const release = () => stream.getTracks().forEach((track) => track.stop())
    if (cancelled) return release()

    try {
      const format = formatOf(kind)!
      const recorder = new MediaRecorder(stream, { mimeType: format, ...quality })
      const parts: Blob[] = []
      const startedAt = performance.now()
      const elapsed = () => Math.min(limit, (performance.now() - startedAt) / 1000)
      stopRecorder = () => {
        if (recorder.state !== 'inactive') recorder.stop()
      }
      const ticking = window.setInterval(() => onTick(elapsed()), TICK_MS)
      const ending = window.setTimeout(stopRecorder, limit * 1000)

      recorder.ondataavailable = ({ data }) => parts.push(data)
      // Também chega aqui sozinho, se a câmera ou o microfone for desligado.
      recorder.onstop = () => {
        // Para baixo, como o player mostra. A folga cobre o relógio que dispara um nada antes.
        const seconds = Math.max(1, Math.floor(elapsed() + 0.05))
        window.clearInterval(ticking)
        window.clearTimeout(ending)
        release()
        if (cancelled) return
        const blob = new Blob(parts, { type: recorder.mimeType || format })
        if (blob.size === 0) onProblem(`A gravação ficou vazia. Grave ${name} de novo.`)
        else if (blob.size > bytes) onProblem(`A gravação ficou grande demais. Grave ${name} de novo, mais curto.`)
        else onDone({ blob, seconds, url: URL.createObjectURL(blob) })
      }
      // Sem intervalo: o arquivo sai de uma vez só, com a duração escrita nele.
      recorder.start()
      onStart(stream)
    } catch (error) {
      release()
      throw error
    }
  }

  run().catch((error: unknown) => {
    if (!cancelled) onProblem(problemText(kind, error))
  })

  return {
    stop: () => stopRecorder(),
    cancel: () => {
      cancelled = true
      stopRecorder()
    },
  }
}
