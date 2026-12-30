import { Command } from 'nest-commander';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { ADD_RECORD_SUPPORTER_INHERITANCE_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-74/add-record-supporter-inheritance-upgrade-command-name.constant';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';

@RegisteredWorkspaceCommand('2.74.0', 1798099069702)
@Command({
  name: 'upgrade:2-74:create-record-supporter-inheritance-table',
  description:
    'Create the record supporter inheritance configuration table for workspaces whose 2.74 upgrade cursor already passed the 2.74 instance segment',
})
export class CreateRecordSupporterInheritanceTableCommand extends ProvisionedWorkspaceCommandRunner {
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
        `[DRY RUN] Would ensure recordSupporterInheritance table for workspace ${workspaceId}`,
      );

      return;
    }

    if (!dataSource) {
      throw new Error(
        `Workspace data source is required to create recordSupporterInheritance table for workspace ${workspaceId}`,
      );
    }

    await dataSource.query(
      'CREATE TABLE IF NOT EXISTS "core"."recordSupporterInheritance" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "targetObjectMetadataId" uuid NOT NULL, "relationFieldMetadataId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_recordSupporterInheritance" PRIMARY KEY ("id"))',
    );
    await dataSource.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_RECORD_SUPPORTER_INHERITANCE_WORKSPACE_TARGET_FIELD_UNIQUE" ON "core"."recordSupporterInheritance" ("workspaceId", "targetObjectMetadataId", "relationFieldMetadataId")',
    );
    await dataSource.query(
      'CREATE INDEX IF NOT EXISTS "IDX_RECORD_SUPPORTER_INHERITANCE_WORKSPACE_TARGET" ON "core"."recordSupporterInheritance" ("workspaceId", "targetObjectMetadataId")',
    );
    await dataSource.query(
      'ALTER TABLE "core"."recordSupporterInheritance" DROP CONSTRAINT IF EXISTS "FK_RECORD_SUPPORTER_INHERITANCE_WORKSPACE"',
    );
    await dataSource.query(
      'ALTER TABLE "core"."recordSupporterInheritance" ADD CONSTRAINT "FK_RECORD_SUPPORTER_INHERITANCE_WORKSPACE" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION',
    );

    await dataSource.query(
      `INSERT INTO "core"."upgradeMigration"
        ("id", "name", "status", "attempt", "executedByVersion", "workspaceId", "isInitial", "createdAt")
       SELECT uuid_generate_v4(), $1::text, 'completed',
         COALESCE((SELECT MAX("attempt") FROM "core"."upgradeMigration" WHERE "name" = $1::text AND "workspaceId" IS NULL), 0) + 1,
         '2.74.0', NULL, false, now() - interval '1 second'
       WHERE NOT EXISTS (
         SELECT 1 FROM "core"."upgradeMigration"
         WHERE "name" = $1::text AND "workspaceId" IS NULL AND "status" = 'completed'
       )`,
      [ADD_RECORD_SUPPORTER_INHERITANCE_UPGRADE_COMMAND_NAME],
    );

    this.logger.log(
      `Ensured recordSupporterInheritance table for workspace ${workspaceId}`,
    );
  }
}
