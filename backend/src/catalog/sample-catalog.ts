import { plain } from '../common/text.js';
import {
  MovieCatalog,
  type CatalogDetails,
  type CatalogMovie,
  type Ratings,
} from './movie-catalog.js';

type SampleMovie = CatalogDetails & { ratings: Ratings };

const sample = (
  number: number,
  title: string,
  releasedOn: string | null,
  imdb: number | null,
  rottenTomatoes: number | null,
  originalTitle = title,
): SampleMovie => ({
  tmdbId: -number,
  title,
  originalTitle,
  releasedOn,
  posterPath: null,
  imdbId: `tt000000${number}`,
  ratings: { imdb, rottenTomatoes },
});

/**
 * Filmes inventados, para ninguém confundir com dados de verdade. Cobrem os casos
 * que a tela precisa aguentar: título longo, sem uma das notas, sem nenhuma, sem
 * data de estreia e nota nas pontas da escala.
 */
export const SAMPLE_MOVIES: readonly SampleMovie[] = [
  sample(
    1,
    'O Último Trem para Marte',
    '2024-05-16',
    8.1,
    92,
    'Last Train to Mars',
  ),
  sample(2, 'O Farol de Vidro', '2019-08-22', 7.4, 88, 'The Glass Lighthouse'),
  sample(3, 'Vingança em Alto-Mar', '2021-03-11', 5.2, 34, 'High Seas Revenge'),
  sample(
    4,
    'Capitão Trovão: O Retorno',
    '2026-12-17',
    null,
    null,
    'Captain Thunder Returns',
  ),
  sample(
    5,
    'A Incrível e Interminável Viagem de Dona Quitéria ao Redor do Quarteirão',
    '2016-10-06',
    8.7,
    null,
  ),
  sample(6, 'Trem das Onze e Quinze', '2008-01-25', 6.9, 71),
  sample(7, 'Zero', '1972-06-30', 9.3, 100),
  sample(8, 'Piquenique dos Tubarões', '2013-07-04', 2.1, 0, 'Shark Picnic'),
  sample(9, 'Sem Data para Voltar', null, null, null),
];

const toMovie = ({
  tmdbId,
  title,
  originalTitle,
  releasedOn,
  posterPath,
}: SampleMovie): CatalogMovie => ({
  tmdbId,
  title,
  originalTitle,
  releasedOn,
  posterPath,
});

/** Catálogo do modo DEV sem as chaves: funciona sem internet e sem cadastro. */
export class SampleCatalog extends MovieCatalog {
  readonly sample = true;

  search(query: string): Promise<CatalogMovie[]> {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return Promise.resolve(
      SAMPLE_MOVIES.filter((movie) => {
        const text = plain(`${movie.title} ${movie.originalTitle}`);
        return words.every((word) => text.includes(word));
      }).map(toMovie),
    );
  }

  details(tmdbId: number): Promise<CatalogDetails | null> {
    const movie = SAMPLE_MOVIES.find((item) => item.tmdbId === tmdbId);
    return Promise.resolve(
      movie ? { ...toMovie(movie), imdbId: movie.imdbId } : null,
    );
  }

  ratings(imdbId: string): Promise<Ratings> {
    const movie = SAMPLE_MOVIES.find((item) => item.imdbId === imdbId);
    return Promise.resolve(
      movie ? { ...movie.ratings } : { imdb: null, rottenTomatoes: null },
    );
  }
}
