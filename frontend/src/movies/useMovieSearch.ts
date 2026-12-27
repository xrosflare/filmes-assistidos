import { useEffect, useState } from 'react'
import { ApiError, moviesApi } from '../api/client'
import type { MovieSearch } from '../api/types'

/** O mesmo mínimo da API (`movies.schemas.ts`). */
export const MIN_QUERY = 2
/** Pausa na digitação antes de procurar, para não gastar uma busca por letra. */
export const SEARCH_DELAY_MS = 350

type Answer = { text: string; search: MovieSearch } | { text: string; error: string }

/**
 * Procura enquanto a pessoa digita. Durante uma busca nova, os filmes da anterior
 * continuam na tela, para ela não piscar a cada letra.
 */
export function useMovieSearch(query: string) {
  const text = query.trim()
  const active = text.length >= MIN_QUERY
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      moviesApi.search(text).then(
        (search) => {
          if (!cancelled) setAnswer({ text, search })
        },
        (error: unknown) => {
          if (!cancelled) setAnswer({ text, error: error instanceof ApiError ? error.message : 'Tente de novo.' })
        },
      )
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [active, text, attempt])

  if (!active) return { active, loading: false, search: null, error: null, retry: () => {} }
  return {
    active,
    loading: answer?.text !== text,
    search: answer && 'search' in answer ? answer.search : null,
    error: answer?.text === text && 'error' in answer ? answer.error : null,
    retry: () => {
      setAnswer(null)
      setAttempt((value) => value + 1)
    },
  }
}
