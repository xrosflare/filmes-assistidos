import {
  durationToMs,
  lanUrl,
  validateDatabaseEnv,
  validateEnv,
} from './env.js';

const database = { DB_USER: 'movies', DB_PASSWORD: 'x', DB_NAME: 'movies' };
const required = {
  ...database,
  APP_URL: 'http://localhost:8100',
  CENTRAL_ISSUER: 'http://localhost:8080',
  CENTRAL_CLIENT_ID: 'filmes-1a2b',
  CENTRAL_CLIENT_SECRET: 'segredo',
  TMDB_TOKEN: 'eyJ',
  OMDB_API_KEY: 'a1b2c3d4',
};

describe('validateEnv', () => {
  it('usa as portas da faixa deste app e os prazos padrão', () => {
    const env = validateEnv(required);

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3020,
      DB_PORT: 5452,
      CORS_ORIGINS: ['http://localhost:5193'],
      SESSION_IDLE_TTL: '2h',
      SESSION_ABSOLUTE_TTL: '12h',
      MEDIA_DIR: 'media',
    });
  });

  it('com MEDIA_DIR vazia, as gravações vão para a pasta padrão', () => {
    expect(validateEnv({ ...required, MEDIA_DIR: ' ' }).MEDIA_DIR).toBe(
      'media',
    );
    expect(validateEnv({ ...required, MEDIA_DIR: '/dados' }).MEDIA_DIR).toBe(
      '/dados',
    );
  });

  it('recusa configuração sem os dados do banco', () => {
    expect(() => validateEnv({})).toThrow(/DB_USER/);
    expect(() => validateDatabaseEnv({})).toThrow(/DB_USER/);
  });

  it('separa as origens do CORS por vírgula', () => {
    const env = validateEnv({
      ...required,
      CORS_ORIGINS: 'http://a.exemplo.com, http://b.exemplo.com,',
    });

    expect(env.CORS_ORIGINS).toEqual([
      'http://a.exemplo.com',
      'http://b.exemplo.com',
    ]);
  });

  it.each([
    'APP_URL',
    'CENTRAL_ISSUER',
    'CENTRAL_CLIENT_ID',
    'CENTRAL_CLIENT_SECRET',
  ])('sem %s ninguém entraria, então a API não sobe', (name) => {
    const message = new RegExp(
      `${name} (é obrigatória|deve ser só o endereço)`,
    );
    expect(() => validateEnv({ ...required, [name]: undefined })).toThrow(
      message,
    );
    expect(() => validateEnv({ ...required, [name]: '' })).toThrow(message);
  });

  it('sem as credenciais, a mensagem diz onde achá-las na Central', () => {
    expect(() => validateEnv({ ...required, CENTRAL_CLIENT_ID: '' })).toThrow(
      'na Central, abra Administração > Apps > Editar',
    );
  });

  describe('APP_ENV', () => {
    const dev = { ...database, APP_URL: required.APP_URL, APP_ENV: 'DEV' };

    it.each([undefined, ''])('sem ela (%j), vale PROD', (value) => {
      expect(validateEnv({ ...required, APP_ENV: value }).APP_ENV).toBe('PROD');
      expect(() =>
        validateEnv({ ...dev, APP_ENV: value, APP_URL: required.APP_URL }),
      ).toThrow(/CENTRAL_ISSUER é obrigatória/);
    });

    it.each(['dev', 'development', 'PRODUCTION'])('recusa "%s"', (value) => {
      expect(() => validateEnv({ ...required, APP_ENV: value })).toThrow(
        /APP_ENV deve ser DEV ou PROD/,
      );
    });

    it('DEV sobe sem os dados da Central e ignora os que estiverem no .env', () => {
      const alone = validateEnv(dev);
      expect(alone.APP_ENV).toBe('DEV');
      expect(alone.CENTRAL_ISSUER).toBe('https://central.invalid');

      const { TMDB_TOKEN: _t, OMDB_API_KEY: _o, ...central } = required;
      const filled = validateEnv({ ...central, APP_ENV: 'DEV' });
      expect(filled).toEqual(alone);
    });

    it('DEV continua exigindo o resto', () => {
      expect(() => validateEnv({ ...dev, APP_URL: undefined })).toThrow(
        /APP_URL é obrigatória/,
      );
    });

    it('DEV nunca abre um servidor de produção', () => {
      expect(() => validateEnv({ ...dev, NODE_ENV: 'production' })).toThrow(
        /APP_ENV=DEV .* NODE_ENV=production/,
      );
    });

    it.each([
      'https://filmes.exemplo.com',
      'https://8.8.8.8',
      'https://172.32.0.1',
    ])('DEV nunca abre um endereço público (%s)', (address) => {
      expect(() => validateEnv({ ...dev, APP_URL: address })).toThrow(
        /APP_ENV=DEV .* localhost ou na rede local/,
      );
    });

    it('DEV aceita o endereço da rede local, em https', () => {
      const APP_URL = 'https://192.168.0.10:8463';

      expect(validateEnv({ ...dev, APP_URL }).APP_URL).toBe(APP_URL);
      expect(() =>
        validateEnv({ ...dev, APP_URL: 'http://192.168.0.10:8100' }),
      ).toThrow(/APP_URL deve ser só o endereço, com https/);
    });
  });

  describe('LAN_HOST', () => {
    it.each(['192.168.0.10', '10.1.2.3', '172.16.0.1', '172.31.255.254'])(
      'aceita o IP da rede local (%s) e confia no endereço https dele',
      (LAN_HOST) => {
        const env = validateEnv({ ...required, LAN_HOST });

        expect(env.CORS_ORIGINS).toEqual([
          'http://localhost:5193',
          `https://${LAN_HOST}:8463`,
        ]);
        expect(lanUrl(env)).toBe(`https://${LAN_HOST}:8463`);
      },
    );

    it('acompanha a porta de HTTPS_PORT', () => {
      expect(
        lanUrl(
          validateEnv({
            ...required,
            LAN_HOST: '10.0.0.5',
            HTTPS_PORT: '9000',
          }),
        ),
      ).toBe('https://10.0.0.5:9000');
    });

    it.each([
      ['público', '8.8.8.8'],
      ['fora da faixa doméstica', '172.32.0.1'],
      ['do próprio computador', '127.0.0.1'],
      ['de internet, parecido com um local', '192.169.0.1'],
      ['com porta', '192.168.0.10:8100'],
      ['com nome', 'meu-pc.local'],
      ['IPv6', 'fe80::1'],
    ])('recusa um endereço %s', (_name, LAN_HOST) => {
      expect(() => validateEnv({ ...required, LAN_HOST })).toThrow(
        /LAN_HOST deve ser o IP deste computador na rede local/,
      );
    });

    it.each([undefined, ''])('sem ela (%j), nada muda', (LAN_HOST) => {
      const env = validateEnv({ ...required, LAN_HOST });

      expect(env.CORS_ORIGINS).toEqual(['http://localhost:5193']);
      expect(lanUrl(env)).toBeNull();
    });
  });

  describe('chaves do catálogo', () => {
    it.each(['TMDB_TOKEN', 'OMDB_API_KEY'])(
      'sem %s o PROD não sobe, e a mensagem diz onde conseguir',
      (name) => {
        for (const value of [undefined, '', '  ']) {
          expect(() => validateEnv({ ...required, [name]: value })).toThrow(
            new RegExp(name),
          );
        }
        expect(() => validateEnv({ ...required, [name]: '' })).toThrow(
          /é obrigatória em PROD: .*(themoviedb\.org|omdbapi\.com)/,
        );
      },
    );

    it('em DEV são opcionais, e valem se estiverem preenchidas', () => {
      const dev = { ...database, APP_URL: required.APP_URL, APP_ENV: 'DEV' };

      expect(validateEnv(dev).TMDB_TOKEN).toBeUndefined();
      expect(validateEnv({ ...dev, TMDB_TOKEN: 'eyJ' }).TMDB_TOKEN).toBe('eyJ');
    });
  });

  it('as migrations não precisam dos dados da Central', () => {
    expect(validateDatabaseEnv(database)).toMatchObject({ DB_PORT: 5452 });
  });

  it.each([
    ['com barra no fim', 'https://central.exemplo.com/'],
    ['com caminho', 'https://central.exemplo.com/login'],
    ['http fora do localhost', 'http://central.exemplo.com'],
    ['sem ser um endereço', 'central'],
  ])('recusa um CENTRAL_ISSUER %s', (_name, value) => {
    expect(() => validateEnv({ ...required, CENTRAL_ISSUER: value })).toThrow(
      /CENTRAL_ISSUER deve ser só o endereço/,
    );
  });

  it('aceita https em qualquer endereço', () => {
    const env = validateEnv({
      ...required,
      APP_URL: 'https://filmes.exemplo.com',
      CENTRAL_ISSUER: 'https://central.exemplo.com',
    });
    expect(env.APP_URL).toBe('https://filmes.exemplo.com');
  });

  it('LOCALHOST_GATEWAY vazia conta como ausente', () => {
    expect(
      validateEnv({ ...required, LOCALHOST_GATEWAY: '' }).LOCALHOST_GATEWAY,
    ).toBeUndefined();
  });

  it.each(['2', 'duas horas', '0h', '-1h'])(
    'recusa o prazo de sessão "%s"',
    (value) => {
      expect(() =>
        validateEnv({ ...required, SESSION_IDLE_TTL: value }),
      ).toThrow(/SESSION_IDLE_TTL deve ser como 30m, 2h ou 7d/);
    },
  );

  it('recusa prazo sem uso curto demais ou maior que a validade máxima', () => {
    expect(() => validateEnv({ ...required, SESSION_IDLE_TTL: '1m' })).toThrow(
      /maior que 1 minuto/,
    );
    expect(() =>
      validateEnv({
        ...required,
        SESSION_IDLE_TTL: '13h',
        SESSION_ABSOLUTE_TTL: '12h',
      }),
    ).toThrow(/não pode ser maior que SESSION_ABSOLUTE_TTL/);
  });
});

describe('durationToMs', () => {
  it('converte cada unidade', () => {
    expect(durationToMs('30s')).toBe(30_000);
    expect(durationToMs('2h')).toBe(7_200_000);
    expect(durationToMs('1w')).toBe(604_800_000);
  });
});
