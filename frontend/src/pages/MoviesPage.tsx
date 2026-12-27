import { useState } from 'react'
import type { MovieSummary, Viewing } from '../api/types'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import { MovieSearch } from '../movies/MovieSearch'
import { useViewings } from '../viewings/useViewings'
import { ViewingDialog } from '../viewings/ViewingDialog'
import { ViewingList } from '../viewings/ViewingList'
import styles from './MoviesPage.module.css'

/** Tela principal: procurar um filme para registrar e, embaixo, os que a pessoa já viu. */
export function MoviesPage() {
  const today = useToday()
  const { viewings, failed, retry, save, remove, timesWatched } = useViewings()
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<{ movie: MovieSummary; viewing?: Viewing } | null>(null)
  const [freshId, setFreshId] = useState<string | null>(null)
  useDocumentTitle()

  return (
    <main className={styles.page}>
      <MovieSearch
        query={query}
        onChangeQuery={setQuery}
        timesWatched={timesWatched}
        onChoose={(movie) => setDialog({ movie })}
      />

      {viewings && viewings.length > 0 && (
        <ViewingList
          viewings={viewings}
          timesWatched={timesWatched}
          freshId={freshId}
          onEdit={(viewing) => setDialog({ movie: viewing.movie, viewing })}
        />
      )}
      {viewings?.length === 0 && (
        <p className={styles.empty}>Sua lista está vazia. Comece pelo último filme que você viu.</p>
      )}
      {!viewings && !failed && <p className="page-status">Carregando os seus filmes…</p>}
      {failed && (
        <div className={styles.error} role="alert">
          <p>Não foi possível carregar os seus filmes.</p>
          <button
            type="button"
            className="button button-outline"
            title="Carregar de novo os seus filmes"
            onClick={retry}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {dialog && (
        <ViewingDialog
          movie={dialog.movie}
          viewing={dialog.viewing}
          today={today}
          watched={timesWatched(dialog.movie.tmdbId)}
          onSave={async (movie, input, id) => {
            const saved = await save(movie, input, id)
            setFreshId(saved.id)
            // Registrado: a busca se fecha, e o filme aparece na lista.
            if (!id) setQuery('')
          }}
          onRemove={remove}
          onClose={() => setDialog(null)}
        />
      )}
    </main>
  )
}
