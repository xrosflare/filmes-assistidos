import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { json } from '../test/api'
import { hintProblems } from '../test/hints'
import { fakeMedia } from '../test/media'
import { fakeServer, heldResponse, TRAIN, viewingOf, ZERO } from '../test/movies'

vi.mock('../lib/leave')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 12) })
  window.history.replaceState(null, '', '/filmes')
})
afterEach(() => {
  vi.useRealTimers()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const field = (name: 'Áudio' | 'Vídeo') => within(screen.getByRole('group', { name }))
const text = () => screen.getByRole('textbox', { name: 'Texto' })
const player = () => document.querySelector('audio, video')
const toast = () => within(screen.getByRole('region', { name: 'Notificações' })).getAllByRole('listitem').at(-1)!
/** O Esc do navegador: o jsdom não o liga ao diálogo. */
const pressEsc = () => {
  const dialog = screen.getByRole<HTMLDialogElement>('dialog')
  const event = new Event('cancel', { cancelable: true })
  act(() => {
    if (dialog.dispatchEvent(event)) dialog.close()
  })
}

async function openApp() {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByLabelText('Que filme você viu?')
  await waitFor(() => expect(screen.queryByText('Carregando os seus filmes…')).not.toBeInTheDocument())
  return user
}

/** Abre um filme novo com o obrigatório já respondido. */
async function newViewing(user: UserEvent) {
  await user.type(screen.getByLabelText('Que filme você viu?'), 'zero')
  await user.click(await screen.findByRole('button', { name: /Zero/ }))
  await user.click(screen.getByRole('radio', { name: 'Cinema' }))
  fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })
}

async function record(user: UserEvent, name: 'Áudio' | 'Vídeo') {
  await user.click(field(name).getByRole('button', { name: /^Gravar/ }))
  await user.click(await field(name).findByRole('button', { name: 'Parar gravação' }))
  await field(name).findByRole('button', { name: 'Gravar de novo' })
}

