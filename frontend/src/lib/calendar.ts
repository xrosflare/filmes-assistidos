/**
 * Dias como texto (`AAAA-MM-DD`): compara e ordena sozinho e não muda com o fuso.
 * Só `toDay` usa o relógio da pessoa; os formatos usam UTC, onde o dia escrito é
 * sempre o mesmo.
 */
const pad = (value: number, size = 2) => String(value).padStart(size, '0')
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** O dia no relógio da pessoa. */
export function toDay(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** O mês (`AAAA-MM`) do dia. */
export const monthOf = (day: string) => day.slice(0, 7)

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...options })

const monthAndYear = formatter({ month: 'long', year: 'numeric' })
const dayAndMonth = formatter({ day: 'numeric', month: 'long' })
const fullDay = formatter({ day: 'numeric', month: 'long', year: 'numeric' })

/** "dezembro de 2026" */
export const formatMonth = (month: string) => monthAndYear.format(time(`${month}-01`))
/** "9 de dezembro" */
export const formatDay = (day: string) => dayAndMonth.format(time(day))
/** "9 de dezembro de 2026" */
export const formatFullDay = (day: string) => fullDay.format(time(day))
