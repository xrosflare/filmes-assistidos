import type { Cover } from '../api/types'
import aliceLarge from './covers/alice-1865-780.webp'
import aliceSmall from './covers/alice-1865-342.webp'

export interface Section {
  id: 'movies' | 'anime' | 'books'
  name: string
  /** Completa "O que você…" no título do menu. */
  question: string
  /** Onde a seção abre. Sem endereço, ela ainda não existe: aparece bloqueada, com "Em breve". */
  path?: string
  /** O que se guarda nela, numa frase. Só nas prontas. */
  about?: string
  /** Capa que vem com o app, para quando a API não manda uma. */
  cover?: Cover
}

/** As seções do app, na ordem em que aparecem no menu inicial e nas abas. */
export const SECTIONS: Section[] = [
  { id: 'movies', name: 'Filmes', question: 'assistiu?', path: '/filmes', about: 'Onde você viu, que nota deu e o que achou.' },
  { id: 'anime', name: 'Animes', question: 'assistiu?' },
  // "Alice no País das Maravilhas", edição de 1865, em domínio público (Wikimedia Commons).
  { id: 'books', name: 'Livros', question: 'leu?', cover: { small: aliceSmall, large: aliceLarge } },
]

export const SOON = 'Em breve'

/** O motivo do bloqueio, na dica. */
export const soonHint = ({ name }: Section) => `${name}: esta seção ainda não está pronta`
