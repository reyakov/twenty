import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

// The member groups feature was removed in 2.73; drop its tables and role column.
@RegisteredInstanceCommand('2.73.0', 1797580627716)
export class RemoveWorkspaceMemberGroupsFastInstanceCommand
  implements FastInstanceCommand
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE IF EXISTS "core"."workspaceMemberGroupMembership"',
    );
    await queryRunner.query(
      'DROP TABLE IF EXISTS "core"."workspaceMemberGroup"',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."role" DROP COLUMN IF EXISTS "restrictRecordsToGroup"',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE "core"."workspaceMemberGroup" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_fcd3bd9237de8e69476d3e7935a" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "IDX_WORKSPACE_MEMBER_GROUP_NAME_WORKSPACE_ID_UNIQUE" ON "core"."workspaceMemberGroup" ("workspaceId", "name") ',
    );
    await queryRunner.query(
      'CREATE TABLE "core"."workspaceMemberGroupMembership" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "workspaceMemberId" uuid NOT NULL, "workspaceMemberGroupId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f5a2272e17d64f03486304c8e75" PRIMARY KEY ("id"))',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "IDX_WORKSPACE_MEMBER_GROUP_MEMBERSHIP_WORKSPACE_MEMBER_UNIQUE" ON "core"."workspaceMemberGroupMembership" ("workspaceId", "workspaceMemberId") ',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."role" ADD "restrictRecordsToGroup" boolean',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."workspaceMemberGroup" ADD CONSTRAINT "FK_4bdf7d29fbe6fbe047a7d1b86c7" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."workspaceMemberGroupMembership" ADD CONSTRAINT "FK_b445be47f2f8de04ba6256b5ac1" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE "core"."workspaceMemberGroupMembership" ADD CONSTRAINT "FK_WORKSPACE_MEMBER_GROUP_MEMBERSHIP_GROUP" FOREIGN KEY ("workspaceMemberGroupId") REFERENCES "core"."workspaceMemberGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );
  }
}
