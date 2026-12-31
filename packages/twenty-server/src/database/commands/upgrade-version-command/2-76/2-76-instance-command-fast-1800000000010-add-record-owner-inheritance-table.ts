import { QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.76.0', 1800000000010)
export class AddRecordOwnerInheritanceTableFastInstanceCommand
  implements FastInstanceCommand
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordOwnerInheritance" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "targetObjectMetadataId" uuid NOT NULL, "relationFieldMetadataId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_recordOwnerInheritance" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET_FIELD_UNIQUE" ON "core"."recordOwnerInheritance" ("workspaceId", "targetObjectMetadataId", "relationFieldMetadataId") ',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET" ON "core"."recordOwnerInheritance" ("workspaceId", "targetObjectMetadataId") ',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."recordOwnerInheritance" DROP CONSTRAINT IF EXISTS "FK_RECORD_OWNER_INHERITANCE_WORKSPACE"',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."recordOwnerInheritance" ADD CONSTRAINT "FK_RECORD_OWNER_INHERITANCE_WORKSPACE" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "core"."IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "core"."IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET_FIELD_UNIQUE"',
    );
    await queryRunner.query(
      'DROP TABLE IF EXISTS "core"."recordOwnerInheritance"',
    );
  }
}
