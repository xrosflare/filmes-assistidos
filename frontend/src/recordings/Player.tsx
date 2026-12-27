import { useState } from 'react'
import type { RecordingKind } from '../api/types'
import { KINDS } from './kinds'
import styles from './Player.module.css'

interface PlayerProps {
  kind: RecordingKind
  src: string
  /** O que está tocando, para leitor de tela. */
  label: string
  /** Começa a tocar ao aparecer: a pessoa acabou de pedir. */
  autoPlay?: boolean
}

/** O player do próprio navegador, com os controles que a pessoa já conhece. */
export function Player({ kind, src, label, autoPlay }: PlayerProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (failedSrc === src) {
    return (
      <p className={styles.failed} role="alert">
        Não foi possível abrir {KINDS[kind].name}. Recarregue a página e tente de novo.
      </p>
    )
  }
  const shared = { src, autoPlay, controls: true, preload: 'metadata', 'aria-label': label, onError: () => setFailedSrc(src) }
  return kind === 'audio' ? (
    // A caixa em volta: direto numa grade, o Firefox reserva ao áudio a altura de um vídeo.
    <div>
      <audio className={styles.audio} {...shared} />
    </div>
  ) : (
    <video className={styles.video} playsInline {...shared} />
  )
}
