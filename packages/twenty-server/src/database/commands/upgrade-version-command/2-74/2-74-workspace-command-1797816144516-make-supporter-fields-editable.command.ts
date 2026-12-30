import { Command } from 'nest-commander';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { WorkspaceMigrationValidateBuildAndRunService } from 'src/engine/workspace-manager/workspace-migration/services/workspace-migration-validate-build-and-run-service';

@RegisteredWorkspaceCommand('2.74.0', 1797816144516)
@Command({
  name: 'upgrade:2-74:make-supporter-fields-editable',
  description:
    'Clear isSystemSideEffect on Supporters relation fields so their labels can be edited like Account Owner',
})
export class MakeSupporterFieldsEditableCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly workspaceMigrationValidateBuildAndRunService: WorkspaceMigrationValidateBuildAndRunService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const { flatFieldMetadataMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatFieldMetadataMaps',
      ]);
    const now = new Date().toISOString();
    const fieldsToUpdate = Object.values(
      flatFieldMetadataMaps.byUniversalIdentifier,
    )
      .filter(isDefined)
      .filter(
        (flatFieldMetadata) =>
          flatFieldMetadata.name === 'supporters' &&
          flatFieldMetadata.type === FieldMetadataType.RELATION &&
          flatFieldMetadata.isSystemSideEffect,
      )
      .map((flatFieldMetadata) => ({
        ...flatFieldMetadata,
        isSystemSideEffect: false,
        updatedAt: now,
      }));

    if (fieldsToUpdate.length === 0) {
      return;
    }

    if (options.dryRun) {
      this.logger.log(
        `[DRY RUN] Would make ${fieldsToUpdate.length} Supporters field(s) editable for workspace ${workspaceId}`,
      );

      return;
    }

    const fieldsByApplicationUniversalIdentifier = new Map<
      string,
      FlatFieldMetadata[]
    >();

    for (const flatFieldMetadata of fieldsToUpdate) {
      const applicationFields =
        fieldsByApplicationUniversalIdentifier.get(
          flatFieldMetadata.applicationUniversalIdentifier,
        ) ?? [];

      applicationFields.push(flatFieldMetadata);
      fieldsByApplicationUniversalIdentifier.set(
        flatFieldMetadata.applicationUniversalIdentifier,
        applicationFields,
      );
    }

    for (const [
      applicationUniversalIdentifier,
      applicationFields,
    ] of fieldsByApplicationUniversalIdentifier) {
      const migrationResult =
        await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunLegacyWorkspaceMigration(
          {
            shouldDeferActions: false,
            isSystemBuild: true,
            applicationUniversalIdentifier,
            workspaceId,
            allFlatEntityOperationByMetadataName: {
              fieldMetadata: {
                flatEntityToCreate: [],
                flatEntityToDelete: [],
                flatEntityToUpdate: applicationFields,
              },
            },
          },
        );

      if (migrationResult.status === 'fail') {
        throw new Error(
          `Failed to make Supporters fields editable for workspace ${workspaceId}:\n${JSON.stringify(migrationResult, null, 2)}`,
        );
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatFieldMetadataMaps',
    ]);

    this.logger.log(
      `Made ${fieldsToUpdate.length} Supporters field(s) editable for workspace ${workspaceId}`,
    );
  }
}
