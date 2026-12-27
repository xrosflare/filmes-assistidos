import { useState } from 'react'
import type { MovieSummary } from '../api/types'
import styles from './Poster.module.css'

const TONES = ['plum', 'silver', 'print']
/** Acima disto, o título não cabe no pôster com a letra grande. */
const LONG_TITLE = 40

/**
 * O pôster do filme. Sem imagem (ou se ela não carregar), um de letras com o título.
 * É só desenho: o título está sempre escrito ao lado.
 */
export function Poster({ movie }: { movie: MovieSummary }) {
  const { tmdbId, title, year, posterUrl } = movie
  const [broken, setBroken] = useState<string | null>(null)

  if (posterUrl && broken !== posterUrl) {
    return (
      <img
        className={styles.poster}
        src={posterUrl}
        alt=""
        width="342"
        height="513"
        loading="lazy"
        decoding="async"
        onError={() => setBroken(posterUrl)}
      />
    )
  }
  return (
    <span className={styles.poster} data-tone={TONES[Math.abs(tmdbId) % TONES.length]} aria-hidden="true">
      <span className={styles.lettering} data-long={title.length > LONG_TITLE}>
        {title}
      </span>
      <span className={styles.year}>{year}</span>
    </span>
  )
}
