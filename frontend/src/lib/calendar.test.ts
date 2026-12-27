import { describe, expect, it } from 'vitest'
import { formatDay, formatFullDay, formatMonth, monthOf, toDay } from './calendar'

describe('calendar', () => {
  it('toDay usa o relógio da pessoa, mesmo perto da meia-noite', () => {
    expect(toDay(new Date(2026, 11, 26, 0, 0, 1))).toBe('2026-12-26')
    expect(toDay(new Date(2026, 11, 26, 23, 59, 59))).toBe('2026-12-26')
  })

  it('escreve datas em português, sem mudar de dia com o fuso', () => {
    expect(formatMonth(monthOf('2026-03-01'))).toBe('março de 2026')
    expect(formatDay('2026-12-09')).toBe('9 de dezembro')
    expect(formatFullDay('2027-01-01')).toBe('1 de janeiro de 2027')
  })
})
