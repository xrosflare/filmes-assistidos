import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { json } from './test/api'
import { hintProblems } from './test/hints'
import { DEV_ANA, DEV_BRUNO, fakeServer, heldResponse, TRAIN, UNRELEASED, viewingOf, ZERO } from './test/movies'

vi.mock('./lib/leave')

const failure = () => json(500, {})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 12) })
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  vi.useRealTimers()
})

function open(address = '/') {
  window.history.replaceState(null, '', address)
  render(<App />)
  return userEvent.setup()
}

async function openApp() {
  const user = open('/filmes')
  await screen.findByLabelText('Que filme você viu?')
  await waitFor(() => expect(screen.queryByText('Carregando os seus filmes…')).not.toBeInTheDocument())
  return user
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const search = (user: UserEvent, query: string) => user.type(screen.getByLabelText('Que filme você viu?'), query)

describe('Toda tela tem dica no que não se explica sozinho', () => {
  it('menu inicial', async () => {
    fakeServer()
    open()

    expect(await screen.findByRole('heading', { name: 'O que você viu ou leu?' })).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('lista com registros de todos os lugares, com e sem notas', async () => {
    fakeServer({
      viewings: [
        viewingOf(TRAIN, { watchedOn: '2026-12-24' }),
        viewingOf(TRAIN, { place: 'cinema', platform: null }),
        viewingOf(ZERO, { place: 'tv', platform: null }),
        viewingOf(UNRELEASED, { place: 'other', platform: null }),
      ],
    })
    await openApp()

    expect(hintProblems()).toEqual([])
  })

  it('lista vazia, no modo DEV, e lista que não carregou', async () => {
    const server = fakeServer({ user: DEV_ANA, devUsers: [DEV_ANA], answers: { 'GET /api/viewings': failure } })
    const user = await openApp()
    expect(screen.getByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])

    server.state.answers = {}
    await user.click(button('Tentar de novo'))
    expect(await screen.findByText(/Sua lista está vazia/)).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('busca com filmes de exemplo, sem nenhum e com erro', async () => {
    const server = fakeServer({ sample: true, viewings: [viewingOf(TRAIN)] })
    const user = await openApp()
    await search(user, 'trem')
    expect(await screen.findByRole('list', { name: 'Filmes encontrados' })).toBeVisible()
    expect(hintProblems()).toEqual([])

    await search(user, 'xyz')
    expect(await screen.findByText(/Nenhum filme de exemplo/)).toBeVisible()
    expect(hintProblems()).toEqual([])

    server.state.answers = { 'GET /api/movies/search': failure }
    await search(user, 'w')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('registro novo (com plataforma digitada e erros), edição e confirmação de excluir', async () => {
    fakeServer({ viewings: [viewingOf(ZERO)] })
    const user = await openApp()
    await search(user, 'marte')
    await user.click(await screen.findByRole('button', { name: /Marte/ }))
    expect(hintProblems()).toEqual([])
    await user.click(screen.getByRole('radio', { name: 'Streaming' }))
    await user.click(screen.getByRole('radio', { name: 'Outra' }))
    await user.click(button('Salvar registro'))
    expect(screen.getByText('Digite o nome da plataforma.')).toBeVisible()
    expect(hintProblems()).toEqual([])
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }))

    await user.click(button(/^Editar “Zero”/))
    expect(hintProblems()).toEqual([])
    await user.click(button('Excluir registro'))
    expect(button('Excluir de vez')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it.each([
    ['/saiu', 'Você saiu'],
    ['/nao-entrou?motivo=central', 'Não deu para entrar'],
  ])('%s', (address, heading) => {
    fakeServer({ user: null })
    open(address)

    expect(screen.getByRole('heading', { name: heading })).toBeVisible()
    expect(hintProblems()).toEqual([])
  })

  it('escolha do usuário no modo DEV, carregada e com erro', async () => {
    const server = fakeServer({
      user: null,
      devUsers: [DEV_ANA, DEV_BRUNO],
      answers: { 'GET /api/auth/dev/users': failure },
    })
    const user = open('/entrar')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])

    server.state.answers = {}
    await user.click(button('Tentar de novo'))
    expect(await screen.findByRole('button', { name: 'Ana Souza' })).toBeEnabled()
    expect(hintProblems()).toEqual([])
  })

  it('app que não abriu', async () => {
    fakeServer({ answers: { 'GET /api/auth/me': () => json(503, { message: 'A Central não respondeu.' }) } })
    open()

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(hintProblems()).toEqual([])
  })
})

describe('Botão bloqueado enquanto a ação corre: a dica diz o motivo', () => {
  /** A ação fica parada: confere a dica dos botões, e só então a API responde (com erro). */
  async function whileWaiting(release: (response: Response) => void, names: string[], hint: string) {
    for (const name of names) {
      expect(button(name)).toBeDisabled()
      expect(button(name)).toHaveAttribute('title', hint)
    }
    expect(hintProblems()).toEqual([])
    await act(async () => release(failure()))
  }

  it('salvar', async () => {
    const { answer, release } = heldResponse()
    const seen = viewingOf(ZERO)
    fakeServer({ viewings: [seen], answers: { [`PUT /api/viewings/${seen.id}`]: answer } })
    const user = await openApp()
    await user.click(button(/^Editar “Zero”/))
    expect(button('Salvar registro')).toHaveAttribute('title', 'Salvar as mudanças')

    await user.click(button('Salvar registro'))
    await whileWaiting(release, ['Salvando…', 'Excluir registro'], 'Espere: o registro está sendo salvo')
  })

  it('excluir', async () => {
    const { answer, release } = heldResponse()
    const seen = viewingOf(ZERO)
    fakeServer({ viewings: [seen], answers: { [`DELETE /api/viewings/${seen.id}`]: answer } })
    const user = await openApp()
    await user.click(button(/^Editar “Zero”/))
    await user.click(button('Excluir registro'))

    await user.click(button('Excluir de vez'))
    await whileWaiting(release, ['Excluindo…', 'Manter registro'], 'Espere: o registro está sendo excluído')
  })

  it('sair', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'POST /api/auth/logout': answer } })
    const user = await openApp()

    await user.click(button('Sair'))
    await whileWaiting(release, ['Saindo…'], 'Espere: a sessão está sendo encerrada')
  })

  it('entrar, no modo DEV', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ user: null, devUsers: [DEV_ANA, DEV_BRUNO], answers: { 'POST /api/auth/dev/login': answer } })
    const user = open('/entrar')

    await user.click(await screen.findByRole('button', { name: 'Ana Souza' }))
    await whileWaiting(release, ['Entrando…', 'Bruno Lima'], 'Espere: a entrada está em andamento')
  })
})

