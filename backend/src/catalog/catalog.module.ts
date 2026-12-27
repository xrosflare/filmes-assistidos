import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { CATALOG_FETCH } from './catalog.fetch.js';
import { MovieCatalog } from './movie-catalog.js';
import { OnlineCatalog } from './online-catalog.js';
import { SampleCatalog } from './sample-catalog.js';

/**
 * Com as duas chaves, o catálogo de verdade. Sem elas, o de exemplo: só acontece
 * em DEV, porque em PROD a API não sobe (`config/env.ts`).
 */
export function chooseCatalog(
  env: Pick<Env, 'TMDB_TOKEN' | 'OMDB_API_KEY'>,
  fetch: typeof globalThis.fetch,
): MovieCatalog {
  if (env.TMDB_TOKEN && env.OMDB_API_KEY) {
    return new OnlineCatalog(
      { tmdbToken: env.TMDB_TOKEN, omdbApiKey: env.OMDB_API_KEY },
      fetch,
    );
  }
  new Logger('CatalogModule').warn(
    'Sem TMDB_TOKEN e OMDB_API_KEY: a busca usa um catálogo de exemplo, com filmes inventados.',
  );
  return new SampleCatalog();
}

@Module({
  providers: [
    { provide: CATALOG_FETCH, useValue: globalThis.fetch },
    {
      provide: MovieCatalog,
      inject: [ConfigService, CATALOG_FETCH],
      useFactory: (
        config: ConfigService<Env, true>,
        fetch: typeof globalThis.fetch,
      ) =>
        chooseCatalog(
          {
            TMDB_TOKEN: config.get('TMDB_TOKEN', { infer: true }),
            OMDB_API_KEY: config.get('OMDB_API_KEY', { infer: true }),
          },
          fetch,
        ),
    },
  ],
  exports: [MovieCatalog],
})
export class CatalogModule {}
