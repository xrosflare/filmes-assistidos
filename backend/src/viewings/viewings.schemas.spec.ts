import {
  createViewingSchema,
  replaceViewingSchema,
} from './viewings.schemas.js';

const valid = {
  tmdbId: 7,
  watchedOn: '2026-12-26',
  place: 'streaming',
  platform: 'Disney+',
  rating: 8.5,
  review: 'Chorei no final.',
};

const errorOf = (changes: object) =>
  createViewingSchema.safeParse({ ...valid, ...changes }).error?.issues[0];

describe('createViewingSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-12-27T12:00:00Z'),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aceita um registro completo e descarta o que o corpo não pode escolher', () => {
    expect(
      createViewingSchema.parse({ ...valid, id: 'x', userId: 'outro' }),
    ).toEqual(valid);
  });

  it.each([0, 0.5, 7, 9.5, 10])('aceita a nota %d', (rating) => {
    expect(createViewingSchema.parse({ ...valid, rating }).rating).toBe(rating);
  });

  it.each([-0.5, 10.5, 8.3, '8', null, undefined, Number.NaN])(
    'recusa a nota %j',
    (rating) => {
      expect(errorOf({ rating })).toMatchObject({
        path: ['rating'],
        message: 'A nota deve ser de 0 a 10, de meio em meio',
      });
    },
  );

  it.each([undefined, null, '', '   '])(
    'streaming sem plataforma (%j) é recusado',
    (platform) => {
      expect(errorOf({ platform })).toMatchObject({
        path: ['platform'],
        message: 'Escolha a plataforma em que você assistiu',
      });
    },
  );

  it.each(['cinema', 'tv', 'other'])(
    'em "%s" a plataforma sai, mesmo se vier',
    (place) => {
      expect(
        createViewingSchema.parse({ ...valid, place }).platform,
      ).toBeNull();
    },
  );

  it('tira os espaços da plataforma e limita o tamanho', () => {
    expect(
      createViewingSchema.parse({ ...valid, platform: '  MUBI ' }).platform,
    ).toBe('MUBI');
    expect(errorOf({ platform: 'a'.repeat(41) })?.message).toBe(
      'O nome da plataforma deve ter no máximo 40 letras',
    );
  });

  it.each([undefined, null, '', '  \n '])(
    'crítica %j vale como nenhuma',
    (review) => {
      expect(createViewingSchema.parse({ ...valid, review }).review).toBeNull();
    },
  );

  it('guarda a crítica com as linhas, sem as sobras das pontas, até 5000 letras', () => {
    const review = 'Gostei.\n\nMenos do vilão.';
    expect(
      createViewingSchema.parse({ ...valid, review: ` ${review}\n` }).review,
    ).toBe(review);
    expect(errorOf({ review: 'a'.repeat(5000) })).toBeUndefined();
    expect(errorOf({ review: 'a'.repeat(5001) })).toMatchObject({
      path: ['review'],
      message: 'A crítica deve ter no máximo 5000 letras',
    });
  });

  it.each([
    [{ place: 'avião' }, 'Escolha onde você assistiu'],
    [{ place: undefined }, 'Escolha onde você assistiu'],
    [{ watchedOn: undefined }, 'Informe a data em que você assistiu'],
    [{ watchedOn: '26/12/2026' }, 'Informe a data em que você assistiu'],
    [{ watchedOn: '2026-02-30' }, 'Informe a data em que você assistiu'],
    [{ watchedOn: '0202-12-26' }, 'Confira o ano da data'],
    [{ watchedOn: '2026-12-29' }, 'A data ainda não chegou'],
    [{ tmdbId: undefined }, 'Filme inválido'],
    [{ tmdbId: 1.5 }, 'Filme inválido'],
  ])('recusa %j', (changes, message) => {
    expect(errorOf(changes)?.message).toBe(message);
  });

  it('aceita o dia seguinte em UTC: a leste, ele já chegou', () => {
    expect(
      createViewingSchema.safeParse({ ...valid, watchedOn: '2026-12-28' })
        .success,
    ).toBe(true);
  });
});

describe('replaceViewingSchema', () => {
  it('não troca o filme do registro', () => {
    const { tmdbId: _, ...rest } = valid;
    expect(replaceViewingSchema.parse(valid)).toEqual(rest);
  });
});