describe('Crítica no registro', () => {
  it('salva o texto junto com o filme, e só ele basta', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await newViewing(user)

    await user.type(text(), '  Gostei.{Enter}Menos do vilão.  ')
    await user.click(button('Salvar registro'))

    expect(await screen.findByText(/Gostei\.\s+Menos do vilão\./)).toBeVisible()
    expect(calls('POST')[0].body).toMatchObject({ review: 'Gostei.\nMenos do vilão.' })
    expect(calls('PUT')).toEqual([])
  })

  it('é opcional, e a tela diz isso: sem ela, vai vazia', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await newViewing(user)
    expect(screen.getByRole('group', { name: 'O que eu achei:' })).toHaveAccessibleDescription(
      'Escreva, grave um áudio ou um vídeo, se quiser. Só você vê.',
    )

    await user.click(button('Salvar registro'))

    await waitFor(() => expect(calls('POST')[0].body).toMatchObject({ review: null }))
  })

  it('perto do limite, conta as letras que restam', async () => {
    fakeServer()
    const user = await openApp()
    await newViewing(user)
    expect(text()).toHaveAccessibleDescription(/^Até 5\.000 letras/)
    expect(text()).toHaveAttribute('maxlength', '5000')

    fireEvent.change(text(), { target: { value: 'a'.repeat(4990) } })

    expect(text()).toHaveAccessibleDescription('Restam 10 letras.')
  })

  it('grava áudio e vídeo e os envia depois do registro, que lhes dá o endereço', async () => {
    const media = fakeMedia()
    const { calls } = fakeServer()
    const user = await openApp()
    await newViewing(user)

    await record(user, 'Áudio')
    await record(user, 'Vídeo')
    expect(media.live).toBe(0)
    expect(field('Vídeo').getByLabelText('Sua crítica em vídeo')).toHaveAttribute('src', 'blob:gravacao-2')
    expect(hintProblems()).toEqual([])
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const [audio, video] = calls('PUT')
    expect(audio.path).toMatch(/^\/api\/viewings\/v-\d+\/recordings\/audio\?seconds=1$/)
    expect(video.path).toMatch(/\/recordings\/video\?seconds=1$/)
    expect(await (video.body as Blob).text()).toBe('gravação')
    expect(calls('POST')).toHaveLength(1)
    expect(toast()).toHaveAttribute('data-kind', 'success')
    // A memória das gravações locais é devolvida.
    expect(media.revoked).toEqual(['blob:gravacao-1', 'blob:gravacao-2'])
    expect(button(/^Ouvir/)).toBeVisible()
    expect(button(/^Ver vídeo/)).toBeVisible()
  })

  it('mostra que está gravando, deixa cancelar e bloqueia a outra gravação com o motivo', async () => {
    const media = fakeMedia()
    fakeServer()
    const user = await openApp()
    await newViewing(user)

    await user.click(button('Gravar vídeo'))

    expect(await field('Vídeo').findByRole('status')).toHaveTextContent('Gravando')
    expect(field('Vídeo').getByRole('timer')).toHaveTextContent('0:00 de 1:00')
    expect(field('Vídeo').getByTitle('Luz verde: gravando')).toHaveAttribute('data-lamp', 'ok')
    expect(screen.getByLabelText('Imagem da câmera')).toBeInTheDocument()
    expect(button('Parar gravação')).toHaveFocus()
    expect(button('Gravar áudio')).toBeDisabled()
    expect(button('Gravar áudio')).toHaveAttribute('title', 'Termine de gravar o vídeo primeiro')
    expect(hintProblems()).toEqual([])

    await user.click(field('Vídeo').getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(media.live).toBe(0))
    expect(player()).toBeNull()
    expect(button('Gravar vídeo')).toHaveFocus()
    expect(button('Gravar áudio')).toBeEnabled()
  })

  it('enquanto a pessoa não permite, a luz é âmbar e dá para desistir', async () => {
    fakeMedia({ permission: new Promise(() => {}) })
    fakeServer()
    const user = await openApp()
    await newViewing(user)

    await user.click(button('Gravar áudio'))

    expect(field('Áudio').getByRole('status')).toHaveTextContent('Permita usar o microfone')
    expect(field('Áudio').getByTitle(/^Luz âmbar/)).toBeInTheDocument()
    expect(hintProblems()).toEqual([])
    await user.click(field('Áudio').getByRole('button', { name: 'Cancelar' }))
    expect(button('Gravar áudio')).toBeEnabled()
  })

  it('sem permissão, explica como liberar, e a segunda tentativa grava', async () => {
    const media = fakeMedia()
    media.refusal = 'NotAllowedError'
    fakeServer()
    const user = await openApp()
    await newViewing(user)

    await user.click(button('Gravar áudio'))
    expect(await field('Áudio').findByRole('alert')).toHaveTextContent(/não liberou o microfone/)

    media.refusal = null
    await record(user, 'Áudio')
    expect(field('Áudio').queryByRole('alert')).not.toBeInTheDocument()
  })

  it('navegador que não grava: diz por quê, sem botão, e o texto continua valendo', async () => {
    fakeServer()
    const user = await openApp()
    await newViewing(user)

    expect(field('Áudio').getByText(/Este navegador não grava áudio/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Gravar/ })).not.toBeInTheDocument()
    expect(text()).toBeEnabled()
  })

  it('salvar no meio da gravação pede para parar antes, e nada é enviado', async () => {
    fakeMedia()
    const { calls } = fakeServer()
    const user = await openApp()
    await newViewing(user)
    await user.click(button('Gravar áudio'))
    await user.click(await screen.findByRole('button', { name: 'Parar gravação' }).then(() => button('Salvar registro')))

    expect(screen.getByRole('group', { name: 'Áudio' })).toHaveAccessibleDescription(/^Pare a gravação antes de salvar\./)
    expect(toast()).toHaveAttribute('data-kind', 'error')
    expect(button('Parar gravação')).toHaveFocus()
    expect(calls('POST')).toEqual([])
  })

  it('se o vídeo falha, o registro fica, e tentar de novo manda só o que faltou', async () => {
    fakeMedia()
    const server = fakeServer()
    const user = await openApp()
    await newViewing(user)
    await record(user, 'Áudio')
    await record(user, 'Vídeo')
    const put = vi.fn(() => json(507, { message: 'O servidor está sem espaço' }))
    // O id só existe depois do POST: a rota do vídeo é a que falha.
    const create = globalThis.fetch
    vi.stubGlobal('fetch', ((input, init) =>
      put.mock.calls.length === 0 && String(input).includes('/recordings/video')
        ? Promise.resolve(put())
        : create(input, init)) as typeof fetch)

    await user.click(button('Salvar registro'))

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'O registro foi salvo, mas a gravação não. O servidor está sem espaço',
    )
    expect(toast()).toHaveTextContent('O registro foi salvo, mas o vídeo não.')
    expect(toast()).toHaveAttribute('data-kind', 'error')
    expect(field('Vídeo').getByLabelText('Sua crítica em vídeo')).toHaveAttribute('src', 'blob:gravacao-2')

    await user.click(button('Salvar registro'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    expect(server.calls('POST')).toHaveLength(1)
    expect(server.calls('PUT').map(({ path }) => path.replace(/v-\d+/, 'v'))).toEqual([
      '/api/viewings/v/recordings/audio?seconds=1',
      '/api/viewings/v',
      '/api/viewings/v/recordings/video?seconds=1',
    ])
    expect(server.state.viewings).toHaveLength(1)
    expect(server.state.viewings[0]).toMatchObject({ audio: { seconds: 1 }, video: { seconds: 1 } })
  })
})

