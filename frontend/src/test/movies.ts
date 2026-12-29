import { vi } from 'vitest'
import type { Covers, Movie, MovieSummary, RecordingKind, User, Viewing, ViewingInput } from '../api/types'
import { json } from './api'

export const ANA: User = { id: 'u-ana', name: 'Ana Souza', username: 'ana', dev: false }
export const BRUNO: User = { id: 'u-bruno', name: 'Bruno Lima', username: 'bruno', dev: false }

/** Os usuários fictícios do modo DEV. */
export const DEV_ANA: User = { ...ANA, dev: true }
export const DEV_BRUNO: User = { ...BRUNO, dev: true }

/** Para onde a API manda o navegador depois de sair. */
export const CENTRAL_SIGN_OUT = 'http://localhost:8080/oidc/logout?id_token_hint=abc'

export const TRAIN: Movie = {
  tmdbId: 1,
  title: 'O Último Trem para Marte',
  originalTitle: 'Last Train to Mars',
  year: 2024,
  posterUrl: 'https://image.tmdb.org/t/p/w342/trem.jpg',
  imdbRating: 8.1,
  rottenTomatoes: 92,
}
/** Sem pôster e com a nota máxima de um lado só. */
export const ZERO: Movie = {
  tmdbId: 2,
  title: 'Zero',
  originalTitle: null,
  year: 1972,
  posterUrl: null,
  imdbRating: 9,
  rottenTomatoes: null,
}
/** Ainda não estreou: sem ano e sem notas. */
export const UNRELEASED: Movie = {
  tmdbId: 3,
  title: 'Trem Sem Data',
  originalTitle: null,
  year: null,
  posterUrl: null,
  imdbRating: null,
  rottenTomatoes: null,
}

let nextId = 1
export const viewingOf = (movie: Movie, changes: Partial<Viewing> = {}): Viewing => ({
  id: `v-${nextId++}`,
  watchedOn: '2026-12-20',
  place: 'streaming',
  platform: 'Netflix',
  rating: 8.5,
  review: null,
  createdAt: '2026-12-20T22:00:00.000Z',
  audio: null,
  video: null,
  movie,
  ...changes,
})

type Answer = () => Response | Promise<Response>

interface FakeServer {
  /** Quem está na sessão; `null` leva à Central. */
  user?: User | null
  /** API com `APP_ENV=DEV`: entra-se escolhendo um destes. Sem isso, é PROD. */
  devUsers?: User[]
  /** O catálogo: a busca procura no título. */
  movies?: Movie[]
  /** Catálogo de exemplo, com filmes inventados. */
  sample?: boolean
  viewings?: Viewing[]
  /** As capas do menu inicial. */
  covers?: Covers
  /** Respostas trocadas, por `'PUT /api/viewings/v-1'`. */
  answers?: Record<string, Answer>
}

/** Como na API, a busca ainda não traz as notas. */
const toSummary = ({ tmdbId, title, originalTitle, year, posterUrl }: Movie): MovieSummary => ({
  tmdbId,
  title,
  originalTitle,
  year,
  posterUrl,
})

/**
 * Troca o `fetch` por um servidor em memória com as mesmas rotas da API: gravar
 * muda o que a leitura seguinte devolve. `answers` troca uma rota (para simular
 * erro ou lentidão) e pode mudar durante o teste.
 */
export function fakeServer({
  user = ANA,
  devUsers,
  movies = [TRAIN, ZERO, UNRELEASED],
  sample = false,
  viewings = [],
  covers = { movies: null, anime: null },
  answers = {},
}: FakeServer = {}) {
  const state = { user, viewings: [...viewings], covers, answers }
  const noContent = () => new Response(null, { status: 204 })

  function respond(method: string, url: URL, body: unknown): Response {
    const [, , area, id, part, kind] = url.pathname.split('/')
    const route = `${method} ${url.pathname}`

    if (route === 'POST /api/auth/logout') {
      state.user = null
      return json(200, { redirectTo: devUsers ? '/entrar' : CENTRAL_SIGN_OUT })
    }
    if (url.pathname.startsWith('/api/auth/dev/')) {
      if (!devUsers) return json(404, { message: `Cannot ${route}` })
      if (method === 'GET') return json(200, devUsers)
      state.user = devUsers.find((item) => item.id === (body as { userId: string }).userId)!
      return noContent()
    }
    if (!state.user) return json(401, { message: 'Unauthorized' })
    if (route === 'GET /api/auth/me') return json(200, state.user)
    if (route === 'GET /api/covers') return json(200, state.covers)
    if (route === 'GET /api/movies/search') {
      const query = url.searchParams.get('query')!.toLowerCase()
      const results = movies.filter(({ title }) => title.toLowerCase().includes(query)).map(toSummary)
      return json(200, { sample, results })
    }
    if (area === 'movies' && method === 'GET') {
      const movie = movies.find(({ tmdbId }) => tmdbId === Number(id))
      return movie ? json(200, movie) : json(404, { message: 'Filme não encontrado' })
    }
    if (route === 'GET /api/viewings') return json(200, state.viewings)
    if (route === 'POST /api/viewings') {
      const { tmdbId, ...input } = body as ViewingInput & { tmdbId: number }
      const movie = movies.find((item) => item.tmdbId === tmdbId)!
      const viewing = viewingOf(movie, { ...input, createdAt: new Date().toISOString() })
      state.viewings = [viewing, ...state.viewings]
      return json(201, viewing)
    }
    if (part === 'recordings') {
      const seconds = Number(url.searchParams.get('seconds'))
      const recording = method === 'PUT' ? { id: `r-${nextId++}`, seconds } : null
      state.viewings = state.viewings.map((item) =>
        item.id === id ? { ...item, [kind as RecordingKind]: recording } : item,
      )
      return recording ? json(200, recording) : noContent()
    }
    if (area === 'viewings' && method === 'PUT') {
      const viewing = { ...state.viewings.find((item) => item.id === id)!, ...(body as ViewingInput) }
      state.viewings = state.viewings.map((item) => (item.id === id ? viewing : item))
      return json(200, viewing)
    }
    if (area === 'viewings' && method === 'DELETE') {
      state.viewings = state.viewings.filter((item) => item.id !== id)
      return noContent()
    }
    throw new Error(`Chamada inesperada à API: ${route}`)
  }

  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const method = init?.method ?? 'GET'
    const url = new URL(String(input), 'http://localhost')
    const answer = state.answers[`${method} ${url.pathname}`]
    if (answer) return answer()
    return respond(method, url, typeof init?.body === 'string' ? JSON.parse(init.body) : undefined)
  })
  vi.stubGlobal('fetch', fetchMock)

  /** Chamadas feitas com um método, com o corpo. */
  const calls = (method: string) =>
    fetchMock.mock.calls
      .filter(([, init]) => (init?.method ?? 'GET') === method)
      .map(([input, init]) => ({
        path: String(input),
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : (init?.body ?? undefined),
      }))

  return { state, calls }
}

/** Resposta que o teste solta quando quiser, como uma API lenta. */
export function heldResponse() {
  let release!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { answer: () => promise, release }
}
