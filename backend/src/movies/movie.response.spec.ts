import { toMovieSummary } from './movie.response.js';

const movie = {
  tmdbId: 7,
  title: 'Vingadores: Doomsday',
  originalTitle: 'Avengers: Doomsday',
  releasedOn: '2026-12-16',
  posterPath: '/abc.jpg',
};

describe('toMovieSummary', () => {
  it('monta o endereço do pôster e tira o ano da estreia', () => {
    expect(toMovieSummary(movie)).toEqual({
      tmdbId: 7,
      title: 'Vingadores: Doomsday',
      originalTitle: 'Avengers: Doomsday',
      year: 2026,
      posterUrl: 'https://image.tmdb.org/t/p/w342/abc.jpg',
    });
  });

  it('sem pôster, sem data e com o mesmo título nos dois idiomas', () => {
    expect(
      toMovieSummary({
        ...movie,
        originalTitle: movie.title,
        releasedOn: null,
        posterPath: null,
      }),
    ).toMatchObject({ originalTitle: null, year: null, posterUrl: null });
  });
});
