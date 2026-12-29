import type {
  Covers,
  Movie,
  MovieSearch,
  NewRecording,
  Recording,
  RecordingKind,
  User,
  Viewing,
  ViewingInput,
} from './types'

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

/** Endereço de uma rota da API que o navegador abre como página (login, portal). */
export const apiUrl = (path: string) => `${BASE_URL}${path}`

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler: (() => void) | null = null

/**
 * Chamado a cada 401 da API: sem sessão, ou a sessão acabou (saiu na Central,
 * ficou parada demais, perdeu o acesso...). Quem registra leva à Central.
 */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

/** Requisições em andamento, para mostrar que o app está trabalhando. */
let inFlight = 0
const activityListeners = new Set<() => void>()

function changeInFlight(delta: number) {
  inFlight += delta
  for (const listener of activityListeners) listener()
}

export const apiActivity = {
  subscribe(listener: () => void) {
    activityListeners.add(listener)
    return () => {
      activityListeners.delete(listener)
    }
  },
  pending: () => inFlight,
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown
  /** Um arquivo como corpo, no lugar do `json`. */
  file?: Blob
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  changeInFlight(1)
  try {
    return await send<T>(path, options)
  } finally {
    changeInFlight(-1)
  }
}

async function send<T>(path: string, { json, file, headers, ...init }: RequestOptions): Promise<T> {
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')
  if (file) finalHeaders.set('Content-Type', file.type)

  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      // A sessão vai no cookie HttpOnly, que o JavaScript não lê: o navegador
      // o manda sozinho, também para uma API em outra origem (VITE_API_URL).
      credentials: 'include',
      headers: finalHeaders,
      body: json === undefined ? file : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique se a API está rodando.')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.()
    throw new ApiError(response.status, errorMessage(response.status, data))
  }
  return data as T
}

function errorMessage(status: number, data: unknown): string {
  if (status === 429) return 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.'
  const message = (data as { message?: unknown } | null)?.message
  // Erros de validação vêm como "campo: mensagem"; as mensagens já dizem qual é o campo.
  if (Array.isArray(message)) return message.map((item) => String(item).replace(/^[\w.]+: /, '')).join('\n')
  if (typeof message === 'string' && status !== 401) return message
  if (status === 401) return 'Sua sessão terminou. Entre de novo pela Central.'
  return 'O servidor não conseguiu atender o pedido. Tente de novo em instantes.'
}

export const authApi = {
  /** Encerra a sessão aqui e diz para onde o navegador vai: a saída da Central. */
  logout: () => request<{ redirectTo: string }>('/auth/logout', { method: 'POST' }),
  me: () => request<User>('/auth/me'),
}

/** Só existe com a API em `APP_ENV=DEV`; em PROD as duas respondem 404. */
export const devApi = {
  users: () => request<User[]>('/auth/dev/users'),
  /** Entra como um usuário fictício: a sessão vem no cookie. */
  login: (userId: string) => request<void>('/auth/dev/login', { method: 'POST', json: { userId } }),
}

export const coversApi = {
  get: () => request<Covers>('/covers'),
}

export const moviesApi = {
  search: (query: string) => request<MovieSearch>(`/movies/search?${new URLSearchParams({ query }).toString()}`),
  /** O filme com as notas do IMDb e do Rotten Tomatoes. */
  get: (tmdbId: number) => request<Movie>(`/movies/${tmdbId}`),
}

const viewingPath = (id: string) => `/viewings/${encodeURIComponent(id)}`

export const viewingsApi = {
  /** Do mais recente ao mais antigo. */
  list: () => request<Viewing[]>('/viewings'),
  create: (tmdbId: number, data: ViewingInput) =>
    request<Viewing>('/viewings', { method: 'POST', json: { tmdbId, ...data } }),
  replace: (id: string, data: ViewingInput) => request<Viewing>(viewingPath(id), { method: 'PUT', json: data }),
  remove: (id: string) => request<void>(viewingPath(id), { method: 'DELETE' }),
}

const recordingPath = (viewingId: string, kind: RecordingKind) => `${viewingPath(viewingId)}/recordings/${kind}`

export const recordingsApi = {
  /** Endereço do arquivo, para o `src` do player. Regravar muda o id, e com ele o endereço. */
  url: ({ id }: Recording) => apiUrl(`/recordings/${encodeURIComponent(id)}`),
  /** Guarda no registro, no lugar da que houver do mesmo tipo. */
  save: (viewingId: string, kind: RecordingKind, { blob, seconds }: NewRecording) =>
    request<Recording>(`${recordingPath(viewingId, kind)}?seconds=${seconds}`, { method: 'PUT', file: blob }),
  remove: (viewingId: string, kind: RecordingKind) =>
    request<void>(recordingPath(viewingId, kind), { method: 'DELETE' }),
}
