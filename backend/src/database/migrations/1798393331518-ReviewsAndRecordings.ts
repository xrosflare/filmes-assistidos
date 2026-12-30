import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReviewsAndRecordings1798393331518 implements MigrationInterface {
  name = 'ReviewsAndRecordings1798393331518';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "recordings" ("id" uuid NOT NULL, "viewing_id" uuid NOT NULL, "kind" character varying(8) NOT NULL, "mime_type" character varying(32) NOT NULL, "seconds" smallint NOT NULL, "size" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_recordings_viewing_id_kind" UNIQUE ("viewing_id", "kind"), CONSTRAINT "ck_recordings_kind" CHECK ("kind" IN ('audio', 'video')), CONSTRAINT "PK_8c3247d5ee4551d59bb2115a484" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "viewings" ADD "review" character varying(5000)`,
    );
    await queryRunner.query(
      `ALTER TABLE "recordings" ADD CONSTRAINT "FK_dc9ce919082d24cae3921bc6f8d" FOREIGN KEY ("viewing_id") REFERENCES "viewings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recordings" DROP CONSTRAINT "FK_dc9ce919082d24cae3921bc6f8d"`,
    );
    await queryRunner.query(`ALTER TABLE "viewings" DROP COLUMN "review"`);
    await queryRunner.query(`DROP TABLE "recordings"`);
  }
}
