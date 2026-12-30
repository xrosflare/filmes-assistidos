import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { leaveFor } from './lib/leave'
import { json } from './test/api'
import {
  ANA,
  BRUNO,
  CENTRAL_SIGN_OUT,
  DEV_ANA,
  DEV_BRUNO,
  fakeServer,
  heldResponse,
  TRAIN,
  viewingOf,
  ZERO,
} from './test/movies'

// O jsdom não navega: o teste confere para onde o app mandaria o navegador.
vi.mock('./lib/leave')

const NOW = new Date(2026, 11, 26, 12)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  window.history.replaceState(null, '', '/')
  vi.mocked(leaveFor).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Os avisos na tela, com a cor da lâmpada (`data-kind`). */
const toasts = () => within(screen.getByRole('region', { name: 'Notificações' })).getAllByRole('listitem')

const SEEN = [viewingOf(TRAIN)]
/** O menu inicial, onde cai quem entra. */
const MAIN = { name: 'O que você viu ou leu?' }
const MOVIES = { name: 'Que filme você viu?' }

/** Abre o app já com sessão e espera o menu inicial. */
async function openApp() {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', MAIN)
  return user
}

/** Abre direto na seção Filmes, como quem guardou o endereço. */
async function openMovies() {
  window.history.replaceState(null, '', '/filmes')
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', MOVIES)
  return user
}

/** A ida à Central, com a página de volta e a marca de quem acabou de entrar. */
const loginTo = (path: string) => `/api/auth/oidc/central/login?redirectTo=${encodeURIComponent(`${path}#entrou`)}`

/** A aba volta para a frente. */
const showTab = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

