import { InjectDataSource } from '@nestjs/typeorm';
import { Command } from 'nest-commander';
import { isDefined } from 'twenty-shared/utils';
import { DataSource } from 'typeorm';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { FieldMetadataService } from 'src/engine/metadata-modules/field-metadata/services/field-metadata.service';
import { getWorkspaceSchemaContextForMigration } from 'src/engine/workspace-manager/workspace-migration/workspace-migration-runner/utils/get-workspace-schema-context-for-migration.util';
import { escapeIdentifier } from 'src/engine/workspace-manager/workspace-migration/utils/remove-sql-injection.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

// Single valued "supporter" relations that the built-in Supporters field replaces
const LEGACY_SUPPORTER_FIELD_NAMES = ['nguoiHoTroSupporter'];

// Objects with several member relations cannot resolve their owner alone, so their owner is pinned once here
const OWNER_FIELD_NAME_BY_OBJECT_NAME_SINGULAR: Record<string, string> = {
  suggestedLead: 'ownerKhiDuyet',
};

// The rule tables are changed with plain SQL, so the maps reading them are stale until recomputed
const RULE_CACHE_KEY_NAMES = [
  'flatFieldMetadataMaps',
  'flatFieldMetadataMapsOrm',
  'flatRowLevelPermissionPredicateMaps',
  'flatRowLevelPermissionPredicateGroupMaps',
  'flatRowLevelPermissionRuleMaps',
  'rolesPermissions',
] as const;

