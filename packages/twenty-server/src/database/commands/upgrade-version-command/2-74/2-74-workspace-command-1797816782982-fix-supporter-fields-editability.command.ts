import { Command } from 'nest-commander';
import { isDefined } from 'twenty-shared/utils';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

// isSystemSideEffect is excluded from workspace migration comparisons, so it has to be updated directly
@RegisteredWorkspaceCommand('2.74.0', 1797816782982)
@Command({
  name: 'upgrade:2-74:fix-supporter-fields-editability',
  description:
    'Clear isSystemSideEffect on Supporters fields so their labels can be edited like Account Owner',
})
export class FixSupporterFieldsEditabilityCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    dataSource,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    if (!isDefined(dataSource)) {
      throw new Error(
        `Missing data source for workspace ${workspaceId} when fixing Supporters fields editability`,
      );
    }

    if (options.dryRun) {
      this.logger.log(
        `[DRY RUN] Would clear isSystemSideEffect on Supporters fields for workspace ${workspaceId}`,
      );

      return;
    }

    const updatedFields: { id: string }[] = await dataSource.query(
      `UPDATE "core"."fieldMetadata" SET "isSystemSideEffect" = false, "updatedAt" = now() WHERE "workspaceId" = $1 AND "name" = $2 AND "isSystemSideEffect" = true RETURNING "id"`,
      [workspaceId, 'supporters'],
    );

    if (updatedFields.length === 0) {
      return;
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatFieldMetadataMaps',
    ]);

    this.logger.log(
      `Cleared isSystemSideEffect on ${updatedFields.length} Supporters field(s) for workspace ${workspaceId}`,
    );
  }
}
