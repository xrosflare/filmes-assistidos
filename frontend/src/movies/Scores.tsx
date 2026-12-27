import type { CSSProperties } from 'react'
import type { PublicScores } from '../api/types'
import { formatPercent, formatScore } from '../lib/numbers'
import styles from './Scores.module.css'

/** `loading`: as notas de fora ainda não chegaram. `error`: não deu para buscar. */
export type ScoresStatus = 'ready' | 'loading' | 'error'

interface ScoresProps {
  /** `null`: a pessoa ainda não deu a nota. */
  yours: number | null
  scores: PublicScores | null
  status?: ScoresStatus
  size?: 'md' | 'lg'
}

const WITHOUT = { ready: 'sem nota', loading: 'buscando…', error: 'não carregou' }
const WITHOUT_HINTS = {
  ready: 'ainda não tem nota para este filme',
  loading: 'a nota está sendo buscada',
  error: 'não deu para buscar a nota agora',
}

/** As três notas lado a lado. Cada nome leva o sinal que a marca na régua. */
export function Scores({ yours, scores, status = 'ready', size = 'md' }: ScoresProps) {
  const outside = (name: string, text: string | null) =>
    text ? (
      <dd className={styles.value}>{text}</dd>
    ) : (
      <dd className={styles.without} title={`${name}: ${WITHOUT_HINTS[status]}`}>
        {WITHOUT[status]}
      </dd>
    )
  const { imdbRating = null, rottenTomatoes = null } = scores ?? {}

  return (
    <dl className={styles.scores} data-size={size}>
      <div>
        <dt>
          <span data-mark="yours" title="Este sinal marca a sua nota na régua" aria-hidden="true" />
          Você
        </dt>
        {yours === null ? (
          <dd className={styles.without}>sem nota</dd>
        ) : (
          <dd className={`${styles.value} ${styles.yours}`}>{formatScore(yours)}</dd>
        )}
      </div>
      <div>
        <dt>
          <span data-mark="imdb" title="Este sinal marca a nota do IMDb na régua" aria-hidden="true" />
          IMDb
        </dt>
        {outside('IMDb', imdbRating === null ? null : formatScore(imdbRating))}
      </div>
      <div>
        <dt>
          <span data-mark="rotten" title="Este sinal marca a nota do Rotten Tomatoes na régua" aria-hidden="true" />
          Rotten Tomatoes
        </dt>
        {outside('Rotten Tomatoes', rottenTomatoes === null ? null : formatPercent(rottenTomatoes))}
      </div>
    </dl>
  )
}

/** Onde o sinal fica na régua: 0 na ponta esquerda, 10 na direita. */
const at = (score: number) => ({ '--at': score / 10 }) as CSSProperties

/** Os sinais do IMDb e do Rotten Tomatoes, para pôr dentro de uma régua. */
export function PublicMarks({ scores }: { scores: PublicScores | null }) {
  const { imdbRating = null, rottenTomatoes = null } = scores ?? {}
  return (
    <>
      {imdbRating !== null && (
        <span
          className={styles.mark}
          style={at(imdbRating)}
          data-mark="imdb"
          title={`IMDb: ${formatScore(imdbRating)}`}
          aria-hidden="true"
        />
      )}
      {rottenTomatoes !== null && (
        <span
          className={styles.mark}
          style={at(rottenTomatoes / 10)}
          data-mark="rotten"
          title={`Rotten Tomatoes: ${formatPercent(rottenTomatoes)}`}
          aria-hidden="true"
        />
      )}
    </>
  )
}

/** A régua de 0 a 10 com as três notas. Só desenho: os números estão em `Scores`. */
export function ScoreLine({ yours, scores }: { yours: number; scores: PublicScores }) {
  return (
    <div className={styles.line}>
      <span
        className={styles.mark}
        style={at(yours)}
        data-mark="yours"
        title={`Você: ${formatScore(yours)}`}
        aria-hidden="true"
      />
      <PublicMarks scores={scores} />
    </div>
  )
}
