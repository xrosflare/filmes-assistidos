import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { fakeMedia } from '../test/media'
import { json } from '../test/api'
import { fakeServer, TRAIN, viewingOf } from '../test/movies'
import { fakePhone } from '../test/screen'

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
    expect(calls('GET').map(({ path }) => path)).toEqual(['/api/auth/me', '/api/covers'])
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

describe('Capas no fundo dos cartões', () => {
  const cover = (name: string) => ({ small: `https://capas.exemplo/342/${name}`, large: `https://capas.exemplo/780/${name}` })
  /** A capa de cada cartão, na ordem do menu; `null` sem capa. */
  const covers = () =>
    sections()
      .getAllByRole('listitem')
      .map((item) => item.querySelector('img')?.getAttribute('src') ?? null)
  const ALICE = expect.stringContaining('alice-1865-780')

  it('Filmes e Animes mostram as que a API manda; Livros, a que vem com o app', async () => {
    fakeServer({ covers: { movies: cover('visto.jpg'), anime: cover('anime.jpg') } })
    await open()

    await waitFor(() =>
      expect(covers()).toEqual(['https://capas.exemplo/780/visto.jpg', 'https://capas.exemplo/780/anime.jpg', ALICE]),
    )
    const [first] = sections().getAllByRole('listitem')
    expect(first.querySelector('img')).toHaveAttribute(
      'srcset',
      'https://capas.exemplo/342/visto.jpg 342w, https://capas.exemplo/780/visto.jpg 780w',
    )
    // Só desenho: quem ouve a tela escuta o nome da seção, não o endereço da imagem.
    expect(sections().queryByRole('img')).not.toBeInTheDocument()
  })

  it('se a API falhar, o menu funciona igual, sem capa e sem aviso', async () => {
    const { calls } = fakeServer({ answers: { 'GET /api/covers': () => json(500, {}) } })
    const user = await open()
    await waitFor(() => expect(calls('GET').map(({ path }) => path)).toContain('/api/covers'))

    expect(covers()).toEqual([null, null, ALICE])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
    await user.click(sections().getByRole('link', { name: /^Filmes/ }))
    expect(await screen.findByRole('heading', MOVIES)).toBeVisible()
  })

  it('imagem que não carrega some, e o cartão fica', async () => {
    fakeServer({ covers: { movies: cover('sumiu.jpg'), anime: null } })
    await open()
    await waitFor(() => expect(covers()[0]).not.toBeNull())

    fireEvent.error(sections().getAllByRole('listitem')[0].querySelector('img')!)

    expect(covers()).toEqual([null, null, ALICE])
    expect(sections().getByRole('link', { name: /^Filmes/ })).toBeVisible()
  })

  it('ao voltar para o menu, a capa acompanha o último filme registrado', async () => {
    const server = fakeServer({ covers: { movies: cover('antes.jpg'), anime: null } })
    const user = await open()
    await waitFor(() => expect(covers()[0]).toContain('antes.jpg'))
    await user.click(sections().getByRole('link', { name: /^Filmes/ }))
    await screen.findByRole('heading', MOVIES)

    server.state.covers = { movies: cover('depois.jpg'), anime: null }
    await user.click(sections().getByRole('link', { name: 'Início' }))

    await waitFor(() => expect(covers()[0]).toContain('depois.jpg'))
  })
})

describe('Título que se completa', () => {
  const title = () => screen.getByRole('heading', MENU)
  /** O efeito em andamento, pela seção dele. */
  const effect = () => title().querySelector('[data-effect]')?.getAttribute('data-effect') ?? null
  const card = (name: string) => sections().getByText(name)

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['Filmes', 'O que você assistiu?', 'movies'],
    ['Animes', 'O que você assistiu?', 'anime'],
    ['Livros', 'O que você leu?', 'books'],
  ])('com o mouse em %s, vira "%s", com o efeito da seção', async (name, text, id) => {
    fakeServer()
    const user = await open()
    expect(title()).toHaveTextContent(/^O que você…$/)
    expect(effect()).toBeNull()

    await user.hover(card(name))
    expect(title()).toHaveTextContent(text)
    expect(effect()).toBe(id)

    await user.unhover(card(name))
    expect(title()).toHaveTextContent(/^O que você…$/)
  })

  it('pelo teclado, o foco em Filmes também completa a frase', async () => {
    fakeServer()
    await open()

    act(() => sections().getByRole('link', { name: /^Filmes/ }).focus())
    expect(title()).toHaveTextContent('O que você assistiu?')

    act(() => sections().getByRole('link', { name: /^Filmes/ }).blur())
    expect(title()).toHaveTextContent(/^O que você…$/)
  })

  it('quem ouve a tela recebe sempre a pergunta inteira', async () => {
    fakeServer()
    const user = await open()
    await user.hover(card('Livros'))

    expect(title()).toHaveAccessibleName('O que você viu ou leu?')
  })

  it('no celular, passa sozinho pelos três uma vez e termina na pergunta inteira', async () => {
    fakePhone()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    fakeServer()
    render(<App />)
    await screen.findByRole('heading', MENU)
    const seen = [effect()]
    for (let step = 0; step < 3; step++) {
      act(() => void vi.advanceTimersByTime(1500))
      seen.push(effect())
    }

    expect(seen).toEqual(['movies', 'anime', 'books', null])
    expect(title()).toHaveTextContent('O que você viu ou leu?')
    act(() => void vi.advanceTimersByTime(10_000))
    expect(title()).toHaveTextContent('O que você viu ou leu?')
  })

  it('no celular com movimento reduzido, a pergunta já aparece inteira', async () => {
    fakePhone({ reducedMotion: true })
    fakeServer()
    await open()

    expect(title()).toHaveTextContent('O que você viu ou leu?')
    expect(effect()).toBeNull()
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
