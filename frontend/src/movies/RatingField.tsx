import { useId } from 'react'
import type { PublicScores } from '../api/types'
import { formatScore } from '../lib/numbers'
import { PublicMarks, Scores, type ScoresStatus } from './Scores'
import styles from './RatingField.module.css'

/** Onde o botão espera enquanto a pessoa não dá a nota. */
const START = 5
const NUMBERS = Array.from({ length: 11 }, (_, index) => index)

interface RatingFieldProps {
  /** `null`: ainda sem nota. */
  value: number | null
  onChange: (value: number) => void
  scores: PublicScores | null
  status: ScoresStatus
  error?: string
}

/** A nota da pessoa numa régua de 0 a 10, com as notas do IMDb e do Rotten Tomatoes ao lado. */
export function RatingField({ value, onChange, scores, status, error }: RatingFieldProps) {
  const id = useId()
  /** Um toque no 5, onde o botão já está, não muda o campo: vale como nota do mesmo jeito. */
  const confirm = (field: HTMLInputElement) => {
    if (value === null) onChange(Number(field.value))
  }

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        Que nota você dá?
      </label>
      <Scores yours={value} scores={scores} status={status} size="lg" />
      <div className={styles.ruler}>
        <div className={styles.ticks} aria-hidden="true">
          {NUMBERS.map((number) => (
            <span key={number}>{number}</span>
          ))}
        </div>
        <PublicMarks scores={scores} />
        <input
          id={id}
          className={styles.range}
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={value ?? START}
          data-empty={value === null}
          aria-valuetext={value === null ? 'Sem nota ainda' : `${formatScore(value)} de 10`}
          aria-invalid={error !== undefined}
          aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
          onChange={(event) => onChange(Number(event.target.value))}
          onPointerUp={(event) => confirm(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === ' ') confirm(event.currentTarget)
          }}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
      <p id={`${id}-help`} className={styles.hint}>
        Arraste o botão ou toque na régua: vai de meio em meio ponto.
      </p>
    </div>
  )
}
