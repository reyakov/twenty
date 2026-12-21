import { Command } from 'nest-commander';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { isDefined, isNonEmptyString } from 'twenty-shared/utils';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { getStandardFlatEntitiesToCreateOrThrow } from 'src/database/commands/upgrade-version-command/2-10/utils/get-standard-flat-entities-to-create-or-throw.util';
import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type FlatIndexMetadata } from 'src/engine/metadata-modules/flat-index-metadata/types/flat-index-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { buildSystemRelationFlatFieldMetadatasForObject } from 'src/engine/metadata-modules/object-metadata/utils/build-system-relation-flat-field-metadatas-for-object.util';
import { isBusinessRecordObject } from 'src/engine/metadata-modules/flat-object-metadata/utils/is-business-record-object.util';
import { computeObjectTargetTable } from 'src/engine/utils/compute-object-target-table.util';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { computeTwentyStandardApplicationAllFlatEntityMaps } from 'src/engine/workspace-manager/twenty-standard-application/utils/twenty-standard-application-all-flat-entity-maps.constant';
import { WorkspaceMigrationValidateBuildAndRunService } from 'src/engine/workspace-manager/workspace-migration/services/workspace-migration-validate-build-and-run-service';

const quoteIdentifier = (identifier: string): string =>
  `"${identifier.replace(/"/g, '""')}"`;

const SUPPORTER_FIELD_UNIVERSAL_IDENTIFIERS = [
  ...Object.values(STANDARD_OBJECTS.supporter.fields).map(
    ({ universalIdentifier }) => universalIdentifier,
  ),
  STANDARD_OBJECTS.company.fields.supporters.universalIdentifier,
  STANDARD_OBJECTS.note.fields.supporters.universalIdentifier,
  STANDARD_OBJECTS.opportunity.fields.supporters.universalIdentifier,
  STANDARD_OBJECTS.person.fields.supporters.universalIdentifier,
  STANDARD_OBJECTS.task.fields.supporters.universalIdentifier,
  STANDARD_OBJECTS.workspaceMember.fields.supportedRecords
    .universalIdentifier,
];

