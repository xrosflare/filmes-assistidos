import { describe, expect, it } from 'vitest'
import { capitalize, excerpt, times } from './text'

describe('capitalize', () => {
  it('muda só a primeira letra', () => {
    expect(capitalize('dezembro de 2026')).toBe('Dezembro de 2026')
    expect(capitalize('')).toBe('')
  })
})

describe('times', () => {
  it('só um fica no singular', () => {
    expect([0, 1, 2].map(times)).toEqual(['0 vezes', '1 vez', '2 vezes'])
  })
})

describe('excerpt', () => {
  it('texto curto não precisa de corte', () => {
    expect(excerpt('Boa.')).toBeNull()
    expect(excerpt('a'.repeat(180))).toBeNull()
    expect(excerpt('Uma\nduas\ntrês')).toBeNull()
  })

  it('corta entre palavras e junta as linhas', () => {
    const short = excerpt(`Primeira linha.\n\n${'palavra '.repeat(40)}`)!
    expect(short).toMatch(/^Primeira linha\. palavra .* palavra…$/)
    expect(short.length).toBeLessThanOrEqual(181)
  })

  it('muitas linhas curtas também são cortadas, e palavra sem fim não trava', () => {
    expect(excerpt('a\nb\nc\nd')).toBe('a b c d…')
    expect(excerpt('a'.repeat(300))).toBe(`${'a'.repeat(180)}…`)
  })
})