describe('Entrada pela Central', () => {
  it('sem sessão, vai para a Central sem mostrar nada do app', async () => {
    fakeServer({ user: null })
    render(<App />)

    expect(await screen.findByText('Só um instante…')).toBeVisible()
    expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/'))
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('pede para voltar à página que a pessoa abriu', async () => {
    window.history.replaceState(null, '', '/filmes?x=1')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/filmes?x=1')))
  })

  it('com sessão, mostra o nome que veio da Central', async () => {
    fakeServer({ user: { ...ANA, username: null } })
    await openApp()

    expect(screen.getByText('Ana Souza')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Voltar para a Central' })).toHaveAttribute('href', '/api/auth/central')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('voltou da Central e a sessão não ficou: explica, em vez de ir e voltar para sempre', async () => {
    window.history.replaceState(null, '', '/?x=1#entrou')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith('/nao-entrou?motivo=sessao'))
  })

  it('voltou da Central com a sessão aberta: a marca sai do endereço', async () => {
    window.history.replaceState(null, '', '/?x=1#entrou')
    const server = fakeServer({ viewings: SEEN })
    render(<App />)
    expect(await screen.findByRole('heading', MAIN)).toBeVisible()
    expect(window.location.hash).toBe('')
    expect(window.location.search).toBe('?x=1')

    // Perder a sessão depois disso é um login novo, não a volta que falhou.
    server.state.user = null
    await showTab()
    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/?x=1')))
  })

  it('com a Central fora do ar, mostra o motivo e deixa tentar de novo', async () => {
    const message = 'A Central não respondeu. Tente de novo em instantes.'
    const server = fakeServer({ viewings: SEEN, answers: { 'GET /api/auth/me': () => json(503, { message }) } })
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(leaveFor).not.toHaveBeenCalled()

    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', MAIN)).toBeVisible()
  })
})

describe('Sessão', () => {
  it('"Sair" encerra a sessão aqui e segue para a saída da Central', async () => {
    const { calls } = fakeServer({ viewings: SEEN })
    const user = await openApp()

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(CENTRAL_SIGN_OUT))
    expect(calls('POST')).toEqual([{ path: '/api/auth/logout', body: undefined }])
    expect(screen.queryByRole('heading', MAIN)).not.toBeInTheDocument()
  })

  it('enquanto sai, o botão fica bloqueado; se falhar, avisa e a pessoa continua dentro', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'POST /api/auth/logout': answer } })
    const user = await openApp()

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(screen.getByRole('button', { name: 'Saindo…' })).toBeDisabled()
    await act(async () => release(json(503, { message: 'A Central não respondeu.' })))

    expect(await screen.findByRole('button', { name: 'Sair' })).toBeEnabled()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível sair.')
    expect(toasts()[0]).toHaveTextContent('A Central não respondeu.')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('sessão encerrada no servidor: aviso âmbar, e vai para a Central uma vez só', async () => {
    const { answer, release } = heldResponse()
    const server = fakeServer({ viewings: SEEN, answers: { 'GET /api/movies/2': answer } })
    const user = await openMovies()
    await user.type(screen.getByLabelText(MOVIES.name), 'zero')
    await user.click(await screen.findByRole('button', { name: /Zero/ }))
    await user.click(screen.getByRole('radio', { name: 'Cinema' }))
    fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })

    server.state.user = null
    // Duas chamadas voltam com 401: a de salvar e a das notas, que estava em andamento.
    await user.click(screen.getByRole('button', { name: 'Salvar registro' }))
    expect(await screen.findByText('Só um instante…')).toBeVisible()
    await act(async () => release(json(401, { message: 'Unauthorized' })))

    expect(leaveFor).toHaveBeenCalledOnce()
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toHaveAttribute('data-kind', 'warning')
    expect(toasts()[0]).toHaveTextContent('Sua sessão terminou')
  })

  it('quem saiu em outra aba perde a lista assim que volta para esta', async () => {
    const server = fakeServer({ viewings: SEEN })
    await openMovies()

    server.state.user = null
    await showTab()

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/filmes')))
    expect(screen.queryByRole('heading', MOVIES)).not.toBeInTheDocument()
  })

  it('outra conta entrou em outra aba: a tela passa a ser a dela', async () => {
    const server = fakeServer({ viewings: SEEN })
    await openMovies()

    server.state.user = BRUNO
    server.state.viewings = [viewingOf(ZERO)]
    await showTab()

    expect(await screen.findByText('Bruno Lima')).toBeVisible()
    expect(await screen.findByRole('heading', { name: 'Zero' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: TRAIN.title })).not.toBeInTheDocument()
  })

  it('Central fora do ar com o app aberto: voltar para a aba não tira a pessoa da tela', async () => {
    const server = fakeServer({ viewings: SEEN })
    await openMovies()

    server.state.answers = { 'GET /api/auth/me': () => json(503, { message: 'A Central não respondeu.' }) }
    await showTab()

    expect(screen.getByRole('heading', MOVIES)).toBeVisible()
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('o botão Voltar do navegador não mostra o app de quem já saiu', async () => {
    const server = fakeServer({ viewings: SEEN })
    const user = await openApp()
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByText('Só um instante…')

    server.state.user = null
    await act(async () => void window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))

    await waitFor(() => expect(leaveFor).toHaveBeenLastCalledWith(loginTo('/')))
    expect(screen.queryByRole('heading', MAIN)).not.toBeInTheDocument()
  })
})

