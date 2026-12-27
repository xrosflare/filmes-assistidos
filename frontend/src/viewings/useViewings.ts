import { useCallback, useEffect, useState } from 'react'
import { viewingsApi } from '../api/client'
import type { MovieSummary, Viewing, ViewingInput } from '../api/types'
import { formatScore } from '../lib/numbers'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'

/** A mesma ordem da API: o mais recente primeiro; no mesmo dia, o último registrado. */
const latestFirst = (a: Viewing, b: Viewing) =>
  b.watchedOn.localeCompare(a.watchedOn) || b.createdAt.localeCompare(a.createdAt)

/** Os registros da pessoa e o que ela faz com eles. Toda gravação dá um aviso. */
export function useViewings() {
  const toast = useToast()
  const [viewings, setViewings] = useState<Viewing[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    viewingsApi.list().then(
      (list) => {
        if (!cancelled) setViewings(list)
      },
      () => {
        if (!cancelled) setFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = () => {
    setFailed(false)
    setAttempt((value) => value + 1)
  }

  /** Grava e devolve o registro. Rejeita se falhar, com o aviso já na tela. */
  async function save(movie: MovieSummary, input: ViewingInput, id?: string): Promise<Viewing> {
    const saved = await toast.action(
      id ? viewingsApi.replace(id, input) : viewingsApi.create(movie.tmdbId, input),
      {
        loading: 'Salvando o registro…',
        success: {
          message: id ? `Registro de “${movie.title}” atualizado.` : `“${movie.title}” registrado.`,
          description: `Sua nota: ${formatScore(input.rating)}`,
        },
        error: failure('Não foi possível salvar o registro.'),
      },
    )
    setViewings((list) => [...(list ?? []).filter((item) => item.id !== saved.id), saved].sort(latestFirst))
    return saved
  }

  async function remove({ id, movie }: Viewing): Promise<void> {
    await toast.action(viewingsApi.remove(id), {
      loading: 'Excluindo o registro…',
      success: `Registro de “${movie.title}” excluído.`,
      error: failure('Não foi possível excluir o registro.'),
    })
    setViewings((list) => list && list.filter((item) => item.id !== id))
  }

  const timesWatched = useCallback(
    (tmdbId: number) => viewings?.filter(({ movie }) => movie.tmdbId === tmdbId).length ?? 0,
    [viewings],
  )

  return { viewings, failed, retry, save, remove, timesWatched }
}
