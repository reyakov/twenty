import { InjectDataSource } from '@nestjs/typeorm';
import { Command } from 'nest-commander';
import { type DataSource } from 'typeorm';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const RESTRICTED_SYSTEM_FIELD_PERMISSION_SQL = `
  SELECT count(*)::int AS count
  FROM "core"."fieldPermission" "fieldPermission"
  JOIN "core"."fieldMetadata" "fieldMetadata"
    ON "fieldMetadata"."id" = "fieldPermission"."fieldMetadataId"
  WHERE "fieldPermission"."workspaceId" = $1
    AND "fieldMetadata"."workspaceId" = $1
    AND "fieldMetadata"."isSystem" = true
    AND (
      "fieldPermission"."restrictFieldValueToOwner" IS NOT NULL
      OR "fieldPermission"."restrictFieldValueToOwnerAndSupporter" IS NOT NULL
    )
`;

@RegisteredWorkspaceCommand('2.73.0', 1797586144131)
@Command({
  name: 'upgrade:2-73:clear-system-field-restrictions',
  description:
    'Clear record owner and supporter field restrictions stored on system fields',
})
export class ClearSystemFieldRestrictionsCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const [{ count }] = await this.dataSource.query(
      RESTRICTED_SYSTEM_FIELD_PERMISSION_SQL,
      [workspaceId],
    );

    if (count === 0) {
      return;
    }

    if (options.dryRun) {
      this.logger.log(
        `[DRY RUN] Workspace ${workspaceId}: clearing restrictions on ${count} system field permission row(s)`,
      );
      return;
    }

    await this.dataSource.query(
      `UPDATE "core"."fieldPermission" "fieldPermission"
      SET "restrictFieldValueToOwner" = NULL,
        "restrictFieldValueToOwnerAndSupporter" = NULL,
        "updatedAt" = now()
      FROM "core"."fieldMetadata" "fieldMetadata"
      WHERE "fieldMetadata"."id" = "fieldPermission"."fieldMetadataId"
        AND "fieldPermission"."workspaceId" = $1
        AND "fieldMetadata"."workspaceId" = $1
        AND "fieldMetadata"."isSystem" = true
        AND (
          "fieldPermission"."restrictFieldValueToOwner" IS NOT NULL
          OR "fieldPermission"."restrictFieldValueToOwnerAndSupporter" IS NOT NULL
        )`,
      [workspaceId],
    );

    await this.dataSource.query(
      `DELETE FROM "core"."fieldPermission" "fieldPermission"
      USING "core"."fieldMetadata" "fieldMetadata"
      WHERE "fieldMetadata"."id" = "fieldPermission"."fieldMetadataId"
        AND "fieldPermission"."workspaceId" = $1
        AND "fieldMetadata"."workspaceId" = $1
        AND "fieldMetadata"."isSystem" = true
        AND "fieldPermission"."canReadFieldValue" IS NULL
        AND "fieldPermission"."canUpdateFieldValue" IS NULL
        AND "fieldPermission"."restrictFieldValueToOwner" IS NULL
        AND "fieldPermission"."restrictFieldValueToOwnerAndSupporter" IS NULL`,
      [workspaceId],
    );

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'rolesPermissions',
      'flatFieldPermissionMaps',
    ]);

    this.logger.log(
      `Workspace ${workspaceId}: cleared restrictions on ${count} system field permission row(s)`,
    );
  }
}
