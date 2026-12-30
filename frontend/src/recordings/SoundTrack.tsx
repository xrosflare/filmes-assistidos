import { useEffect, useState } from 'react'
import styles from './RecordingField.module.css'

const BARS = 64
const EVERY_MS = 80

/**
 * O som que está entrando, desenhado como a trilha óptica na borda de uma película.
 * Linha reta é microfone mudo: dá para perceber antes de gravar dois minutos à toa.
 */
export function SoundTrack({ stream }: { stream: MediaStream }) {
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: BARS }, () => 0))

  useEffect(() => {
    if (typeof AudioContext === 'undefined') return
    const context = new AudioContext()
    const analyser = context.createAnalyser()
    context.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      const peak = samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0)
      // A raiz aproxima do que o ouvido percebe: voz baixa também aparece.
      setLevels((list) => [...list.slice(1), Math.sqrt(Math.min(1, peak))])
    }, EVERY_MS)
    return () => {
      window.clearInterval(timer)
      void context.close()
    }
  }, [stream])

  const edge = (side: 1 | -1) => levels.map((level, index) => `${index},${50 - side * (2 + level * 46)}`)
  return (
    <span className={styles.track} title="O som que o microfone está captando" role="img" aria-label="Som do microfone">
      <svg viewBox={`0 0 ${BARS - 1} 100`} preserveAspectRatio="none">
        <polygon points={[...edge(1), ...edge(-1).reverse()].join(' ')} />
      </svg>
    </span>
  )
}
