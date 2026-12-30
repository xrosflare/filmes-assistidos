import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { OidcStateEntity } from '../auth/oidc-state.entity.js';
import { SessionEntity } from '../auth/session.entity.js';
import type { DatabaseEnv } from '../config/env.js';
import { Movie } from '../movies/movie.entity.js';
import { Recording } from '../recordings/recording.entity.js';
import { User } from '../users/user.entity.js';
import { Viewing } from '../viewings/viewing.entity.js';

/**
 * Opções compartilhadas entre a aplicação (TypeOrmModule) e a CLI do TypeORM
 * (data-source.ts), para que as migrations enxerguem exatamente o mesmo schema.
 */
export function buildDataSourceOptions(env: DatabaseEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
    uuidExtension: 'pgcrypto',
    entities: [User, Movie, Viewing, Recording, SessionEntity, OidcStateEntity],
    // Só as compiladas (dist/). Os testes e2e aplicam antes via `migration:run`.
    migrations: [join(import.meta.dirname, 'migrations', '*.js')],
    // Nunca sincronizar o schema automaticamente: alterações vão por migrations.
    synchronize: false,
  };
}
