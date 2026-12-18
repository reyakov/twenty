import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

// Safe to re-run: a workspace upgraded from the early 2.72 tree already has these columns and tables
@RegisteredInstanceCommand('2.72.0', 1797477724517)
export class AddRecordOwnershipFastInstanceCommand implements FastInstanceCommand {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const fieldPermissionColumns: { columnName: string }[] =
      await queryRunner.query(
        `SELECT column_name AS "columnName" FROM information_schema.columns WHERE table_schema = 'core' AND table_name = 'fieldPermission' AND column_name IN ('restrictFieldValueToCreator', 'restrictFieldValueToOwner')`,
      );
    const fieldPermissionColumnNames = fieldPermissionColumns.map(
      ({ columnName }) => columnName,
    );

    if (fieldPermissionColumnNames.includes('restrictFieldValueToCreator')) {
      await queryRunner.query(
        'ALTER TABLE "core"."fieldPermission" RENAME COLUMN "restrictFieldValueToCreator" TO "restrictFieldValueToOwner"',
      );
    } else if (
      !fieldPermissionColumnNames.includes('restrictFieldValueToOwner')
    ) {
      await queryRunner.query(
        'ALTER TABLE "core"."fieldPermission" ADD "restrictFieldValueToOwner" boolean',
      );
    }

    await queryRunner.query(
      'ALTER TABLE "core"."fieldPermission" ADD COLUMN IF NOT EXISTS "restrictFieldValueToOwnerAndSupporter" boolean',
    );
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordSupporter" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "objectMetadataId" uuid NOT NULL, "recordId" uuid NOT NULL, "workspaceMemberId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5600eac0e0c5c0355b9eb19be22" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD_MEMBER_UNIQUE" ON "core"."recordSupporter" ("workspaceId", "objectMetadataId", "recordId", "workspaceMemberId") ',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD" ON "core"."recordSupporter" ("workspaceId", "objectMetadataId", "recordId") ',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_RECORD_SUPPORTER_WORKSPACE_MEMBER" ON "core"."recordSupporter" ("workspaceId", "workspaceMemberId") ',
    );
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordOwnerField" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "objectMetadataId" uuid NOT NULL, "fieldMetadataId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_385d02f1df0b76a24619e783794" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_RECORD_OWNER_FIELD_WORKSPACE_OBJECT_UNIQUE" ON "core"."recordOwnerField" ("workspaceId", "objectMetadataId") ',
    );

    const existingConstraints: { constraintName: string }[] =
      await queryRunner.query(
        `SELECT constraint_name AS "constraintName" FROM information_schema.table_constraints WHERE constraint_schema = 'core' AND constraint_name IN ('FK_dcf0c45190ade056562f86a379b', 'FK_cae257a6269c25c72281ad7182f')`,
      );
    const existingConstraintNames = new Set(
      existingConstraints.map(({ constraintName }) => constraintName),
    );

    if (!existingConstraintNames.has('FK_dcf0c45190ade056562f86a379b')) {
      await queryRunner.query(
        'ALTER TABLE "core"."recordSupporter" ADD CONSTRAINT "FK_dcf0c45190ade056562f86a379b" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
      );
    }
    if (!existingConstraintNames.has('FK_cae257a6269c25c72281ad7182f')) {
      await queryRunner.query(
        'ALTER TABLE "core"."recordOwnerField" ADD CONSTRAINT "FK_cae257a6269c25c72281ad7182f" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "core"."recordOwnerField" DROP CONSTRAINT "FK_cae257a6269c25c72281ad7182f"',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."recordSupporter" DROP CONSTRAINT "FK_dcf0c45190ade056562f86a379b"',
    );
    await queryRunner.query(
      'DROP INDEX "core"."IDX_RECORD_OWNER_FIELD_WORKSPACE_OBJECT_UNIQUE"',
    );
    await queryRunner.query('DROP TABLE "core"."recordOwnerField"');
    await queryRunner.query(
      'DROP INDEX "core"."IDX_RECORD_SUPPORTER_WORKSPACE_MEMBER"',
    );
    await queryRunner.query(
      'DROP INDEX "core"."IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD"',
    );
    await queryRunner.query(
      'DROP INDEX "core"."IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD_MEMBER_UNIQUE"',
    );
    await queryRunner.query('DROP TABLE "core"."recordSupporter"');
    await queryRunner.query(
      'ALTER TABLE "core"."fieldPermission" DROP COLUMN "restrictFieldValueToOwnerAndSupporter"',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."fieldPermission" RENAME COLUMN "restrictFieldValueToOwner" TO "restrictFieldValueToCreator"',
    );
  }
}
