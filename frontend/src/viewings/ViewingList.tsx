import { useState } from 'react'
import type { RecordingKind, Viewing } from '../api/types'
import { formatDay, formatFullDay, formatMonth, monthOf } from '../lib/calendar'
import { capitalize, times } from '../lib/text'
import { Poster } from '../movies/Poster'
import { ScoreLine, Scores } from '../movies/Scores'
import { placeArt, whereText } from './places'
import styles from './ViewingList.module.css'
import { ViewingReview } from './ViewingReview'

interface ViewingListProps {
  /** Do mais recente ao mais antigo. */
  viewings: Viewing[]
  timesWatched: (tmdbId: number) => number
  /** Registro que acabou de ser salvo: a nota dele corre na régua. */
  freshId: string | null
  onEdit: (viewing: Viewing) => void
}

/** Separa por mês, mantendo a ordem. */
function byMonth(viewings: Viewing[]): { month: string; items: Viewing[] }[] {
  const months: { month: string; items: Viewing[] }[] = []
  for (const viewing of viewings) {
    const month = monthOf(viewing.watchedOn)
    if (months.at(-1)?.month !== month) months.push({ month, items: [] })
    months.at(-1)!.items.push(viewing)
  }
  return months
}

/** Os filmes que a pessoa viu, mês a mês. */
export function ViewingList({ viewings, timesWatched, freshId, onEdit }: ViewingListProps) {
  // Uma gravação aberta por vez: abrir outra fecha a que estava tocando.
  const [playing, setPlaying] = useState<{ id: string; kind: RecordingKind } | null>(null)

  return byMonth(viewings).map(({ month, items }) => (
    <section key={month} className={styles.month} aria-labelledby={`mes-${month}`}>
      <h2 id={`mes-${month}`} className={styles.heading}>
        {capitalize(formatMonth(month))}
      </h2>
      <ul className={styles.list}>
        {items.map((viewing) => {
          const { id, movie, watchedOn, place, rating } = viewing
          const { Icon, label } = placeArt(place)
          const watched = timesWatched(movie.tmdbId)
          const edit = `Editar “${movie.title}”, visto em ${formatFullDay(watchedOn)}`
          return (
            <li key={id} className={styles.viewing} data-fresh={id === freshId || undefined}>
              <div className={styles.poster}>
                <Poster movie={movie} />
              </div>
              <div className={styles.about}>
                <h3 className={styles.title}>{movie.title}</h3>
                <p className={styles.facts}>
                  <span>{formatDay(watchedOn)}</span>
                  <span className={styles.place} title={`Onde você viu: ${label}`}>
                    <Icon aria-hidden="true" />
                    {whereText(viewing)}
                  </span>
                  {movie.year && <span>Filme de {movie.year}</span>}
                  {watched > 1 && <span className={styles.again}>Visto {times(watched)}</span>}
                </p>
              </div>
              <div className={styles.scores}>
                <Scores yours={rating} scores={movie} />
                <ScoreLine yours={rating} scores={movie} />
              </div>
              <ViewingReview
                className={styles.review}
                viewing={viewing}
                playing={playing?.id === id ? playing.kind : null}
                onPlay={(kind) => setPlaying(kind && { id, kind })}
              />
              <button
                type="button"
                className={`button button-outline ${styles.edit}`}
                aria-label={edit}
                title={edit}
                onClick={() => onEdit(viewing)}
              >
                Editar
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  ))
}