@RegisteredWorkspaceCommand('2.72.0', 1797477724518)
@Command({
  name: 'upgrade:2-72:move-supporters-to-record-supporters',
  description:
    'Copy single valued supporter relations into the built-in Supporters field, remove those relations and pin object owner fields',
})
export class MoveSupportersToRecordSupportersCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly fieldMetadataService: FieldMetadataService,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const legacySupporterFields: {
      id: string;
      name: string;
      objectMetadataId: string;
    }[] = await this.dataSource.query(
      `SELECT "field"."id", "field"."name", "object"."id" AS "objectMetadataId"
      FROM "core"."fieldMetadata" "field"
      JOIN "core"."objectMetadata" "object" ON "object"."id" = "field"."objectMetadataId"
      WHERE "field"."workspaceId" = $1
      AND "field"."name" = ANY($2::text[])
      AND "field"."type" = 'RELATION'
      AND "field"."isActive" = true`,
      [workspaceId, LEGACY_SUPPORTER_FIELD_NAMES],
    );

    const flatObjectMetadataMaps =
      legacySupporterFields.length > 0
        ? (
            await this.workspaceCacheService.getOrRecompute(workspaceId, [
              'flatObjectMetadataMaps',
            ])
          ).flatObjectMetadataMaps
        : undefined;

    for (const legacySupporterField of legacySupporterFields) {
      const { id, name, objectMetadataId } = legacySupporterField;
      const flatObjectMetadata = isDefined(flatObjectMetadataMaps)
        ? findFlatEntityByIdInFlatEntityMaps({
            flatEntityId: objectMetadataId,
            flatEntityMaps: flatObjectMetadataMaps,
          })
        : undefined;

      if (!isDefined(flatObjectMetadata)) {
        throw new Error(
          `Object ${objectMetadataId} of the field ${name} was not found in workspace ${workspaceId}`,
        );
      }

      const { schemaName, tableName } = getWorkspaceSchemaContextForMigration({
        workspaceId,
        objectMetadata: flatObjectMetadata,
      });
      const recordTable = `${escapeIdentifier(schemaName)}.${escapeIdentifier(tableName)}`;
      const supporterColumn = escapeIdentifier(`${name}Id`);
      const objectNameSingular = flatObjectMetadata.nameSingular;

      const supporterCount: { count: number }[] = await this.dataSource.query(
        `SELECT COUNT(*)::int AS "count" FROM ${recordTable} WHERE ${supporterColumn} IS NOT NULL`,
      );

      this.logger.log(
        `${options.dryRun ? '[DRY RUN] Would copy' : 'Copying'} ${supporterCount[0].count} supporter(s) of ${objectNameSingular}.${name} and remove the field in workspace ${workspaceId}`,
      );

      if (options.dryRun) {
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO "core"."recordSupporter" ("workspaceId", "objectMetadataId", "recordId", "workspaceMemberId")
        SELECT $1, $2, "record"."id", "record".${supporterColumn}
        FROM ${recordTable} "record"
        WHERE "record".${supporterColumn} IS NOT NULL
        ON CONFLICT DO NOTHING`,
        [workspaceId, objectMetadataId],
      );

      await this.removeRulesOnField({ workspaceId, fieldMetadataId: id });

      await this.fieldMetadataService.deleteOneField({
        deleteOneFieldInput: { id },
        workspaceId,
      });
    }

    for (const [objectNameSingular, fieldName] of Object.entries(
      OWNER_FIELD_NAME_BY_OBJECT_NAME_SINGULAR,
    )) {
      const ownerField: { objectMetadataId: string; fieldMetadataId: string }[] =
        await this.dataSource.query(
          `SELECT "object"."id" AS "objectMetadataId", "field"."id" AS "fieldMetadataId"
          FROM "core"."objectMetadata" "object"
          JOIN "core"."fieldMetadata" "field" ON "field"."objectMetadataId" = "object"."id"
          WHERE "object"."workspaceId" = $1
          AND "object"."nameSingular" = $2
          AND "object"."isActive" = true
          AND "field"."name" = $3
          AND "field"."isActive" = true`,
          [workspaceId, objectNameSingular, fieldName],
        );

      if (!isDefined(ownerField[0])) {
        continue;
      }

      this.logger.log(
        `${options.dryRun ? '[DRY RUN] Would pin' : 'Pinning'} ${objectNameSingular}.${fieldName} as the owner field in workspace ${workspaceId}`,
      );

      if (options.dryRun) {
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO "core"."recordOwnerField" ("workspaceId", "objectMetadataId", "fieldMetadataId")
        VALUES ($1, $2, $3)
        ON CONFLICT ON CONSTRAINT "IDX_RECORD_OWNER_FIELD_WORKSPACE_OBJECT_UNIQUE" DO NOTHING`,
        [
          workspaceId,
          ownerField[0].objectMetadataId,
          ownerField[0].fieldMetadataId,
        ],
      );
    }
  }

  // A field a rule still uses cannot be deleted, so the conditions on it go first and the other ones stay
  private async removeRulesOnField({
    workspaceId,
    fieldMetadataId,
  }: {
    workspaceId: string;
    fieldMetadataId: string;
  }): Promise<void> {
    const affectedRuleIds: { rowLevelPermissionRuleId: string }[] =
      await this.dataSource.query(
        `SELECT DISTINCT "rowLevelPermissionRuleId" FROM "core"."rowLevelPermissionPredicate"
        WHERE "workspaceId" = $1 AND "fieldMetadataId" = $2
        AND "rowLevelPermissionRuleId" IS NOT NULL`,
        [workspaceId, fieldMetadataId],
      );

    await this.dataSource.query(
      `DELETE FROM "core"."rowLevelPermissionPredicate"
      WHERE "workspaceId" = $1 AND "fieldMetadataId" = $2`,
      [workspaceId, fieldMetadataId],
    );

    if (affectedRuleIds.length > 0) {
      // A group without any predicate or child group matches nothing, so the rule editor must not be left with an empty one
      await this.dataSource.query(
        `DELETE FROM "core"."rowLevelPermissionPredicateGroup" "group"
        WHERE "group"."workspaceId" = $1
        AND "group"."rowLevelPermissionRuleId" = ANY($2::uuid[])
        AND NOT EXISTS (
          SELECT 1 FROM "core"."rowLevelPermissionPredicate" "predicate"
          WHERE "predicate"."rowLevelPermissionPredicateGroupId" = "group"."id"
        )
        AND NOT EXISTS (
          SELECT 1 FROM "core"."rowLevelPermissionPredicateGroup" "child"
          WHERE "child"."parentRowLevelPermissionPredicateGroupId" = "group"."id"
        )`,
        [
          workspaceId,
          affectedRuleIds.map(
            ({ rowLevelPermissionRuleId }) => rowLevelPermissionRuleId,
          ),
        ],
      );
    }

    await this.workspaceCacheService.invalidateAndRecompute(
      workspaceId,
      [...RULE_CACHE_KEY_NAMES],
    );
  }
}
