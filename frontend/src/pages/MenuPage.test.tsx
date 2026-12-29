import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { fakeMedia } from '../test/media'
import { fakeServer, TRAIN, viewingOf } from '../test/movies'

vi.mock('../lib/leave')

const MENU = { name: 'O que você viu ou leu?' }
const MOVIES = { name: 'Que filme você viu?' }

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  vi.mocked(window.scrollTo).mockClear()
})

/** Os cartões do menu inicial ou, dentro de uma seção, as abas do cabeçalho. */
const sections = () => within(screen.getByRole('navigation', { name: 'Seções' }))

async function open(address = '/', heading = MENU) {
  window.history.replaceState(null, '', address)
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', heading)
  return user
}

describe('Menu inicial', () => {
  it('quem entra escolhe entre filmes, animes e livros, nesta ordem', async () => {
    const { calls } = fakeServer()
    await open()

    expect(sections().getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Filmes Onde você viu, que nota deu e o que achou.',
      'Animes Em breve',
      'Livros Em breve',
    ])
    expect(document.title).toBe('Minha Coleção')
    expect(within(screen.getByRole('banner')).getByText('Minha Coleção')).toBeVisible()
    // Quem ainda não escolheu não espera a lista de filmes.
    expect(calls('GET').map(({ path }) => path)).toEqual(['/api/auth/me'])
  })

  it('os cartões bastam: as abas do cabeçalho não aparecem', async () => {
    fakeServer()
    await open()

    expect(within(screen.getByRole('banner')).queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('"Filmes" abre a lista de filmes, do alto da página', async () => {
    fakeServer({ viewings: [viewingOf(TRAIN)] })
    const user = await open()

    await user.click(sections().getByRole('link', { name: /^Filmes/ }))

    expect(await screen.findByRole('heading', MOVIES)).toBeVisible()
    expect(await screen.findByRole('heading', { name: TRAIN.title })).toBeVisible()
    expect(window.location.pathname).toBe('/filmes')
    expect(document.title).toBe('Filmes | Minha Coleção')
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
  })

  it.each(['Animes', 'Livros'])('"%s" fica bloqueado e diz o motivo', async (name) => {
    fakeServer()
    const user = await open()
    const card = sections().getByRole('button', { name: `${name} Em breve` })

    expect(card).toBeDisabled()
    expect(card).toHaveAttribute('title', `${name}: esta seção ainda não está pronta`)
    await user.click(card)
    expect(window.location.pathname).toBe('/')
  })

  it.each(['/animes', '/livros', '/qualquer-coisa'])('"%s" ainda não existe: volta ao menu', async (address) => {
    fakeServer()
    await open(address)

    expect(window.location.pathname).toBe('/')
  })
})

describe('Abas das seções', () => {
  it('dentro de Filmes, mostram onde a pessoa está e o que ainda não abre', async () => {
    fakeServer()
    await open('/filmes', MOVIES)

    expect(sections().getByRole('link', { name: 'Filmes' })).toHaveAttribute('aria-current', 'page')
    expect(sections().getByRole('link', { name: 'Início' })).not.toHaveAttribute('aria-current')
    for (const name of ['Animes', 'Livros']) {
      const tab = sections().getByRole('button', { name: `${name} Em breve` })
      expect(tab).toBeDisabled()
      expect(tab).toHaveAttribute('title', `${name}: esta seção ainda não está pronta`)
    }
  })

  it('"Início" volta ao menu', async () => {
    fakeServer()
    const user = await open('/filmes', MOVIES)

    await user.click(sections().getByRole('link', { name: 'Início' }))

    expect(await screen.findByRole('heading', MENU)).toBeVisible()
    expect(window.location.pathname).toBe('/')
    expect(document.title).toBe('Minha Coleção')
  })
})

describe('Botão Voltar do navegador', () => {
  it('de Filmes, volta ao menu sem mexer na rolagem', async () => {
    fakeServer()
    const user = await open()
    await user.click(sections().getByRole('link', { name: /^Filmes/ }))
    await screen.findByRole('heading', MOVIES)
    vi.mocked(window.scrollTo).mockClear()

    act(() => window.history.back())

    expect(await screen.findByRole('heading', MENU)).toBeVisible()
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('no meio de uma gravação, desliga o microfone: a página não recarrega para fazer isso', async () => {
    const media = fakeMedia()
    fakeServer()
    const user = await open()
    await user.click(sections().getByRole('link', { name: /^Filmes/ }))
    await user.type(await screen.findByLabelText(MOVIES.name), 'zero')
    await user.click(await screen.findByRole('button', { name: /Zero/ }))
    await user.click(screen.getByRole('button', { name: 'Gravar áudio' }))
    await screen.findByRole('button', { name: 'Parar gravação' })
    expect(media.live).toBe(1)

    act(() => window.history.back())

    expect(await screen.findByRole('heading', MENU)).toBeVisible()
    await waitFor(() => expect(media.live).toBe(0))
  })
})
