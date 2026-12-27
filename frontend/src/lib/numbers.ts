const score = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Nota de 0 a 10: "8,5", "7". */
export const formatScore = (value: number) => score.format(value)

/** "94%" */
export const formatPercent = (value: number) => `${value}%`
