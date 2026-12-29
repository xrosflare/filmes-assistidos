export interface Section {
  id: 'movies' | 'anime' | 'books'
  name: string
  /** Onde a seção abre. Sem endereço, ela ainda não existe: aparece bloqueada, com "Em breve". */
  path?: string
  /** O que se guarda nela, numa frase. Só nas prontas. */
  about?: string
}

/** As seções do app, na ordem em que aparecem no menu inicial e nas abas. */
export const SECTIONS: Section[] = [
  { id: 'movies', name: 'Filmes', path: '/filmes', about: 'Onde você viu, que nota deu e o que achou.' },
  { id: 'anime', name: 'Animes' },
  { id: 'books', name: 'Livros' },
]

export const SOON = 'Em breve'

/** O motivo do bloqueio, na dica. */
export const soonHint = ({ name }: Section) => `${name}: esta seção ainda não está pronta`