describe('Páginas fora do app', () => {
  it('"/saiu" confirma a saída e não abre o login sozinha', async () => {
    window.history.replaceState(null, '', '/saiu')
    const { calls } = fakeServer({ user: null })
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Você saiu' })).toBeVisible()
    expect(screen.getByText(/na Central e nos outros apps que estavam abertos/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Entrar de novo' })).toHaveAttribute('href', loginTo('/'))
    expect(calls('GET')).toEqual([])
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it.each([
    ['?motivo=central', 'A Central não respondeu'],
    ['?motivo=recusado', 'A Central não liberou a sua entrada'],
    ['?motivo=expirou', 'O pedido de login venceu'],
    ['?motivo=sessao', 'O navegador não guardou a sua entrada'],
    ['?motivo=<b>oi</b>', 'O login foi interrompido'],
    ['', 'O login foi interrompido'],
  ])('"/nao-entrou%s" explica o que houve', (search, text) => {
    window.history.replaceState(null, '', `/nao-entrou${search}`)
    const { calls } = fakeServer({ user: null })
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Não deu para entrar' })).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(text)
    expect(screen.getByRole('link', { name: 'Tentar de novo' })).toHaveAttribute('href', loginTo('/'))
    expect(calls('GET')).toEqual([])
  })
})

describe('Modo DEV', () => {
  const devUsers = [DEV_ANA, DEV_BRUNO]

  /** Abre a tela de escolha, para onde a API leva quem está sem sessão. */
  async function openChoice(address = '/entrar') {
    window.history.replaceState(null, '', address)
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('heading', { name: 'Quem está assistindo?' })
    return user
  }

  it('escolher um usuário fictício abre o menu inicial, sem passar pela Central', async () => {
    const { calls } = fakeServer({ user: null, devUsers, viewings: SEEN })
    const user = await openChoice()
    expect(screen.getByText(/sem senha e sem a Central/)).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Bruno Lima' }))

    expect(await screen.findByRole('heading', MAIN)).toBeVisible()
    expect(screen.getByText('Bruno Lima')).toBeVisible()
    expect(calls('POST')).toEqual([{ path: '/api/auth/dev/login', body: { userId: DEV_BRUNO.id } }])
    expect(window.location.pathname).toBe('/')
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('o cabeçalho avisa que é o modo DEV, no lugar do atalho da Central', async () => {
    fakeServer({ user: DEV_ANA, devUsers })
    await openApp()

    expect(screen.getByText('Modo DEV')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Voltar para a Central' })).not.toBeInTheDocument()
  })

  it('volta à página que a pessoa tinha aberto, sem a marca no endereço', async () => {
    fakeServer({ user: null, devUsers })
    const user = await openChoice(`/entrar?voltar=${encodeURIComponent('/filmes?x=1#entrou')}`)

    await user.click(screen.getByRole('button', { name: 'Ana Souza' }))

    expect(await screen.findByRole('heading', MOVIES)).toBeVisible()
    await waitFor(() => expect(window.location.hash).toBe(''))
    expect(window.location.pathname + window.location.search).toBe('/filmes?x=1')
  })

  it.each(['https://malicioso.exemplo.com', '//malicioso.exemplo.com', '/\\malicioso.exemplo.com', '/\t/malicioso', ''])(
    'não sai do site por causa de "?voltar=%s"',
    async (back) => {
      fakeServer({ user: null, devUsers })
      const user = await openChoice(`/entrar?voltar=${encodeURIComponent(back)}`)

      await user.click(screen.getByRole('button', { name: 'Ana Souza' }))

      expect(await screen.findByRole('heading', MAIN)).toBeVisible()
      expect(window.location.pathname).toBe('/')
    },
  )

  it('enquanto entra, os botões ficam bloqueados; se falhar, avisa em vermelho', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ user: null, devUsers, answers: { 'POST /api/auth/dev/login': answer } })
    const user = await openChoice()

    await user.click(screen.getByRole('button', { name: 'Ana Souza' }))
    expect(screen.getByRole('button', { name: 'Entrando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bruno Lima' })).toBeDisabled()
    await act(async () => release(json(500, { message: 'O banco não respondeu.' })))

    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível entrar.')
    expect(toasts()[0]).toHaveTextContent('O banco não respondeu.')
  })

  it('"Sair" volta à escolha', async () => {
    fakeServer({ user: DEV_ANA, devUsers })
    const user = await openApp()

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith('/entrar'))
  })

  it('se a lista não carregar, explica e deixa tentar de novo', async () => {
    window.history.replaceState(null, '', '/entrar')
    const server = fakeServer({
      user: null,
      devUsers,
      answers: { 'GET /api/auth/dev/users': () => json(500, { message: 'Erro' }) },
    })
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Confira se a API está rodando')

    server.state.answers = {}
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
  })

  it('em PROD a tela não existe: leva ao app, que vai para a Central', async () => {
    window.history.replaceState(null, '', '/entrar')
    fakeServer({ user: null })
    render(<App />)

    await waitFor(() => expect(leaveFor).toHaveBeenCalledExactlyOnceWith(loginTo('/')))
    expect(screen.queryByRole('heading', { name: 'Quem está assistindo?' })).not.toBeInTheDocument()
  })
})

describe('Tema', () => {
  it('o interruptor liga o modo escuro e lembra a escolha', async () => {
    fakeServer()
    const user = await openApp()

    await user.click(screen.getByRole('switch', { name: 'Modo escuro' }))

    expect(screen.getByRole('switch', { name: 'Modo escuro' })).toBeChecked()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('movies.theme')).toBe('dark')
  })
})
