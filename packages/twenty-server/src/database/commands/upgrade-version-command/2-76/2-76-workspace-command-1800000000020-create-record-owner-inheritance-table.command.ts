import { Command } from 'nest-commander';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { ADD_RECORD_OWNER_INHERITANCE_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-76/add-record-owner-inheritance-upgrade-command-name.constant';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';

@RegisteredWorkspaceCommand('2.76.0', 1800000000020)
@Command({
  name: 'upgrade:2-76:create-record-owner-inheritance-table',
  description:
    'Create the record owner inheritance configuration table for workspaces whose 2.76 upgrade cursor already passed the 2.76 instance segment',
})
export class CreateRecordOwnerInheritanceTableCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    dataSource,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    if (options.dryRun ?? false) {
      this.logger.log(
        `[DRY RUN] Would ensure recordOwnerInheritance table for workspace ${workspaceId}`,
      );

      return;
    }

    if (!dataSource) {
      throw new Error(
        `Workspace data source is required to create recordOwnerInheritance table for workspace ${workspaceId}`,
      );
    }

    await dataSource.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordOwnerInheritance" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "targetObjectMetadataId" uuid NOT NULL, "relationFieldMetadataId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_recordOwnerInheritance" PRIMARY KEY ("id"))',
    );
    await dataSource.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET_FIELD_UNIQUE" ON "core"."recordOwnerInheritance" ("workspaceId", "targetObjectMetadataId", "relationFieldMetadataId")',
    );
    await dataSource.query(
      'CREATE INDEX IF NOT EXISTS "IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET" ON "core"."recordOwnerInheritance" ("workspaceId", "targetObjectMetadataId")',
    );
    await dataSource.query(
      'ALTER TABLE "core"."recordOwnerInheritance" DROP CONSTRAINT IF EXISTS "FK_RECORD_OWNER_INHERITANCE_WORKSPACE"',
    );
    await dataSource.query(
      'ALTER TABLE "core"."recordOwnerInheritance" ADD CONSTRAINT "FK_RECORD_OWNER_INHERITANCE_WORKSPACE" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );

    await dataSource.query(
      `INSERT INTO "core"."upgradeMigration"
        ("id", "name", "status", "attempt", "executedByVersion", "workspaceId", "isInitial", "createdAt")
       SELECT uuid_generate_v4(), $1::text, 'completed',
         COALESCE((SELECT MAX("attempt") FROM "core"."upgradeMigration" WHERE "name" = $1::text AND "workspaceId" IS NULL), 0) + 1,
         '2.76.0', NULL, false,
         COALESCE(
           (
             SELECT MIN("createdAt") - interval '1 second'
             FROM "core"."upgradeMigration"
             WHERE "workspaceId" IS NULL
               AND "name" LIKE '2.76.0_%'
               AND "name" <> $1::text
           ),
           now()
         )
       WHERE NOT EXISTS (
         SELECT 1 FROM "core"."upgradeMigration"
         WHERE "name" = $1::text AND "workspaceId" IS NULL AND "status" = 'completed'
       )`,
      [ADD_RECORD_OWNER_INHERITANCE_UPGRADE_COMMAND_NAME],
    );

    this.logger.log(
      `Ensured recordOwnerInheritance table for workspace ${workspaceId}`,
    );
  }
}
