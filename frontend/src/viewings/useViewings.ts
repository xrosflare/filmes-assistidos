import { useCallback, useEffect, useState } from 'react'
import { ApiError, recordingsApi, viewingsApi } from '../api/client'
import type { MovieSummary, RecordingKind, Viewing, ViewingInput } from '../api/types'
import { formatScore } from '../lib/numbers'
import { KIND_ORDER, KINDS } from '../recordings/kinds'
import type { RecordingChange } from '../recordings/RecordingField'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'

/** A mesma ordem da API: o mais recente primeiro; no mesmo dia, o último registrado. */
const latestFirst = (a: Viewing, b: Viewing) =>
  b.watchedOn.localeCompare(a.watchedOn) || b.createdAt.localeCompare(a.createdAt)

export interface SaveRequest {
  movie: MovieSummary
  input: ViewingInput
  /** Gravações novas ou a excluir. As que não mudaram ficam de fora. */
  recordings: Partial<Record<RecordingKind, RecordingChange>>
  /** O registro a alterar; sem ele, cria um novo. */
  id?: string
  /**
   * Chamado a cada parte guardada: o registro e, depois, cada gravação. Se uma falhar,
   * quem chamou sabe o que já foi e não o manda de novo.
   */
  onSaved: (viewing: Viewing, kind?: RecordingKind) => void
}

/** Já não estava lá: o resultado é o que a pessoa queria. */
const ignoreMissing = (error: unknown) => {
  if (!(error instanceof ApiError && error.status === 404)) throw error
}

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

  /** Grava o registro e as gravações dele. Rejeita se algo falhar, com o aviso já na tela. */
  async function save({ movie, input, recordings, id, onSaved }: SaveRequest): Promise<Viewing> {
    /** A gravação que está indo: o registro já foi. */
    let sending: RecordingKind | null = null
    const keep = (viewing: Viewing, kind?: RecordingKind) => {
      setViewings((list) => [...(list ?? []).filter((item) => item.id !== viewing.id), viewing].sort(latestFirst))
      onSaved(viewing, kind)
    }

    async function send(): Promise<Viewing> {
      let saved = await (id ? viewingsApi.replace(id, input) : viewingsApi.create(movie.tmdbId, input))
      keep(saved)
      // Uma de cada vez, e depois do registro: elas precisam do id dele.
      for (const kind of KIND_ORDER) {
        const change = recordings[kind]
        if (change === undefined) continue
        sending = kind
        if (change === null) await recordingsApi.remove(saved.id, kind).catch(ignoreMissing)
        saved = { ...saved, [kind]: change && (await recordingsApi.save(saved.id, kind, change)) }
        keep(saved, kind)
      }
      return saved
    }

    return toast.action(send(), {
      loading: KIND_ORDER.some((kind) => recordings[kind])
        ? { message: 'Salvando o registro…', description: 'A gravação pode levar alguns segundos para ir.' }
        : 'Salvando o registro…',
      success: {
        message: id ? `Registro de “${movie.title}” atualizado.` : `“${movie.title}” registrado.`,
        description: `Sua nota: ${formatScore(input.rating)}`,
      },
      error: (error) =>
        failure(
          sending
            ? `O registro foi salvo, mas ${KINDS[sending].name} não.`
            : 'Não foi possível salvar o registro.',
        )(error),
    })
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
