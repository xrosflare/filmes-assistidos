import { X } from 'lucide-react'
import { useState } from 'react'
import { recordingsApi } from '../api/client'
import type { RecordingKind, Viewing } from '../api/types'
import { formatFullDay } from '../lib/calendar'
import { formatDuration } from '../lib/numbers'
import { excerpt } from '../lib/text'
import { KIND_ORDER, KINDS } from '../recordings/kinds'
import { Player } from '../recordings/Player'
import styles from './ViewingReview.module.css'

const VERBS: Record<RecordingKind, string> = { audio: 'Ouvir', video: 'Ver vídeo' }

interface ViewingReviewProps {
  viewing: Viewing
  /** A gravação deste registro que está aberta. */
  playing: RecordingKind | null
  onPlay: (kind: RecordingKind | null) => void
  className?: string
}

/** A crítica na lista: o começo do texto e os botões que abrem o áudio e o vídeo ali mesmo. */
export function ViewingReview({ viewing, playing, onPlay, className = '' }: ViewingReviewProps) {
  const [open, setOpen] = useState(false)
  const { review } = viewing
  const recorded = KIND_ORDER.filter((kind) => viewing[kind])
  if (!review && recorded.length === 0) return null

  const about = `“${viewing.movie.title}”, visto em ${formatFullDay(viewing.watchedOn)}`
  const short = review && excerpt(review)
  const current = playing && viewing[playing]

  return (
    <div className={`${styles.review} ${className}`}>
      {review && (
        <p className={styles.text}>
          {short && !open ? short : review}
          {short && (
            <>
              {' '}
              <button
                type="button"
                className={styles.more}
                title={`${open ? 'Mostrar só o começo' : 'Mostrar inteira'}: sua crítica de ${about}`}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                {open ? 'Ler menos' : 'Ler mais'}
              </button>
            </>
          )}
        </p>
      )}

      {recorded.length > 0 && (
        <div className={styles.actions}>
          {recorded.map((kind) => {
            const { Icon, name } = KINDS[kind]
            const active = playing === kind
            const hint = active ? `Fechar ${name} da sua crítica de ${about}` : `${VERBS[kind]}: sua crítica de ${about}`
            return (
              <button
                key={kind}
                type="button"
                className={`button button-outline ${styles.play}`}
                title={hint}
                aria-expanded={active}
                onClick={() => onPlay(active ? null : kind)}
              >
                {active ? <X aria-hidden="true" /> : <Icon aria-hidden="true" />}
                {active ? `Fechar ${name.slice(2)}` : VERBS[kind]}{' '}
                <span className={styles.time}>{formatDuration(viewing[kind]!.seconds)}</span>
              </button>
            )
          })}
        </div>
      )}

      {playing && current && (
        <Player kind={playing} src={recordingsApi.url(current)} label={`Sua crítica de ${about}`} autoPlay />
      )}
    </div>
  )
}