@RegisteredWorkspaceCommand('2.74.0', 1797813759169)
@Command({
  name: 'upgrade:2-74:add-supporter-relation',
  description:
    'Create the standard supporter junction object, add the Supporters relation to business objects, provision existing custom objects and migrate legacy record supporters',
})
export class AddSupporterRelationCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    private readonly applicationService: ApplicationService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly workspaceMigrationValidateBuildAndRunService: WorkspaceMigrationValidateBuildAndRunService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    dataSource,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const isDryRun = options.dryRun ?? false;

    const { flatObjectMetadataMaps, flatFieldMetadataMaps, flatIndexMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
        'flatIndexMaps',
      ]);

    const { twentyStandardFlatApplication } =
      await this.applicationService.findWorkspaceTwentyStandardAndCustomApplicationOrThrow(
        { workspaceId },
      );

    const now = new Date().toISOString();
    const { allFlatEntityMaps: standardAllFlatEntityMaps } =
      computeTwentyStandardApplicationAllFlatEntityMaps({
        now,
        workspaceId,
        twentyStandardApplicationId: twentyStandardFlatApplication.id,
      });

    const flatObjectMetadataToCreate =
      getStandardFlatEntitiesToCreateOrThrow<FlatObjectMetadata>({
        standardFlatEntityMaps:
          standardAllFlatEntityMaps.flatObjectMetadataMaps,
        existingFlatEntityMaps: flatObjectMetadataMaps,
        universalIdentifiers: [STANDARD_OBJECTS.supporter.universalIdentifier],
      });
    const flatFieldMetadatasToCreate =
      getStandardFlatEntitiesToCreateOrThrow<FlatFieldMetadata>({
        standardFlatEntityMaps: standardAllFlatEntityMaps.flatFieldMetadataMaps,
        existingFlatEntityMaps: flatFieldMetadataMaps,
        universalIdentifiers: SUPPORTER_FIELD_UNIVERSAL_IDENTIFIERS,
      });

    if (isDryRun) {
      this.logger.log(
        `[DRY RUN] Would create ${flatObjectMetadataToCreate.length} supporter object(s) and ${flatFieldMetadatasToCreate.length} supporter field(s) for workspace ${workspaceId}`,
      );

      return;
    }

    if (
      flatObjectMetadataToCreate.length > 0 ||
      flatFieldMetadatasToCreate.length > 0
    ) {
      const standardMigrationResult =
        await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunLegacyWorkspaceMigration(
          {
            shouldDeferActions: false,
            isSystemBuild: true,
            applicationUniversalIdentifier:
              twentyStandardFlatApplication.universalIdentifier,
            workspaceId,
            allFlatEntityOperationByMetadataName: {
              objectMetadata: {
                flatEntityToCreate: flatObjectMetadataToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
              fieldMetadata: {
                flatEntityToCreate: flatFieldMetadatasToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
            },
          },
        );

      if (standardMigrationResult.status === 'fail') {
        throw new Error(
          `Failed to create supporter standard metadata for workspace ${workspaceId}:\n${JSON.stringify(standardMigrationResult, null, 2)}`,
        );
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
    ]);

    const {
      flatObjectMetadataMaps: refreshedFlatObjectMetadataMaps,
      flatFieldMetadataMaps: refreshedFlatFieldMetadataMaps,
      flatIndexMaps: refreshedFlatIndexMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
    ]);
    const supporterFlatObjectMetadata =
      refreshedFlatObjectMetadataMaps.byUniversalIdentifier[
        STANDARD_OBJECTS.supporter.universalIdentifier
      ];

    if (!isDefined(supporterFlatObjectMetadata)) {
      throw new Error(
        `Supporter object not found for workspace ${workspaceId} after creation`,
      );
    }

    const businessObjectsWithoutSupporters = Object.values(
      refreshedFlatObjectMetadataMaps.byUniversalIdentifier,
    )
      .filter(isDefined)
      .filter(
        (flatObjectMetadata) =>
          isBusinessRecordObject({ flatObjectMetadata }) &&
          !Object.values(
            refreshedFlatFieldMetadataMaps.byUniversalIdentifier,
          ).some(
            (fieldMetadata) =>
              isDefined(fieldMetadata) &&
              fieldMetadata.objectMetadataId === flatObjectMetadata.id &&
              fieldMetadata.name === 'supporters',
          ),
      );

    const bundlesByApplicationUniversalIdentifier = new Map<
      string,
      ReturnType<typeof buildSystemRelationFlatFieldMetadatasForObject>
    >();

    for (const flatObjectMetadata of businessObjectsWithoutSupporters) {
      const { applicationUniversalIdentifier } = flatObjectMetadata;
      const bundles = buildSystemRelationFlatFieldMetadatasForObject({
        sourceFlatObjectMetadata: flatObjectMetadata,
        standardTargetFlatObjectMetadataByNameSingular: {
          supporter: supporterFlatObjectMetadata,
        },
        applicationUniversalIdentifier,
      });
      const existingBundles =
        bundlesByApplicationUniversalIdentifier.get(
          applicationUniversalIdentifier,
        ) ?? [];

      existingBundles.push(...bundles);
      bundlesByApplicationUniversalIdentifier.set(
        applicationUniversalIdentifier,
        existingBundles,
      );
    }

    for (const [
      applicationUniversalIdentifier,
      bundles,
    ] of bundlesByApplicationUniversalIdentifier) {
      const indexesToCreate = bundles
        .map(({ flatIndexMetadata }) => flatIndexMetadata)
        .filter(
          (flatIndexMetadata) =>
            !isDefined(
              refreshedFlatIndexMaps.byUniversalIdentifier[
                flatIndexMetadata.universalIdentifier
              ],
            ),
        );
      const applicationBundleResult =
        await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunLegacyWorkspaceMigration(
          {
            shouldDeferActions: false,
            isSystemBuild: true,
            workspaceId,
            applicationUniversalIdentifier,
            allFlatEntityOperationByMetadataName: {
              fieldMetadata: {
                flatEntityToCreate: bundles.flatMap(
                  ({ forwardFlatFieldMetadata, reverseFlatFieldMetadata }) => [
                    forwardFlatFieldMetadata,
                    reverseFlatFieldMetadata,
                  ],
                ),
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
              index: {
                flatEntityToCreate: indexesToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
            },
          },
        );

      if (applicationBundleResult.status === 'fail') {
        throw new Error(
          `Failed to provision supporters relation for application ${applicationUniversalIdentifier} in workspace ${workspaceId}:\n${JSON.stringify(applicationBundleResult, null, 2)}`,
        );
      }
    }

    if (isDefined(dataSource)) {
      await this.migrateLegacySupporters({
        workspaceId,
        dataSource,
        flatObjectMetadataMaps: refreshedFlatObjectMetadataMaps,
        flatFieldMetadataMaps: refreshedFlatFieldMetadataMaps,
        supporterFlatObjectMetadata,
      });
    }

    this.logger.log(
      `Supporters standard relation is ready for workspace ${workspaceId}`,
    );
  }

  private async migrateLegacySupporters({
    workspaceId,
    dataSource,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    supporterFlatObjectMetadata,
  }: {
    workspaceId: string;
    dataSource: NonNullable<RunOnWorkspaceArgs['dataSource']>;
    flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
    flatFieldMetadataMaps: FlatEntityMaps<FlatFieldMetadata>;
    supporterFlatObjectMetadata: FlatObjectMetadata;
  }): Promise<void> {
    const legacyTableRows: { table: string | null }[] = await dataSource.query(
      `SELECT to_regclass('core."recordSupporter"') AS table`,
    );

    if (!isNonEmptyString(legacyTableRows[0]?.table)) {
      return;
    }

    const legacySupporters: {
      id: string;
      workspaceId: string;
      objectMetadataId: string;
      recordId: string;
      workspaceMemberId: string;
    }[] = await dataSource.query(
      `SELECT "id", "workspaceId", "objectMetadataId", "recordId", "workspaceMemberId" FROM "core"."recordSupporter" WHERE "workspaceId" = $1`,
      [workspaceId],
    );

    if (legacySupporters.length === 0) {
      return;
    }

    const supporterMorphId =
      STANDARD_OBJECTS.supporter.morphIds.targetMorphId.morphId;
    const targetFieldByObjectMetadataId = new Map<
      string,
      { columnName: string }
    >();

    for (const fieldMetadata of Object.values(
      flatFieldMetadataMaps.byUniversalIdentifier,
    )) {
      if (
        !isDefined(fieldMetadata) ||
        fieldMetadata.objectMetadataId !== supporterFlatObjectMetadata.id ||
        fieldMetadata.morphId !== supporterMorphId ||
        !isNonEmptyString(fieldMetadata.relationTargetObjectMetadataId)
      ) {
        continue;
      }

      targetFieldByObjectMetadataId.set(
        fieldMetadata.relationTargetObjectMetadataId,
        {
          columnName: computeMorphOrRelationFieldJoinColumnName({
            name: fieldMetadata.name,
          }),
        },
      );
    }

    const tableName = computeObjectTargetTable(supporterFlatObjectMetadata);
    const qualifiedTableName = `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(tableName)}`;
    const workspaceMemberColumnName =
      computeMorphOrRelationFieldJoinColumnName({ name: 'workspaceMember' });

    const flatObjectMetadataById = new Map(
      Object.values(flatObjectMetadataMaps.byUniversalIdentifier)
        .filter(isDefined)
        .map((flatObjectMetadata) => [flatObjectMetadata.id, flatObjectMetadata]),
    );
    const workspaceMemberTableName = computeObjectTargetTable({
      nameSingular: 'workspaceMember',
      applicationUniversalIdentifier:
        supporterFlatObjectMetadata.applicationUniversalIdentifier,
    });
    const qualifiedWorkspaceMemberTableName = `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(workspaceMemberTableName)}`;

    for (const legacySupporter of legacySupporters) {
      const targetField = targetFieldByObjectMetadataId.get(
        legacySupporter.objectMetadataId,
      );
      const targetObjectMetadata = flatObjectMetadataById.get(
        legacySupporter.objectMetadataId,
      );

      if (!isDefined(targetField) || !isDefined(targetObjectMetadata)) {
        continue;
      }

      const qualifiedTargetTableName = `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(computeObjectTargetTable(targetObjectMetadata))}`;

      await dataSource.query(
        `INSERT INTO ${qualifiedTableName} ("id", ${quoteIdentifier(workspaceMemberColumnName)}, ${quoteIdentifier(targetField.columnName)}) SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM ${qualifiedWorkspaceMemberTableName} WHERE "id" = $2) AND EXISTS (SELECT 1 FROM ${qualifiedTargetTableName} WHERE "id" = $3) AND NOT EXISTS (SELECT 1 FROM ${qualifiedTableName} WHERE ${quoteIdentifier(workspaceMemberColumnName)} = $2 AND ${quoteIdentifier(targetField.columnName)} = $3 AND "deletedAt" IS NULL)`,
        [
          legacySupporter.id,
          legacySupporter.workspaceMemberId,
          legacySupporter.recordId,
        ],
      );
    }

    await dataSource.query(
      `DELETE FROM "core"."recordSupporter" WHERE "workspaceId" = $1`,
      [workspaceId],
    );
  }
}
