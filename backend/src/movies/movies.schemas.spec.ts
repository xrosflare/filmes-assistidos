import { searchQuerySchema, tmdbIdParam } from './movies.schemas.js';

describe('searchQuerySchema', () => {
  it('tira os espaços das pontas', () => {
    expect(searchQuerySchema.parse({ query: '  Vingadores ' })).toEqual({
      query: 'Vingadores',
    });
  });

  it.each([
    [undefined, 'Digite o nome do filme'],
    [' a ', 'Digite pelo menos 2 letras do nome do filme'],
    ['a'.repeat(101), 'Digite no máximo 100 letras'],
  ])('recusa %j', (query, message) => {
    const result = searchQuerySchema.safeParse({ query });
    expect(result.error?.issues[0].message).toBe(message);
  });
});

describe('tmdbIdParam', () => {
  it('aceita os ids do TMDB e os negativos, do catálogo de exemplo', () => {
    expect(tmdbIdParam.parse('299534')).toBe(299534);
    expect(tmdbIdParam.parse('-3')).toBe(-3);
  });

  it.each(['', 'abc', '1.5', '1e3', '0x10', '99999999999'])(
    'recusa %j',
    (text) => {
      expect(tmdbIdParam.safeParse(text).error?.issues[0].message).toBe(
        'Filme inválido',
      );
    },
  );
});