describe('Editar a crítica', () => {
  const seen = () => viewingOf(TRAIN, { review: 'Boa.', audio: { id: 'a1', seconds: 92 } })
  const edit = async (user: UserEvent) => user.click(button(/^Editar/))

  it('abre com o que foi salvo; sem mexer, só o registro vai', async () => {
    fakeMedia()
    const { calls } = fakeServer({ viewings: [seen()] })
    const user = await openApp()
    await edit(user)

    expect(text()).toHaveValue('Boa.')
    expect(player()).toHaveAttribute('src', '/api/recordings/a1')
    expect(field('Áudio').getByText('1:32')).toBeVisible()
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(calls('PUT')).toHaveLength(1))
    expect(calls('PUT')[0].body).toMatchObject({ review: 'Boa.' })
    expect(calls('DELETE')).toEqual([])
  })

  it('exclui o áudio só ao salvar, e dá para voltar atrás', async () => {
    fakeMedia()
    const viewing = seen()
    const { calls } = fakeServer({ viewings: [viewing] })
    const user = await openApp()
    await edit(user)

    await user.click(button('Excluir áudio'))
    expect(field('Áudio').getByText(/será excluído quando você salvar/)).toBeVisible()
    expect(player()).toBeNull()
    await user.click(button('Manter áudio'))
    expect(player()).toHaveAttribute('src', '/api/recordings/a1')
    expect(calls('DELETE')).toEqual([])

    await user.click(button('Excluir áudio'))
    await user.click(button('Salvar registro'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls('DELETE')).toEqual([{ path: `/api/viewings/${viewing.id}/recordings/audio`, body: undefined }])
    expect(screen.queryByRole('button', { name: /^Ouvir/ })).not.toBeInTheDocument()
  })

  it('se o áudio já tinha sido excluído em outra aba, salvar não falha por isso', async () => {
    fakeMedia()
    const viewing = seen()
    fakeServer({
      viewings: [viewing],
      answers: {
        [`DELETE /api/viewings/${viewing.id}/recordings/audio`]: () => json(404, { message: 'Gravação não encontrada' }),
      },
    })
    const user = await openApp()
    await edit(user)
    await user.click(button('Excluir áudio'))

    await user.click(button('Salvar registro'))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(toast()).toHaveAttribute('data-kind', 'success')
  })

  it('num navegador que não grava, ainda dá para ouvir e excluir o que foi salvo', async () => {
    fakeServer({ viewings: [seen()] })
    const user = await openApp()
    await edit(user)

    expect(player()).toHaveAttribute('src', '/api/recordings/a1')
    expect(screen.queryByRole('button', { name: /^Gravar/ })).not.toBeInTheDocument()
    await user.click(button('Excluir áudio'))

    expect(field('Áudio').getByText(/será excluído quando você salvar/)).toBeVisible()
  })

  it('descartar a gravação nova volta à que estava salva', async () => {
    fakeMedia()
    fakeServer({ viewings: [seen()] })
    const user = await openApp()
    await edit(user)
    await record2(user)
    expect(player()).toHaveAttribute('src', 'blob:gravacao-1')

    await user.click(button('Descartar gravação'))

    expect(player()).toHaveAttribute('src', '/api/recordings/a1')
  })

  /** Regrava o áudio que já existe. */
  async function record2(user: UserEvent) {
    await user.click(button('Gravar de novo'))
    await user.click(await screen.findByRole('button', { name: 'Parar gravação' }))
    await screen.findByRole('button', { name: 'Descartar gravação' })
  }

  it('enquanto salva, os botões das gravações esperam', async () => {
    fakeMedia()
    const viewing = seen()
    const { answer, release } = heldResponse()
    fakeServer({ viewings: [viewing], answers: { [`PUT /api/viewings/${viewing.id}`]: answer } })
    const user = await openApp()
    await edit(user)

    await user.click(button('Salvar registro'))

    for (const name of ['Gravar de novo', 'Excluir áudio', 'Gravar vídeo']) {
      expect(button(name)).toBeDisabled()
      expect(button(name)).toHaveAttribute('title', 'Espere: o registro está sendo salvo')
    }
    expect(hintProblems()).toEqual([])
    await act(async () => release(json(500, {})))
  })
})

