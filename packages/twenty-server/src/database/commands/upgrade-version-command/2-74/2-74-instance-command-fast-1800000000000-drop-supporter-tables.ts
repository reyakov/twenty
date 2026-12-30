import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

// recordSupporter rows still have to be converted by the workspace command, so the table is only dropped once it is empty.
@RegisteredInstanceCommand('2.74.0', 1800000000000)
export class DropSupporterTablesFastInstanceCommand implements FastInstanceCommand {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE IF EXISTS "core"."recordSupporterInheritance"',
    );
    await queryRunner.query(
      `DO $$
      BEGIN
        IF to_regclass('core."recordSupporter"') IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM "core"."recordSupporter" LIMIT 1) THEN
          DROP TABLE "core"."recordSupporter";
        END IF;
      END $$`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordSupporterInheritance" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "targetObjectMetadataId" uuid NOT NULL, "relationFieldMetadataId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_recordSupporterInheritance" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordSupporter" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "objectMetadataId" uuid NOT NULL, "recordId" uuid NOT NULL, "workspaceMemberId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5600eac0e0c5c0355b9eb19be22" PRIMARY KEY ("id"))',
    );
  }
}
