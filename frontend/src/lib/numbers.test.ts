import { expect, it } from 'vitest'
import { formatDuration } from './numbers'

it('mostra segundos como minutos', () => {
  expect([0, 7, 59.9, 60, 92, 120].map(formatDuration)).toEqual(['0:00', '0:07', '0:59', '1:00', '1:32', '2:00'])
})
