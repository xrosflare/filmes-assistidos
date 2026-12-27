import { useId } from 'react'
import type { MovieSummary } from '../api/types'
import { times } from '../lib/text'
import { Poster } from './Poster'
import { useMovieSearch } from './useMovieSearch'
import styles from './MovieSearch.module.css'

interface MovieSearchProps {
  query: string
  onChangeQuery: (query: string) => void
  /** Quantas vezes a pessoa já registrou o filme. */
  timesWatched: (tmdbId: number) => number
  onChoose: (movie: MovieSummary) => void
}

/** "Que filme você viu?": o campo de busca e os filmes achados. */
export function MovieSearch({ query, onChangeQuery, timesWatched, onChoose }: MovieSearchProps) {
  const id = useId()
  const { active, loading, search, error, retry } = useMovieSearch(query)
  const results = search?.results ?? []

  let status = ''
  if (loading) status = 'Procurando…'
  else if (search && results.length === 0) {
    status = search.sample
      ? 'Nenhum filme de exemplo com esse nome. Procure por “trem” ou “farol”.'
      : 'Nenhum filme com esse nome. Confira a escrita ou tente o título original.'
  }

  return (
    <section className={styles.search}>
      <h1 className={styles.title}>
        <label htmlFor={id}>Que filme você viu?</label>
      </h1>
      <form role="search" onSubmit={(event) => event.preventDefault()}>
        <input
          id={id}
          className={styles.input}
          type="search"
          value={query}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Vingadores, Cidade de Deus…"
          aria-describedby={`${id}-help`}
          onChange={(event) => onChangeQuery(event.target.value)}
        />
      </form>
      <p id={`${id}-help`} className={styles.hint}>
        Digite o nome e escolha o filme na lista para registrar.
      </p>

      {active && (
        <div className={styles.answer}>
          {search?.sample && (
            <p className={styles.sample}>
              <span data-lamp="attention" title="Luz âmbar: os filmes não são de verdade" aria-hidden="true" />
              Catálogo de exemplo, com filmes inventados. Para procurar os de verdade, ponha as chaves do TMDB e do
              OMDb no arquivo .env.
            </p>
          )}
          {results.length > 0 && (
            <ul className={styles.results} aria-label="Filmes encontrados" aria-busy={loading}>
              {results.map((movie) => {
                const watched = timesWatched(movie.tmdbId)
                return (
                  <li key={movie.tmdbId}>
                    <button
                      type="button"
                      className={styles.movie}
                      title={`Registrar “${movie.title}”${movie.year ? `, de ${movie.year}` : ''}`}
                      onClick={() => onChoose(movie)}
                    >
                      <Poster movie={movie} />
                      <span className={styles.text}>
                        <span className={styles.name}>{movie.title}</span>{' '}
                        <span className={styles.year}>{movie.year ?? 'Sem data de estreia'}</span>{' '}
                        {watched > 0 && <span className={styles.watched}>Visto {times(watched)}</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className={styles.status} role="status">
            {status}
          </p>
          {error && (
            <div className={styles.error} role="alert">
              <p>{error}</p>
              <button type="button" className="button button-outline" title="Procurar de novo" onClick={retry}>
                Tentar de novo
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
