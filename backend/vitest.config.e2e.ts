import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { CATALOG_ENV } from './test/catalog.js';
import { CENTRAL_ENV } from './test/central.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // Vence o .env: os testes usam uma Central e um catálogo de mentira, nunca os reais.
    // O dev.e2e-spec.ts troca o APP_ENV só para ele.
    env: {
      APP_ENV: 'PROD',
      // As gravações dos testes nunca se misturam com as de quem desenvolve.
      MEDIA_DIR: join(tmpdir(), 'movies-e2e-media'),
      ...CENTRAL_ENV,
      ...CATALOG_ENV,
    },
    // Um arquivo por vez: todos usam o mesmo banco, e entrar num deles apaga as
    // sessões vencidas que o contrato do store cria em outro.
    fileParallelism: false,
    // Subir a aplicação inclui conectar ao banco.
    hookTimeout: 30_000,
  },
});
