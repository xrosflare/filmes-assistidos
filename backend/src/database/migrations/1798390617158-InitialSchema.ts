import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798390617158 implements MigrationInterface {
  name = 'InitialSchema1798390617158';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "oidc_states" ("state" text NOT NULL, "transaction" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_197986396522286789f68da86a5" PRIMARY KEY ("state"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_states_expires_at" ON "oidc_states"  ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" text NOT NULL, "user_id" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_active_at" TIMESTAMP WITH TIME ZONE NOT NULL, "mfa" text, "metadata" jsonb, "central_sid" text, "id_token" text, "refresh_token" text, "checked_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_central_sid" ON "sessions"  ("central_sid") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_expires_at" ON "sessions"  ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_user_id" ON "sessions"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "movies" ("tmdb_id" integer NOT NULL, "title" text NOT NULL, "original_title" text NOT NULL, "released_on" date, "poster_path" text, "imdb_id" text, "imdb_rating" numeric(3,1), "rotten_tomatoes" smallint, "details_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ratings_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a30f596bb8c7b8213cec64c5125" PRIMARY KEY ("tmdb_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL, "name" character varying(120) NOT NULL, "username" character varying(50), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "viewings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "movie_id" integer NOT NULL, "watched_on" date NOT NULL, "place" character varying(16) NOT NULL, "platform" character varying(40), "rating" numeric(3,1) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_viewings_platform" CHECK (("place" = 'streaming') = ("platform" IS NOT NULL)), CONSTRAINT "ck_viewings_rating" CHECK ("rating" BETWEEN 0 AND 10 AND "rating" * 2 = trunc("rating" * 2)), CONSTRAINT "PK_d14eda3049c16b1dca12f63a63e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_viewings_movie_id" ON "viewings"  ("movie_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_viewings_user_id_watched_on" ON "viewings"  ("user_id", "watched_on") `,
    );
    await queryRunner.query(
      `ALTER TABLE "viewings" ADD CONSTRAINT "FK_aea8787a2320141784937ddd468" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "viewings" ADD CONSTRAINT "FK_43ae17853c680d05a97b27e7ab3" FOREIGN KEY ("movie_id") REFERENCES "movies"("tmdb_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "viewings" DROP CONSTRAINT "FK_43ae17853c680d05a97b27e7ab3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "viewings" DROP CONSTRAINT "FK_aea8787a2320141784937ddd468"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_viewings_user_id_watched_on"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_viewings_movie_id"`);
    await queryRunner.query(`DROP TABLE "viewings"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "movies"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_user_id"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_expires_at"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_central_sid"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oidc_states_expires_at"`);
    await queryRunner.query(`DROP TABLE "oidc_states"`);
  }
}