describe('Fechar com a crítica por salvar', () => {
  it.each([
    ['botão Fechar', (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Fechar' }))],
    ['Esc', async () => pressEsc()],
  ])('%s: pergunta antes, e continuar mantém tudo', async (_, leave) => {
    const media = fakeMedia()
    fakeServer()
    const user = await openApp()
    await newViewing(user)
    await record(user, 'Áudio')

    await leave(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Fechar sem salvar?')
    expect(button('Continuar aqui')).toHaveFocus()
    expect(hintProblems()).toEqual([])
    await user.click(button('Continuar aqui'))
    expect(player()).toHaveAttribute('src', 'blob:gravacao-1')

    await leave(user)
    await user.click(button('Fechar sem salvar'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(media.revoked).toEqual(['blob:gravacao-1'])
  })

  it('gravando, fechar sem salvar desliga a câmera', async () => {
    const media = fakeMedia()
    fakeServer()
    const user = await openApp()
    await newViewing(user)
    await user.click(button('Gravar vídeo'))
    await screen.findByRole('button', { name: 'Parar gravação' })

    await user.click(button('Fechar'))
    await user.click(button('Fechar sem salvar'))

    await waitFor(() => expect(media.live).toBe(0))
  })

  it('sem crítica por salvar, fecha direto', async () => {
    fakeServer({ viewings: [viewingOf(ZERO, { review: 'Boa.' })] })
    const user = await openApp()
    await user.click(button(/^Editar/))

    await user.click(button('Fechar'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Crítica na lista', () => {
  it('texto comprido aparece cortado, com "Ler mais"', async () => {
    const review = `${'Uma palavra de cada vez. '.repeat(12)}Fim da crítica.`
    fakeServer({ viewings: [viewingOf(ZERO, { review })] })
    const user = await openApp()
    expect(screen.queryByText(/Fim da crítica/)).not.toBeInTheDocument()

    await user.click(button('Ler mais'))
    expect(screen.getByText(/Fim da crítica/)).toBeVisible()
    expect(button('Ler menos')).toHaveAttribute('aria-expanded', 'true')

    await user.click(button('Ler menos'))
    expect(screen.queryByText(/Fim da crítica/)).not.toBeInTheDocument()
  })

  it('texto curto aparece inteiro, sem botão, e registro sem crítica não mostra nada', async () => {
    fakeServer({ viewings: [viewingOf(ZERO, { review: 'Boa.' }), viewingOf(TRAIN)] })
    await openApp()

    expect(screen.getByText('Boa.')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Ler|Ouvir|Ver vídeo/ })).not.toBeInTheDocument()
  })

  it('abre uma gravação por vez, tocando, e fecha no mesmo botão', async () => {
    fakeServer({
      viewings: [
        viewingOf(ZERO, { audio: { id: 'a1', seconds: 92 }, video: { id: 'v1', seconds: 7 } }),
        viewingOf(TRAIN, { audio: { id: 'a2', seconds: 60 } }),
      ],
    })
    const user = await openApp()
    expect(hintProblems()).toEqual([])
    expect(player()).toBeNull()

    await user.click(button('Ouvir 1:32'))
    expect(player()).toHaveAttribute('src', '/api/recordings/a1')
    expect(player()).toHaveAttribute('autoplay')

    await user.click(button('Ver vídeo 0:07'))
    expect(document.querySelectorAll('audio, video')).toHaveLength(1)
    expect(player()?.tagName).toBe('VIDEO')

    await user.click(button('Ouvir 1:00'))
    expect(document.querySelectorAll('audio, video')).toHaveLength(1)
    expect(player()).toHaveAttribute('src', '/api/recordings/a2')
    expect(hintProblems()).toEqual([])

    await user.click(button('Fechar áudio 1:00'))
    expect(player()).toBeNull()
  })

  it('se o arquivo não abre, diz o que fazer', async () => {
    fakeServer({ viewings: [viewingOf(ZERO, { video: { id: 'v1', seconds: 7 } })] })
    const user = await openApp()
    await user.click(button('Ver vídeo 0:07'))

    fireEvent.error(player()!)

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível abrir o vídeo.')
  })
})