describe('O que a dica diz', () => {
  it('na lista, onde foi visto e o que cada sinal marca', async () => {
    fakeServer({ viewings: [viewingOf(TRAIN)] })
    await openApp()

    // Só o conteúdo: as abas do cabeçalho também são uma lista.
    const seen = within(screen.getByRole('main')).getByRole('listitem')
    expect(within(seen).getByText('Netflix')).toHaveAttribute('title', 'Onde você viu: Streaming')
    expect(within(seen).getByTitle('Você: 8,5')).toBeInTheDocument()
    expect(within(seen).getByTitle('IMDb: 8,1')).toBeInTheDocument()
    expect(within(seen).getByTitle('Rotten Tomatoes: 92%')).toBeInTheDocument()
  })

  it('no "Sair", avisa que a saída vale também para a Central; no modo DEV, que volta à escolha', async () => {
    const server = fakeServer()
    await openApp()
    expect(button('Sair')).toHaveAttribute('title', 'Encerrar a sessão aqui, na Central e nos outros sistemas')

    server.state.user = DEV_BRUNO
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    await screen.findByText('Bruno Lima')
    expect(button('Sair')).toHaveAttribute('title', 'Encerrar a sessão e escolher outro usuário')
    expect(screen.getByText('Modo DEV')).toHaveAttribute('title', 'Usuários de teste: a entrada não passa pela Central')
  })
})
