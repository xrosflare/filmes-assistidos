import { onTestFinished, vi } from 'vitest'

export const MP4_AUDIO = 'audio/mp4;codecs=mp4a.40.2'
export const MP4_VIDEO = 'video/mp4;codecs=avc1.42E01F,mp4a.40.2'

interface FakeMedia {
  /** Formatos que o navegador sabe gravar. */
  formats?: string[]
  /** A pessoa ainda não respondeu à pergunta do navegador. */
  permission?: Promise<void>
}

/** Câmera, microfone e gravador de mentira: o jsdom não tem nenhum dos três. */
export function fakeMedia({ formats = [MP4_AUDIO, MP4_VIDEO], permission }: FakeMedia = {}) {
  const media = {
    /** Troque por um erro do navegador, como `NotAllowedError`. */
    refusal: null as string | null,
    /** O que a próxima gravação contém. */
    content: 'gravação' as BlobPart,
    /** Microfones e câmeras ligados agora: a luz acesa do computador. */
    live: 0,
    getUserMedia: vi.fn(async () => {
      await permission
      if (media.refusal) throw new DOMException('', media.refusal)
      media.live += 1
      return { getTracks: () => [{ stop: () => (media.live -= 1) }] } as unknown as MediaStream
    }),
    options: [] as (MediaRecorderOptions | undefined)[],
    revoked: [] as string[],
    /** O navegador para sozinho, como quando o microfone é desconectado. */
    unplug: () => recorders.at(-1)?.stop(),
  }
  const recorders: FakeRecorder[] = []

  class FakeRecorder {
    static isTypeSupported = (type: string) => formats.includes(type)
    state = 'inactive'
    mimeType: string
    ondataavailable: (event: { data: Blob }) => void = () => {}
    onstop = () => {}
    constructor(_: MediaStream, options?: MediaRecorderOptions) {
      media.options.push(options)
      this.mimeType = options?.mimeType ?? ''
      recorders.push(this)
    }
    start() {
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      queueMicrotask(() => {
        this.ondataavailable({ data: new Blob([media.content]) })
        this.onstop()
      })
    }
  }

  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: media.getUserMedia },
  })
  let count = 0
  const { createObjectURL, revokeObjectURL } = URL
  URL.createObjectURL = () => `blob:gravacao-${++count}`
  URL.revokeObjectURL = (url) => void media.revoked.push(url)
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, 'mediaDevices')
    Object.assign(URL, { createObjectURL, revokeObjectURL })
  })
  return media
}
