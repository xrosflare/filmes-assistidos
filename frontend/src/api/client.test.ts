import { afterEach, describe, expect, it, vi } from 'vitest'
import { json } from '../test/api'
import { ApiError, authApi, coversApi, moviesApi, onUnauthorized, recordingsApi, viewingsApi } from './client'

function stubFetch(answer: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(async () => answer())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const input = { watchedOn: '2026-12-26', place: 'streaming', platform: 'Disney+', rating: 8.5, review: null } as const

afterEach(() => onUnauthorized(null))

describe('cliente da API', () => {
  it('manda o cookie da sessão e o corpo em JSON', async () => {
    const fetchMock = stubFetch(() => json(201, { id: 'v1', ...input }))

    await expect(viewingsApi.create(7, input)).resolves.toEqual({ id: 'v1', ...input })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/viewings')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: JSON.stringify({ tmdbId: 7, ...input }) })
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
  })

  it('monta as rotas dos filmes e dos registros', async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 204 }))

    await coversApi.get()
    await moviesApi.search('ação & reação')
    await moviesApi.get(-3)
    await viewingsApi.list()
    await viewingsApi.replace('v1', input)
    await viewingsApi.remove('v1')

    expect(fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${String(url)}`)).toEqual([
      'GET /api/covers',
      'GET /api/movies/search?query=a%C3%A7%C3%A3o+%26+rea%C3%A7%C3%A3o',
      'GET /api/movies/-3',
      'GET /api/viewings',
      'PUT /api/viewings/v1',
      'DELETE /api/viewings/v1',
    ])
  })

  it('manda a gravação como arquivo, com o formato dela', async () => {
    const fetchMock = stubFetch(() => json(200, { id: 'r1', seconds: 42 }))
    const blob = new Blob(['som'], { type: 'audio/mp4;codecs=mp4a.40.2' })

    await expect(recordingsApi.save('v1', 'audio', { blob, seconds: 42, url: 'blob:x' })).resolves.toEqual({
      id: 'r1',
      seconds: 42,
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(`${init?.method} ${String(url)}`).toBe('PUT /api/viewings/v1/recordings/audio?seconds=42')
    expect(init?.body).toBe(blob)
    expect(new Headers(init?.headers).get('Content-Type')).toBe('audio/mp4;codecs=mp4a.40.2')
    expect(recordingsApi.url({ id: 'r1', seconds: 42 })).toBe('/api/recordings/r1')
  })

  it('mostra a mensagem da API e tira o nome do campo das de validação', async () => {
    stubFetch(() => json(404, { message: 'Filme não encontrado' }))
    await expect(viewingsApi.create(7, input)).rejects.toEqual(new ApiError(404, 'Filme não encontrado'))

    stubFetch(() => json(400, { message: ['watchedOn: A data ainda não chegou'] }))
    await expect(viewingsApi.create(7, input)).rejects.toThrow(/^A data ainda não chegou$/)
  })

  it('ao sair, devolve para onde o navegador vai', async () => {
    const redirectTo = 'http://localhost:8080/oidc/logout'
    const fetchMock = stubFetch(() => json(200, { redirectTo }))

    await expect(authApi.logout()).resolves.toEqual({ redirectTo })

    const [url, init] = fetchMock.mock.calls[0]
    expect(`${init?.method} ${String(url)}`).toBe('POST /api/auth/logout')
  })

  it('avisa quando a sessão acabou (401)', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    stubFetch(() => json(401, { message: 'Unauthorized' }))

    await expect(authApi.me()).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('sem conexão, explica o que conferir', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')))

    await expect(viewingsApi.list()).rejects.toThrow('Não foi possível conectar ao servidor')
  })
})
