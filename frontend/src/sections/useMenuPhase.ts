import { useEffect, useState } from 'react'
import { SECTIONS, type Section } from './sections'

/** O que o título do menu mostra: uma seção, "O que você…" ou a pergunta inteira. */
export type MenuPhase = Section['id'] | 'waiting' | 'all'

/** Quanto cada seção fica no título quando ele passa sozinho por elas. */
const STEP_MS = 1500

const hasMouse = () => window.matchMedia('(hover: hover)').matches
const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Com mouse, o título espera e acompanha o cartão que está embaixo do ponteiro, ou com o
 * foco do teclado. Sem mouse (celular), passa sozinho pelas seções uma vez e termina na
 * pergunta inteira.
 */
export function useMenuPhase() {
  const [mouse] = useState(hasMouse)
  const [plays] = useState(() => !mouse && !prefersStill())
  const [phase, setPhase] = useState<MenuPhase>(() => (mouse ? 'waiting' : plays ? SECTIONS[0].id : 'all'))

  useEffect(() => {
    if (!plays) return
    const next: MenuPhase[] = [...SECTIONS.slice(1).map(({ id }) => id), 'all']
    const timers = next.map((item, index) => window.setTimeout(() => setPhase(item), STEP_MS * (index + 1)))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [plays])

  return {
    phase,
    show: (id: Section['id']) => {
      if (mouse) setPhase(id)
    },
    rest: () => {
      if (mouse) setPhase('waiting')
    },
  }
}
