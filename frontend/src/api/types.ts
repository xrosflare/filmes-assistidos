/** Quem está na sessão, com os dados que vieram da Central (ou da lista do modo DEV). */
export interface User {
  id: string
  name: string
  username: string | null
  /** Usuário fictício: a API está com `APP_ENV=DEV`, sem a Central. */
  dev: boolean
}

/** Um filme na lista da busca, ainda sem as notas. */
export interface MovieSummary {
  tmdbId: number
  title: string
  /** Só quando é diferente do título em português. */
  originalTitle: string | null
  year: number | null
  posterUrl: string | null
}

/** As notas de fora. `null`: o site não tem nota para o filme. */
export interface PublicScores {
  /** 0 a 10 */
  imdbRating: number | null
  /** 0 a 100 (%) */
  rottenTomatoes: number | null
}

export interface Movie extends MovieSummary, PublicScores {}

/** Uma capa em pé, em duas larguras (342 e 780 px): o navegador escolhe pela tela. */
export interface Cover {
  small: string
  large: string
}

/** As capas do menu inicial. `null`: não há, ou não deu para saber agora. */
export interface Covers {
  /** A do último filme visto ou, sem nenhum, a padrão. */
  movies: Cover | null
  anime: Cover | null
}

export interface MovieSearch {
  /** Catálogo de exemplo (modo DEV sem as chaves): os filmes são inventados. */
  sample: boolean
  results: MovieSummary[]
}

/** Os mesmos de PLACES, no backend. O nome e o desenho de cada um estão em viewings/places.ts. */
export type Place = 'cinema' | 'streaming' | 'tv' | 'other'

export interface ViewingInput {
  /** `AAAA-MM-DD`, no calendário da pessoa. */
  watchedOn: string
  place: Place
  /** Só em `streaming`; nos outros lugares, `null`. */
  platform: string | null
  /** Nota da pessoa: 0 a 10, de meio em meio. */
  rating: number
  /** Crítica escrita, com as quebras de linha. */
  review: string | null
}

export type RecordingKind = 'audio' | 'video'

/** Uma crítica gravada que já está no servidor. */
export interface Recording {
  id: string
  seconds: number
}

/** Uma crítica recém-gravada, ainda só neste navegador. */
export interface NewRecording {
  blob: Blob
  /** Endereço temporário, para ouvir antes de salvar. Quem usa a gravação o libera. */
  url: string
  seconds: number
}

/** Uma vez que a pessoa viu um filme. Ver de novo é outro registro. */
export interface Viewing extends ViewingInput {
  id: string
  createdAt: string
  audio: Recording | null
  video: Recording | null
  movie: Movie
}
