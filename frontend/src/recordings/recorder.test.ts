import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeMedia, MP4_AUDIO, MP4_VIDEO } from '../test/media'
import { recordingBlocker, startRecording } from './recorder'

const handlers = () => ({ onStart: vi.fn(), onTick: vi.fn(), onDone: vi.fn(), onProblem: vi.fn() })

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Deixa andar o que já está resolvido (permissão, fim da gravação). */
const settle = () => vi.advanceTimersByTimeAsync(0)

describe('startRecording', () => {
  it('grava, conta o tempo e entrega o arquivo com a duração, desligando o microfone', async () => {
    const media = fakeMedia()
    const on = handlers()

    const recorder = startRecording('audio', on)
    await settle()
    expect(on.onStart).toHaveBeenCalledOnce()
    expect(media.live).toBe(1)
    await vi.advanceTimersByTimeAsync(7600)
    expect(on.onTick).toHaveBeenLastCalledWith(7.6)
    recorder.stop()
    await settle()

    const [{ blob, seconds, url }] = on.onDone.mock.calls[0]
    expect(seconds).toBe(7)
    expect(blob.type).toBe(MP4_AUDIO)
    expect(await blob.text()).toBe('gravação')
    expect(url).toBe('blob:gravacao-1')
    expect(media.live).toBe(0)
    expect(media.getUserMedia).toHaveBeenCalledWith({ audio: true })
  })

  it.each([
    ['audio', 120],
    ['video', 60],
  ] as const)('%s para sozinho em %d segundos', async (kind, limit) => {
    const media = fakeMedia()
    const on = handlers()
    startRecording(kind, on)
    await settle()

    await vi.advanceTimersByTimeAsync(limit * 1000 - 1)
    expect(on.onDone).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)

    expect(on.onDone).toHaveBeenCalledWith(expect.objectContaining({ seconds: limit }))
    expect(media.live).toBe(0)
  })

  it('se o microfone é desconectado, entrega o que já foi gravado', async () => {
    const media = fakeMedia()
    const on = handlers()
    startRecording('audio', on)
    await vi.advanceTimersByTimeAsync(3000)

    media.unplug()
    await settle()

    expect(on.onDone).toHaveBeenCalledWith(expect.objectContaining({ seconds: 3 }))
  })

  it('cancelada, desliga tudo e não entrega nada', async () => {
    const media = fakeMedia()
    const on = handlers()
    const recorder = startRecording('video', on)
    await vi.advanceTimersByTimeAsync(3000)

    recorder.cancel()
    await settle()

    expect(media.live).toBe(0)
    expect(on.onDone).not.toHaveBeenCalled()
    expect(on.onProblem).not.toHaveBeenCalled()
  })

  it('cancelada antes de a pessoa permitir, a câmera não fica ligada', async () => {
    let allow!: () => void
    const media = fakeMedia({ permission: new Promise((resolve) => (allow = resolve)) })
    const on = handlers()
    const recorder = startRecording('video', on)
    await settle()

    recorder.cancel()
    allow()
    await settle()

    expect(media.live).toBe(0)
    expect(on.onStart).not.toHaveBeenCalled()
  })

  it.each([
    ['audio', 'NotAllowedError', /não liberou o microfone\. Permita o acesso/],
    ['video', 'NotAllowedError', /não liberou a câmera e o microfone/],
    ['audio', 'NotFoundError', /Nenhum microfone encontrado/],
    ['video', 'NotFoundError', /O vídeo precisa dos dois/],
    ['video', 'NotReadableError', /Feche outros programas/],
    ['audio', 'TypeError', /Não foi possível gravar o áudio/],
  ] as const)('%s com %s: diz o que fazer', async (kind, name, message) => {
    fakeMedia().refusal = name
    const on = handlers()

    startRecording(kind, on)
    await settle()

    expect(on.onProblem).toHaveBeenCalledWith(expect.stringMatching(message))
  })

  it('gravação vazia ou acima do limite de tamanho não é entregue', async () => {
    const media = fakeMedia()
    for (const [content, message] of [
      ['', /vazia/],
      [new Uint8Array(8 * 1024 * 1024 + 1), /grande demais/],
    ] as const) {
      media.content = content
      const on = handlers()
      const recorder = startRecording('audio', on)
      await settle()
      recorder.stop()
      await settle()
      expect(on.onProblem).toHaveBeenCalledWith(expect.stringMatching(message))
      expect(on.onDone).not.toHaveBeenCalled()
    }
  })

  it('escolhe o primeiro formato que o navegador grava', async () => {
    const media = fakeMedia({ formats: ['audio/webm', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus'] })
    startRecording('audio', handlers())
    await settle()

    expect(media.options[0]).toMatchObject({ mimeType: 'audio/ogg;codecs=opus' })
  })
})

describe('recordingBlocker', () => {
  it('com câmera, microfone e formato, não há impedimento', () => {
    fakeMedia({ formats: [MP4_VIDEO] })
    expect(recordingBlocker('video')).toBeNull()
    expect(recordingBlocker('audio')).toMatch(/^Este navegador não grava áudio\. Use/)
  })

  it('sem suporte nenhum, sugere outro navegador', () => {
    expect(recordingBlocker('video')).toMatch(/^Este navegador não grava vídeo\. Use/)
  })

  it('em http fora do localhost, diz que falta o https', () => {
    fakeMedia()
    vi.stubGlobal('isSecureContext', false)
    expect(recordingBlocker('audio')).toBe('Para gravar o áudio, abra o site por https ou em http://localhost.')
  })
})
