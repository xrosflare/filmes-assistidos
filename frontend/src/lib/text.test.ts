import { describe, expect, it } from 'vitest'
import { capitalize, times } from './text'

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
