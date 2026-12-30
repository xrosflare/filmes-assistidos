const score = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Nota de 0 a 10: "8,5", "7". */
export const formatScore = (value: number) => score.format(value)

/** "94%" */
export const formatPercent = (value: number) => `${value}%`

/** Segundos em minutos: "0:07", "1:32". */
export const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
