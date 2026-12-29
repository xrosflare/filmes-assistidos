import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { json } from '../test/api'
import { fakeServer, heldResponse, TRAIN, UNRELEASED, viewingOf, ZERO } from '../test/movies'

vi.mock('../lib/leave')

const TODAY = '2026-12-26'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 12) })
  window.history.replaceState(null, '', '/filmes')
})
afterEach(() => {
  vi.useRealTimers()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const radio = (name: string) => screen.getByRole('radio', { name })
const ruler = () => screen.getByRole('slider', { name: 'Que nota você dá?' })
const dialog = () => screen.getByRole('dialog')
const toasts = () => within(screen.getByRole('region', { name: 'Notificações' })).getAllByRole('listitem')
/** A linha de um registro na lista. */
const row = (title: string) => screen.getByRole('heading', { level: 3, name: title }).closest('li')!
const rows = () => screen.queryAllByRole('heading', { level: 3 }).map((title) => title.textContent)

async function openApp() {
  const user = userEvent.setup()
  render(<App />)
  await screen.findByLabelText('Que filme você viu?')
  await waitFor(() => expect(screen.queryByText('Carregando os seus filmes…')).not.toBeInTheDocument())
  return user
}

async function choose(user: UserEvent, query: string, name: RegExp) {
  await user.type(screen.getByLabelText('Que filme você viu?'), query)
  const results = await screen.findByRole('list', { name: 'Filmes encontrados' })
  await user.click(within(results).getByRole('button', { name }))
}

describe('Busca', () => {
  it('procura enquanto a pessoa digita e mostra os filmes achados', async () => {
    const { calls } = fakeServer({ viewings: [viewingOf(TRAIN), viewingOf(TRAIN)] })
    const user = await openApp()

    await user.type(screen.getByLabelText('Que filme você viu?'), 'trem')

    const list = await screen.findByRole('list', { name: 'Filmes encontrados' })
    expect(within(list).getAllByRole('button').map((item) => item.textContent)).toEqual([
      'O Último Trem para Marte 2024 Visto 2 vezes',
      // Sem pôster, o título aparece também no desenho.
      'Trem Sem DataTrem Sem Data Sem data de estreia ',
    ])
    // Uma pausa na digitação vale uma busca, não quatro.
    expect(calls('GET').filter(({ path }) => path.includes('search'))).toEqual([
      { path: '/api/movies/search?query=trem', body: undefined },
    ])
  })

  it('com uma letra só, ainda não procura', async () => {
    const { calls } = fakeServer()
    const user = await openApp()

    await user.type(screen.getByLabelText('Que filme você viu?'), ' t ')
    await act(() => new Promise((resolve) => setTimeout(resolve, 450)))

    expect(calls('GET').filter(({ path }) => path.includes('search'))).toEqual([])
  })

  it('sem nenhum filme com o nome, diz o que tentar', async () => {
    fakeServer()
    const user = await openApp()

    await user.type(screen.getByLabelText('Que filme você viu?'), 'xyz')

    expect(await screen.findByText(/Nenhum filme com esse nome/)).toBeVisible()
  })

  it('avisa quando os filmes são de exemplo', async () => {
    fakeServer({ sample: true })
    const user = await openApp()

    await user.type(screen.getByLabelText('Que filme você viu?'), 'trem')

    expect(await screen.findByText(/filmes inventados/)).toBeVisible()
  })

  it('catálogo fora do ar: mostra o motivo e deixa tentar de novo', async () => {
    const message = 'O catálogo de filmes não respondeu.'
    const server = fakeServer({ answers: { 'GET /api/movies/search': () => json(503, { message }) } })
    const user = await openApp()
    await user.type(screen.getByLabelText('Que filme você viu?'), 'trem')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)

    server.state.answers = {}
    await user.click(button('Tentar de novo'))

    expect(await screen.findByRole('list', { name: 'Filmes encontrados' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('a resposta de uma busca antiga não passa por cima da nova', async () => {
    const { answer, release } = heldResponse()
    const server = fakeServer({ answers: { 'GET /api/movies/search': answer } })
    const user = await openApp()
    const field = screen.getByLabelText('Que filme você viu?')
    await user.type(field, 'zero')
    expect(await screen.findByText('Procurando…')).toBeVisible()
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)))

    server.state.answers = {}
    await user.clear(field)
    await user.type(field, 'marte')
    await screen.findByRole('button', { name: /Marte/ })
    await act(async () => release(json(200, { sample: false, results: [ZERO] })))

    expect(screen.queryByRole('button', { name: /Zero/ })).not.toBeInTheDocument()
  })
})

describe('Registrar um filme', () => {
  it('pergunta onde, a plataforma, a nota e a data (hoje), e põe o filme na lista', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    expect(screen.getByText(/Sua lista está vazia/)).toBeVisible()

    await choose(user, 'trem', /Marte/)
    expect(screen.getByRole('dialog', { name: TRAIN.title })).toBeVisible()
    expect(screen.getByLabelText('Quando você assistiu?')).toHaveValue(TODAY)
    expect(screen.queryByRole('group', { name: 'Em qual plataforma?' })).not.toBeInTheDocument()

    await user.click(radio('Streaming'))
    await user.click(radio('Disney+'))
    fireEvent.change(ruler(), { target: { value: '9.5' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls('POST')).toEqual([
      {
        path: '/api/viewings',
        body: { tmdbId: 1, watchedOn: TODAY, place: 'streaming', platform: 'Disney+', rating: 9.5, review: null },
      },
    ])
    expect(toasts()[0]).toHaveAttribute('data-kind', 'success')
    expect(toasts()[0]).toHaveTextContent('“O Último Trem para Marte” registrado.')

    expect(screen.getByRole('heading', { level: 2, name: 'Dezembro de 2026' })).toBeVisible()
    expect(row(TRAIN.title)).toHaveTextContent('26 de dezembro')
    expect(row(TRAIN.title)).toHaveTextContent('Disney+')
    expect(row(TRAIN.title)).toHaveTextContent('Você9,5IMDb8,1Rotten Tomatoes92%')
    // A busca se fecha: o filme já está na lista.
    expect(screen.getByLabelText('Que filme você viu?')).toHaveValue('')
  })

  it('mostra as notas do IMDb e do Rotten Tomatoes ao lado da nota da pessoa', async () => {
    const { answer, release } = heldResponse()
    fakeServer({ answers: { 'GET /api/movies/1': answer } })
    const user = await openApp()
    await choose(user, 'marte', /Marte/)

    expect(dialog()).toHaveTextContent('Vocêsem notaIMDbbuscando…Rotten Tomatoesbuscando…')
    await act(async () => release(json(200, TRAIN)))
    expect(dialog()).toHaveTextContent('Vocêsem notaIMDb8,1Rotten Tomatoes92%')

    fireEvent.change(ruler(), { target: { value: '7' } })
    expect(dialog()).toHaveTextContent('Você7IMDb8,1Rotten Tomatoes92%')
    expect(ruler()).toHaveAttribute('aria-valuetext', '7 de 10')
    // Os sinais ficam na mesma escala da régua.
    expect(within(dialog()).getByTitle('IMDb: 8,1')).toHaveStyle({ '--at': '0.8099999999999999' })
    expect(within(dialog()).getByTitle('Rotten Tomatoes: 92%')).toHaveStyle({ '--at': '0.9199999999999999' })
  })

  it('sem as notas de fora, diz por quê, e dá para registrar assim mesmo', async () => {
    fakeServer({ answers: { 'GET /api/movies/1': () => json(503, {}) } })
    const user = await openApp()
    await choose(user, 'trem', /Marte/)
    expect(await within(dialog()).findAllByText('não carregou')).toHaveLength(2)

    await user.click(radio('Cinema'))
    fireEvent.change(ruler(), { target: { value: '8' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(rows()).toEqual([TRAIN.title]))
  })

  it('filme sem nota nos sites: mostra "sem nota"', async () => {
    fakeServer()
    const user = await openApp()
    await choose(user, 'data', /Trem Sem Data/)

    await waitFor(() => expect(dialog()).toHaveTextContent('IMDbsem notaRotten Tomatoessem nota'))
    expect(screen.getAllByTitle(/ainda não tem nota para este filme/)).toHaveLength(2)
  })

  it('um toque no 5, onde o botão já está, vale como nota 5', async () => {
    fakeServer()
    const user = await openApp()
    await choose(user, 'zero', /Zero/)
    expect(ruler()).toHaveAttribute('aria-valuetext', 'Sem nota ainda')

    fireEvent.pointerUp(ruler())

    expect(ruler()).toHaveAttribute('aria-valuetext', '5 de 10')
  })

  it('aceita uma plataforma fora da lista', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await choose(user, 'zero', /Zero/)

    await user.click(radio('Streaming'))
    await user.click(radio('Outra'))
    await user.type(screen.getByLabelText('Nome da plataforma'), '  Looke ')
    fireEvent.change(ruler(), { target: { value: '0' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(rows()).toEqual(['Zero']))
    expect(calls('POST')[0].body).toMatchObject({ platform: 'Looke', rating: 0 })
    expect(row('Zero')).toHaveTextContent('Looke')
  })

  it('trocar streaming por cinema não leva a plataforma junto', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await choose(user, 'zero', /Zero/)

    await user.click(radio('Streaming'))
    await user.click(radio('Netflix'))
    await user.click(radio('Cinema'))
    fireEvent.change(ruler(), { target: { value: '6' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(calls('POST')[0].body).toMatchObject({ place: 'cinema', platform: null }))
  })

  it('faltou responder: erro ao lado de cada campo, aviso vermelho e nada enviado', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await choose(user, 'zero', /Zero/)
    fireEvent.change(screen.getByLabelText('Quando você assistiu?'), { target: { value: '' } })

    await user.click(button('Salvar registro'))

    expect(screen.getByRole('group', { name: 'Onde você assistiu?' })).toHaveAccessibleDescription(
      'Escolha onde você assistiu.',
    )
    expect(ruler()).toHaveAccessibleDescription(/^Dê a sua nota para o filme\. Arraste/)
    expect(screen.getByLabelText('Quando você assistiu?')).toHaveAccessibleDescription(
      /^Informe a data em que você assistiu\. /,
    )
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Falta completar o registro.')
    expect(radio('Cinema')).toHaveFocus()
    expect(calls('POST')).toEqual([])

    // O erro some assim que a pessoa responde.
    await user.click(radio('Streaming'))
    expect(screen.queryByText('Escolha onde você assistiu.')).not.toBeInTheDocument()
    await user.click(button('Salvar registro'))
    expect(screen.getByRole('group', { name: 'Em qual plataforma?' })).toHaveAccessibleDescription(
      'Escolha a plataforma em que você assistiu.',
    )
  })

  it('não aceita uma data que ainda não chegou', async () => {
    const { calls } = fakeServer()
    const user = await openApp()
    await choose(user, 'zero', /Zero/)
    await user.click(radio('Cinema'))
    fireEvent.change(ruler(), { target: { value: '6' } })
    fireEvent.change(screen.getByLabelText('Quando você assistiu?'), { target: { value: '2026-12-27' } })

    await user.click(button('Salvar registro'))

    expect(screen.getByLabelText('Quando você assistiu?')).toHaveAccessibleDescription(/^Essa data ainda não chegou\. /)
    expect(calls('POST')).toEqual([])
  })

  it('se a API recusar, mostra o motivo e mantém o que foi respondido', async () => {
    const message = 'O catálogo de filmes não respondeu.'
    fakeServer({ answers: { 'POST /api/viewings': () => json(503, { message }) } })
    const user = await openApp()
    await choose(user, 'zero', /Zero/)
    await user.click(radio('TV'))
    fireEvent.change(ruler(), { target: { value: '6.5' } })

    await user.click(button('Salvar registro'))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message)
    expect(toasts()[0]).toHaveAttribute('data-kind', 'error')
    expect(toasts()[0]).toHaveTextContent('Não foi possível salvar o registro.')
    expect(radio('TV')).toBeChecked()
    expect(ruler()).toHaveValue('6.5')
    expect(button('Salvar registro')).toBeEnabled()
  })

  it('ver de novo cria outro registro, e os dois dizem quantas vezes foi visto', async () => {
    fakeServer({ viewings: [viewingOf(ZERO, { watchedOn: '2026-11-02', place: 'tv', platform: null, rating: 7 })] })
    const user = await openApp()
    expect(row('Zero')).not.toHaveTextContent('Visto')

    await choose(user, 'zero', /Zero/)
    expect(dialog()).toHaveTextContent('Você já registrou este filme 1 vez')
    await user.click(radio('Cinema'))
    fireEvent.change(ruler(), { target: { value: '8' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(rows()).toEqual(['Zero', 'Zero']))
    expect(screen.getAllByText('Visto 2 vezes')).toHaveLength(2)
    expect(screen.getAllByRole('heading', { level: 2 }).map((item) => item.textContent)).toEqual([
      'Dezembro de 2026',
      'Novembro de 2026',
    ])
  })
})

describe('Lista', () => {
  it('sem pôster, ou se a imagem não carregar, mostra um pôster de letras', async () => {
    fakeServer({ viewings: [viewingOf(TRAIN), viewingOf(UNRELEASED)] })
    await openApp()

    const image = row(TRAIN.title).querySelector('img')!
    expect(image).toHaveAttribute('src', TRAIN.posterUrl)
    expect(row(UNRELEASED.title).querySelector('[data-tone]')).toHaveTextContent(UNRELEASED.title)

    fireEvent.error(image)
    expect(row(TRAIN.title).querySelector('[data-tone]')).toHaveTextContent(TRAIN.title)
  })

  it('se a carga falhar, dá para tentar de novo', async () => {
    const server = fakeServer({ viewings: [viewingOf(ZERO)], answers: { 'GET /api/viewings': () => json(500, {}) } })
    const user = await openApp()
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os seus filmes')

    server.state.answers = {}
    await user.click(button('Tentar de novo'))

    await waitFor(() => expect(rows()).toEqual(['Zero']))
  })

  it('credita o TMDB, com a frase que ele exige, e o OMDb', async () => {
    fakeServer()
    await openApp()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('img', { name: 'TMDB' })).toBeVisible()
    expect(footer).toHaveTextContent(
      'uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    )
    expect(within(footer).getByRole('link', { name: 'OMDb API' })).toBeVisible()
  })
})

describe('Editar e excluir', () => {
  it('abre com o que foi registrado e salva a mudança, reordenando a lista', async () => {
    const seen = viewingOf(ZERO, { platform: 'Looke', watchedOn: '2026-12-24' })
    const { calls } = fakeServer({ viewings: [seen, viewingOf(TRAIN)] })
    const user = await openApp()
    await user.click(button('Editar “Zero”, visto em 24 de dezembro de 2026'))

    expect(radio('Streaming')).toBeChecked()
    expect(radio('Outra')).toBeChecked()
    expect(screen.getByLabelText('Nome da plataforma')).toHaveValue('Looke')
    expect(ruler()).toHaveValue('8.5')
    // O único registro é este mesmo: não há outra vez para contar.
    expect(dialog()).not.toHaveTextContent('Você já registrou')
    expect(screen.getByLabelText('Quando você assistiu?')).toHaveValue('2026-12-24')

    fireEvent.change(ruler(), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Quando você assistiu?'), { target: { value: '2026-12-01' } })
    await user.click(button('Salvar registro'))

    await waitFor(() => expect(rows()).toEqual([TRAIN.title, 'Zero']))
    expect(calls('PUT')).toEqual([
      {
        path: `/api/viewings/${seen.id}`,
        body: { watchedOn: '2026-12-01', place: 'streaming', platform: 'Looke', rating: 10, review: null },
      },
    ])
    expect(toasts()[0]).toHaveTextContent('Registro de “Zero” atualizado.')
  })

  it('excluir pede confirmação antes de apagar', async () => {
    const { calls } = fakeServer({ viewings: [viewingOf(ZERO), viewingOf(TRAIN)] })
    const user = await openApp()
    await user.click(button(/^Editar “Zero”/))

    await user.click(button('Excluir registro'))
    await user.click(button('Manter registro'))
    expect(calls('DELETE')).toEqual([])

    await user.click(button('Excluir registro'))
    expect(screen.getByRole('group', { name: 'Confirmar exclusão' })).toHaveTextContent('20 de dezembro de 2026')
    await user.click(button('Excluir de vez'))

    await waitFor(() => expect(rows()).toEqual([TRAIN.title]))
    expect(calls('DELETE')).toHaveLength(1)
    expect(toasts()[0]).toHaveTextContent('Registro de “Zero” excluído.')
  })

  it('se a exclusão falhar, o registro continua e o aviso é vermelho', async () => {
    const seen = viewingOf(ZERO)
    fakeServer({ viewings: [seen], answers: { [`DELETE /api/viewings/${seen.id}`]: () => json(500, {}) } })
    const user = await openApp()
    await user.click(button(/^Editar “Zero”/))
    await user.click(button('Excluir registro'))
    await user.click(button('Excluir de vez'))

    await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-kind', 'error'))
    expect(rows()).toEqual(['Zero'])
  })
})
