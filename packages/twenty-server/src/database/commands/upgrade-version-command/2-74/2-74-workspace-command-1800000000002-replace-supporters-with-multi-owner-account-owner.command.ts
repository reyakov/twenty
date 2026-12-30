import { InjectDataSource } from '@nestjs/typeorm';
import { Command } from 'nest-commander';
import { OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR } from 'twenty-shared/constants';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { capitalize, isDefined } from 'twenty-shared/utils';
import { type DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { getStandardFlatEntitiesToCreateOrThrow } from 'src/database/commands/upgrade-version-command/2-10/utils/get-standard-flat-entities-to-create-or-throw.util';
import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type FlatIndexMetadata } from 'src/engine/metadata-modules/flat-index-metadata/types/flat-index-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { isBusinessRecordObject } from 'src/engine/metadata-modules/flat-object-metadata/utils/is-business-record-object.util';
import { buildSystemRelationFlatFieldMetadatasForObject } from 'src/engine/metadata-modules/object-metadata/utils/build-system-relation-flat-field-metadatas-for-object.util';
import { AccessGroupSyncSchedulerService } from 'src/engine/permissions/internal/access-group/services/access-group-sync-scheduler.service';
import { computeObjectTargetTable } from 'src/engine/utils/compute-object-target-table.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { escapeIdentifier } from 'src/engine/workspace-manager/workspace-migration/utils/remove-sql-injection.util';
import { WorkspaceMigrationValidateBuildAndRunService } from 'src/engine/workspace-manager/workspace-migration/services/workspace-migration-validate-build-and-run-service';
import { computeTwentyStandardApplicationAllFlatEntityMaps } from 'src/engine/workspace-manager/twenty-standard-application/utils/twenty-standard-application-all-flat-entity-maps.constant';

const OLD_SUPPORTER_OBJECT_UNIVERSAL_IDENTIFIER =
  '11ce40b0-6032-4880-b2d7-8c39e4a2bbfd';
const OLD_STANDARD_INDEX_UNIVERSAL_IDENTIFIERS = [
  'ec2ebfc9-0c9b-4597-a87d-aa295e2d8bfe',
  'f48fa3b1-0cec-44da-a9e5-f8a5e766637e',
];
const REMOVED_WORKSPACE_MEMBER_FIELD_NAMES = [
  'assignedTasks',
  'accountOwnerForCompanies',
  'ownerForOpportunities',
  'assigneeForTasks',
  'supportedRecords',
  'accountOwnerForPeople',
];

const STANDARD_BUSINESS_OBJECT_OWNER_FIELD_UNIVERSAL_IDENTIFIERS: Record<
  string,
  string
> = {
  [STANDARD_OBJECTS.company.universalIdentifier]:
    STANDARD_OBJECTS.company.fields.accountOwner.universalIdentifier,
  [STANDARD_OBJECTS.note.universalIdentifier]:
    STANDARD_OBJECTS.note.fields.accountOwner.universalIdentifier,
  [STANDARD_OBJECTS.opportunity.universalIdentifier]:
    STANDARD_OBJECTS.opportunity.fields.owner.universalIdentifier,
  [STANDARD_OBJECTS.person.universalIdentifier]:
    STANDARD_OBJECTS.person.fields.accountOwner.universalIdentifier,
  [STANDARD_OBJECTS.task.universalIdentifier]:
    STANDARD_OBJECTS.task.fields.assignee.universalIdentifier,
};

const STANDARD_BUSINESS_OBJECTS = [
  STANDARD_OBJECTS.company,
  STANDARD_OBJECTS.note,
  STANDARD_OBJECTS.opportunity,
  STANDARD_OBJECTS.person,
  STANDARD_OBJECTS.task,
];

const RECORD_OWNER_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER =
  STANDARD_OBJECTS.recordOwner.fields.workspaceMember.universalIdentifier;
const WORKSPACE_MEMBER_OWNED_RECORDS_FIELD_UNIVERSAL_IDENTIFIER =
  STANDARD_OBJECTS.workspaceMember.fields.ownedRecords.universalIdentifier;

const getRecordOwnerTargetFieldUniversalIdentifier = (
  objectNameSingular: keyof typeof STANDARD_OBJECTS,
): string => {
  const capitalizedName = capitalize(objectNameSingular);
  const recordOwnerFields = STANDARD_OBJECTS.recordOwner.fields as Record<
    string,
    { universalIdentifier: string }
  >;
  const targetField = recordOwnerFields[`target${capitalizedName}`];

  if (!isDefined(targetField)) {
    throw new Error(
      `Standard recordOwner target field target${capitalizedName} not found`,
    );
  }

  return targetField.universalIdentifier;
};

type LegacyOwnerFieldInfo = {
  fieldId: string;
  objectMetadataId: string;
  objectNameSingular: string;
  objectUniversalIdentifier: string;
  originalName: string;
  originalUniversalIdentifier: string;
  originalApplicationUniversalIdentifier: string;
  legacyName: string;
  legacyUniversalIdentifier: string;
  legacyJoinColumn: string;
  label: string;
  description: string | null;
  icon: string;
  isNullable: boolean;
  isUIEditable: boolean;
  isLabelSyncedWithName: boolean;
  relationTargetFieldId: string | null;
  tableName: string;
  isCustomObject: boolean;
  targetColumnName: string;
  newFieldUniversalIdentifier?: string;
};

type CustomObjectCreationInfo = {
  objectMetadataId: string;
  objectNameSingular: string;
  desiredFieldName: string;
  newFieldUniversalIdentifier: string;
  oldFieldId: string | null;
  targetColumnName: string;
};

type RelationFieldSettingsShape = {
  relationType?: RelationType;
  junctionTargetFieldUniversalIdentifier?: string;
};

const getRelationFieldSettings = (
  flatFieldMetadata: FlatFieldMetadata,
): RelationFieldSettingsShape | null =>
  (flatFieldMetadata.universalSettings ??
    flatFieldMetadata.settings) as RelationFieldSettingsShape | null;

const isRecordOwnerJunctionField = (
  flatFieldMetadata: FlatFieldMetadata,
): boolean => {
  const relationSettings = getRelationFieldSettings(flatFieldMetadata);

  return (
    flatFieldMetadata.type === FieldMetadataType.RELATION &&
    flatFieldMetadata.relationTargetObjectMetadataUniversalIdentifier ===
      STANDARD_OBJECTS.recordOwner.universalIdentifier &&
    relationSettings?.relationType === RelationType.ONE_TO_MANY &&
    relationSettings.junctionTargetFieldUniversalIdentifier ===
      RECORD_OWNER_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER
  );
};

const isLegacyOwnerField = ({
  flatFieldMetadata,
  workspaceMemberObjectMetadataId,
}: {
  flatFieldMetadata: FlatFieldMetadata;
  workspaceMemberObjectMetadataId: string;
}): boolean => {
  const relationSettings = getRelationFieldSettings(flatFieldMetadata);

  return (
    flatFieldMetadata.type === FieldMetadataType.RELATION &&
    flatFieldMetadata.isActive &&
    !isRecordOwnerJunctionField(flatFieldMetadata) &&
    flatFieldMetadata.relationTargetObjectMetadataId ===
      workspaceMemberObjectMetadataId &&
    relationSettings?.relationType === RelationType.MANY_TO_ONE
  );
};

const quoteTable = (schemaName: string, tableName: string): string =>
  `${escapeIdentifier(schemaName)}.${escapeIdentifier(tableName)}`;

@RegisteredWorkspaceCommand('2.74.0', 1800000000002)
@Command({
  name: 'upgrade:2-74:replace-supporters-with-multi-owner-account-owner',
  description:
    'Replace the Supporter junction object with the multi-owner recordOwner junction object and convert legacy owner and supporter data',
})
export class ReplaceSupportersWithMultiOwnerAccountOwnerCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly applicationService: ApplicationService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly workspaceMigrationValidateBuildAndRunService: WorkspaceMigrationValidateBuildAndRunService,
    private readonly accessGroupSyncSchedulerService: AccessGroupSyncSchedulerService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
    options,
  }: RunOnWorkspaceArgs): Promise<void> {
    const isDryRun = options.dryRun ?? false;
    const schemaName = getWorkspaceSchemaName(workspaceId);
    const schemaIdentifier = escapeIdentifier(schemaName);
    const now = new Date().toISOString();

    const initialCache = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
        'recordOwnerFieldMaps',
      ],
    );
    const flatObjectMetadataMaps = initialCache.flatObjectMetadataMaps;
    const flatFieldMetadataMaps = initialCache.flatFieldMetadataMaps;
    const ownerFieldMetadataIdByObjectMetadataId =
      initialCache.recordOwnerFieldMaps.ownerFieldMetadataIdByObjectMetadataId;

    const objectMetadatas = Object.values(
      flatObjectMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const fieldMetadatas = Object.values(
      flatFieldMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);

    const fieldsByObjectMetadataId = new Map<string, FlatFieldMetadata[]>();
    for (const fieldMetadata of fieldMetadatas) {
      const objectFields =
        fieldsByObjectMetadataId.get(fieldMetadata.objectMetadataId) ?? [];
      objectFields.push(fieldMetadata);
      fieldsByObjectMetadataId.set(
        fieldMetadata.objectMetadataId,
        objectFields,
      );
    }

    const workspaceMemberObjectMetadata = objectMetadatas.find(
      (objectMetadata) =>
        objectMetadata.universalIdentifier ===
        STANDARD_OBJECTS.workspaceMember.universalIdentifier,
    );
    if (!isDefined(workspaceMemberObjectMetadata)) {
      throw new Error(
        `Workspace member object metadata not found for workspace ${workspaceId}`,
      );
    }

    const oldSupporterObjectMetadata = objectMetadatas.find(
      (objectMetadata) =>
        objectMetadata.universalIdentifier ===
          OLD_SUPPORTER_OBJECT_UNIVERSAL_IDENTIFIER ||
        (objectMetadata.nameSingular === 'supporter' &&
          objectMetadata.isSystem),
    );

    const businessObjects = objectMetadatas.filter((objectMetadata) =>
      isBusinessRecordObject({ flatObjectMetadata: objectMetadata }),
    );

    const standardBusinessObjectUniversalIdentifiers = new Set<string>(
      STANDARD_BUSINESS_OBJECTS.map(
        (standardObject) => standardObject.universalIdentifier,
      ),
    );

    const legacyOwnerFieldInfos: LegacyOwnerFieldInfo[] = [];

    for (const businessObject of businessObjects) {
      const objectFields =
        fieldsByObjectMetadataId.get(businessObject.id) ?? [];
      const isCustomObject = !standardBusinessObjectUniversalIdentifiers.has(
        businessObject.universalIdentifier,
      );
      const standardOwnerFieldName =
        OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR[
          businessObject.nameSingular
        ];
      const pointerFieldId =
        ownerFieldMetadataIdByObjectMetadataId[businessObject.id];
      const pointerField = objectFields.find(
        (fieldMetadata) => fieldMetadata.id === pointerFieldId,
      );

      const candidateFields: FlatFieldMetadata[] = [];
      if (isDefined(pointerField)) {
        candidateFields.push(pointerField);
      }
      if (isDefined(standardOwnerFieldName)) {
        const standardNameField = objectFields.find(
          (fieldMetadata) => fieldMetadata.name === standardOwnerFieldName,
        );
        if (
          isDefined(standardNameField) &&
          !candidateFields.some(
            (candidateField) => candidateField.id === standardNameField.id,
          )
        ) {
          candidateFields.push(standardNameField);
        }
      }
      if (isCustomObject) {
        const accountOwnerField = objectFields.find(
          (fieldMetadata) => fieldMetadata.name === 'accountOwner',
        );
        if (
          isDefined(accountOwnerField) &&
          !candidateFields.some(
            (candidateField) => candidateField.id === accountOwnerField.id,
          )
        ) {
          candidateFields.push(accountOwnerField);
        }
      }

      const legacyField = candidateFields.find(
        (candidateField) =>
          !isRecordOwnerJunctionField(candidateField) &&
          isLegacyOwnerField({
            flatFieldMetadata: candidateField,
            workspaceMemberObjectMetadataId: workspaceMemberObjectMetadata.id,
          }),
      );

      if (!isDefined(legacyField)) {
        continue;
      }

      const legacyName = this.computeLegacyFieldName({
        objectFields,
        fieldName: legacyField.name,
      });
      const legacyUniversalIdentifier = uuidv4();
      const tableName = computeObjectTargetTable(businessObject);

      legacyOwnerFieldInfos.push({
        fieldId: legacyField.id,
        objectMetadataId: businessObject.id,
        objectNameSingular: businessObject.nameSingular,
        objectUniversalIdentifier: businessObject.universalIdentifier,
        originalName: legacyField.name,
        originalUniversalIdentifier: legacyField.universalIdentifier,
        originalApplicationUniversalIdentifier:
          legacyField.applicationUniversalIdentifier,
        legacyName,
        legacyUniversalIdentifier,
        legacyJoinColumn: computeMorphOrRelationFieldJoinColumnName({
          name: legacyName,
        }),
        label: legacyField.label,
        description: legacyField.description,
        icon: legacyField.icon ?? 'IconUserCircle',
        isNullable: legacyField.isNullable ?? true,
        isUIEditable: legacyField.isUIEditable ?? true,
        isLabelSyncedWithName: legacyField.isLabelSyncedWithName ?? false,
        relationTargetFieldId: legacyField.relationTargetFieldMetadataId,
        tableName,
        isCustomObject,
        targetColumnName: computeMorphOrRelationFieldJoinColumnName({
          name: `target${capitalize(businessObject.nameSingular)}`,
        }),
      });
    }

    const fieldsToDeleteIds = new Set<string>();
    for (const legacyInfo of legacyOwnerFieldInfos) {
      fieldsToDeleteIds.add(legacyInfo.fieldId);
      if (isDefined(legacyInfo.relationTargetFieldId)) {
        fieldsToDeleteIds.add(legacyInfo.relationTargetFieldId);
      }
    }
    for (const fieldMetadata of fieldsByObjectMetadataId.get(
      workspaceMemberObjectMetadata.id,
    ) ?? []) {
      if (
        REMOVED_WORKSPACE_MEMBER_FIELD_NAMES.includes(fieldMetadata.name) ||
        (isDefined(oldSupporterObjectMetadata) &&
          fieldMetadata.relationTargetObjectMetadataId ===
            oldSupporterObjectMetadata.id)
      ) {
        fieldsToDeleteIds.add(fieldMetadata.id);
      }
    }

    const supportersFieldIdByObjectMetadataId = new Map<string, string[]>();
    if (isDefined(oldSupporterObjectMetadata)) {
      for (const fieldMetadata of fieldMetadatas) {
        if (
          fieldMetadata.objectMetadataId === oldSupporterObjectMetadata.id ||
          fieldMetadata.relationTargetObjectMetadataId !==
            oldSupporterObjectMetadata.id
        ) {
          continue;
        }
        fieldsToDeleteIds.add(fieldMetadata.id);
        const existingIds =
          supportersFieldIdByObjectMetadataId.get(
            fieldMetadata.objectMetadataId,
          ) ?? [];
        existingIds.push(fieldMetadata.id);
        supportersFieldIdByObjectMetadataId.set(
          fieldMetadata.objectMetadataId,
          existingIds,
        );
      }
    }

    const oldScalarOwnerFieldIdByNewOwnerFieldId = new Map<string, string>();

    const alreadyConvertedCount = businessObjects.filter((businessObject) => {
      const objectFields =
        fieldsByObjectMetadataId.get(businessObject.id) ?? [];
      return objectFields.some((fieldMetadata) =>
        isRecordOwnerJunctionField(fieldMetadata),
      );
    }).length;

    if (isDryRun) {
      this.logger.log(
        `[DRY RUN] Workspace ${workspaceId}: would convert ${legacyOwnerFieldInfos.length} legacy owner field(s), ${alreadyConvertedCount} business object(s) already have an owner field, ${fieldsToDeleteIds.size} legacy field(s) to remove, supporter object ${
          isDefined(oldSupporterObjectMetadata) ? 'present' : 'absent'
        }`,
      );

      return;
    }

    // Rename legacy fields and free their universal identifiers so the standard
    // replacement fields can keep the committed identifiers.
    for (const legacyInfo of legacyOwnerFieldInfos) {
      const schemaTable = quoteTable(schemaName, legacyInfo.tableName);
      const oldJoinColumn = computeMorphOrRelationFieldJoinColumnName({
        name: legacyInfo.originalName,
      });
      const columnRows: { columnName: string }[] = await this.dataSource.query(
        `SELECT column_name AS "columnName" FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name IN ($3, $4)`,
        [
          schemaName,
          legacyInfo.tableName,
          oldJoinColumn,
          legacyInfo.legacyJoinColumn,
        ],
      );
      const columnNames = new Set(
        columnRows.map(({ columnName }) => columnName),
      );

      if (
        columnNames.has(oldJoinColumn) &&
        !columnNames.has(legacyInfo.legacyJoinColumn)
      ) {
        await this.dataSource.query(
          `ALTER TABLE ${schemaTable} RENAME COLUMN ${escapeIdentifier(oldJoinColumn)} TO ${escapeIdentifier(legacyInfo.legacyJoinColumn)}`,
        );
      }

      await this.dataSource.query(
        `UPDATE core."fieldMetadata"
         SET name = $1, "universalIdentifier" = $2, "isLabelSyncedWithName" = false, "updatedAt" = now()
         WHERE id = $3 AND "workspaceId" = $4`,
        [
          legacyInfo.legacyName,
          legacyInfo.legacyUniversalIdentifier,
          legacyInfo.fieldId,
          workspaceId,
        ],
      );
    }

    if (legacyOwnerFieldInfos.length > 0) {
      await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
        'recordOwnerFieldMaps',
      ]);
    }

    const preCreationCache = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
        'flatIndexMaps',
        'recordOwnerFieldMaps',
      ],
    );

    const { twentyStandardFlatApplication } =
      await this.applicationService.findWorkspaceTwentyStandardAndCustomApplicationOrThrow(
        { workspaceId },
      );
    const standardAllFlatEntityMaps =
      computeTwentyStandardApplicationAllFlatEntityMaps({
        now,
        workspaceId,
        twentyStandardApplicationId: twentyStandardFlatApplication.id,
      }).allFlatEntityMaps;

    const standardRecordOwnerObjectMetadata =
      standardAllFlatEntityMaps.flatObjectMetadataMaps.byUniversalIdentifier[
        STANDARD_OBJECTS.recordOwner.universalIdentifier
      ];
    if (!isDefined(standardRecordOwnerObjectMetadata)) {
      throw new Error('Standard recordOwner object metadata not found');
    }

    const standardFieldUniversalIdentifiers = Array.from(
      new Set([
        WORKSPACE_MEMBER_OWNED_RECORDS_FIELD_UNIVERSAL_IDENTIFIER,
        ...Object.values(STANDARD_OBJECTS.recordOwner.fields).map(
          (field) => field.universalIdentifier,
        ),
        ...STANDARD_BUSINESS_OBJECTS.map(
          (standardObject) =>
            STANDARD_BUSINESS_OBJECT_OWNER_FIELD_UNIVERSAL_IDENTIFIERS[
              standardObject.universalIdentifier
            ],
        ).filter(isDefined),
      ]),
    );

    const standardObjectsToCreate =
      getStandardFlatEntitiesToCreateOrThrow<FlatObjectMetadata>({
        standardFlatEntityMaps:
          standardAllFlatEntityMaps.flatObjectMetadataMaps,
        existingFlatEntityMaps: preCreationCache.flatObjectMetadataMaps,
        universalIdentifiers: [
          STANDARD_OBJECTS.recordOwner.universalIdentifier,
        ],
      });
    const standardFieldsToCreate =
      getStandardFlatEntitiesToCreateOrThrow<FlatFieldMetadata>({
        standardFlatEntityMaps: standardAllFlatEntityMaps.flatFieldMetadataMaps,
        existingFlatEntityMaps: preCreationCache.flatFieldMetadataMaps,
        universalIdentifiers: standardFieldUniversalIdentifiers,
      });

    if (
      standardObjectsToCreate.length > 0 ||
      standardFieldsToCreate.length > 0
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
                flatEntityToCreate: standardObjectsToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
              fieldMetadata: {
                flatEntityToCreate: standardFieldsToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
            },
          },
        );

      if (standardMigrationResult.status === 'fail') {
        throw new Error(
          `Failed to create recordOwner standard metadata for workspace ${workspaceId}:\n${JSON.stringify(standardMigrationResult, null, 2)}`,
        );
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
    ]);

    const postStandardCache = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['flatObjectMetadataMaps', 'flatFieldMetadataMaps', 'flatIndexMaps'],
    );
    const postStandardObjectMetadatas = Object.values(
      postStandardCache.flatObjectMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const postStandardFieldMetadatas = Object.values(
      postStandardCache.flatFieldMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const postStandardFieldsByObjectId = new Map<string, FlatFieldMetadata[]>();
    for (const fieldMetadata of postStandardFieldMetadatas) {
      const objectFields =
        postStandardFieldsByObjectId.get(fieldMetadata.objectMetadataId) ?? [];
      objectFields.push(fieldMetadata);
      postStandardFieldsByObjectId.set(
        fieldMetadata.objectMetadataId,
        objectFields,
      );
    }
    const postStandardRecordOwnerObjectMetadata =
      postStandardObjectMetadatas.find(
        (objectMetadata) =>
          objectMetadata.universalIdentifier ===
          STANDARD_OBJECTS.recordOwner.universalIdentifier,
      );
    if (!isDefined(postStandardRecordOwnerObjectMetadata)) {
      throw new Error(
        `recordOwner object metadata missing after creation for workspace ${workspaceId}`,
      );
    }

    const recordOwnerFields =
      postStandardFieldsByObjectId.get(
        postStandardRecordOwnerObjectMetadata.id,
      ) ?? [];
    const recordOwnerWorkspaceMemberField = recordOwnerFields.find(
      (fieldMetadata) =>
        fieldMetadata.universalIdentifier ===
        RECORD_OWNER_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
    );
    if (!isDefined(recordOwnerWorkspaceMemberField)) {
      throw new Error(
        `recordOwner.workspaceMember field missing for workspace ${workspaceId}`,
      );
    }

    const customObjectCreationInfos: CustomObjectCreationInfo[] = [];
    const customFieldsByApplicationUniversalIdentifier = new Map<
      string,
      FlatFieldMetadata[]
    >();
    const customObjectsToProvision = postStandardObjectMetadatas.filter(
      (objectMetadata) =>
        isBusinessRecordObject({ flatObjectMetadata: objectMetadata }) &&
        !standardBusinessObjectUniversalIdentifiers.has(
          objectMetadata.universalIdentifier,
        ),
    );

    for (const customObject of customObjectsToProvision) {
      const objectFields =
        postStandardFieldsByObjectId.get(customObject.id) ?? [];
      if (
        objectFields.some((fieldMetadata) =>
          isRecordOwnerJunctionField(fieldMetadata),
        )
      ) {
        continue;
      }

      const legacyInfo = legacyOwnerFieldInfos.find(
        (info) => info.objectMetadataId === customObject.id,
      );
      const existingNames = new Set(
        objectFields
          .filter((fieldMetadata) => fieldMetadata.isActive)
          .map((fieldMetadata) => fieldMetadata.name),
      );
      let desiredFieldName = isDefined(legacyInfo)
        ? legacyInfo.originalName
        : 'accountOwner';
      if (!isDefined(legacyInfo) && existingNames.has(desiredFieldName)) {
        desiredFieldName = existingNames.has('recordOwners')
          ? 'accountOwners'
          : 'recordOwners';
      }

      const bundle = buildSystemRelationFlatFieldMetadatasForObject({
        sourceFlatObjectMetadata: customObject as unknown as Parameters<
          typeof buildSystemRelationFlatFieldMetadatasForObject
        >[0]['sourceFlatObjectMetadata'],
        standardTargetFlatObjectMetadataByNameSingular: {
          recordOwner: standardRecordOwnerObjectMetadata,
        },
        applicationUniversalIdentifier:
          customObject.applicationUniversalIdentifier,
      })[0];
      if (!isDefined(bundle)) {
        throw new Error(
          `Could not build recordOwner relation for object ${customObject.nameSingular}`,
        );
      }

      const reverseFlatFieldMetadata = {
        ...bundle.reverseFlatFieldMetadata,
      } as unknown as FlatFieldMetadata;
      let forwardFlatFieldMetadata = {
        ...bundle.forwardFlatFieldMetadata,
      } as unknown as FlatFieldMetadata;

      if (isDefined(legacyInfo)) {
        forwardFlatFieldMetadata = {
          ...forwardFlatFieldMetadata,
          universalIdentifier: legacyInfo.originalUniversalIdentifier,
          name: legacyInfo.originalName,
          label: legacyInfo.label,
          description: legacyInfo.description,
          icon: legacyInfo.icon,
          isNullable: legacyInfo.isNullable,
          isUIEditable: legacyInfo.isUIEditable,
          isLabelSyncedWithName: legacyInfo.isLabelSyncedWithName,
          applicationUniversalIdentifier:
            customObject.applicationUniversalIdentifier,
        };
        reverseFlatFieldMetadata.relationTargetFieldMetadataUniversalIdentifier =
          legacyInfo.originalUniversalIdentifier;
      } else if (desiredFieldName !== forwardFlatFieldMetadata.name) {
        forwardFlatFieldMetadata = {
          ...forwardFlatFieldMetadata,
          name: desiredFieldName,
          label: 'Account Owner',
          isLabelSyncedWithName: false,
        };
      }

      for (const customField of [
        forwardFlatFieldMetadata,
        reverseFlatFieldMetadata,
      ]) {
        const applicationFields =
          customFieldsByApplicationUniversalIdentifier.get(
            customField.applicationUniversalIdentifier,
          ) ?? [];
        applicationFields.push(customField);
        customFieldsByApplicationUniversalIdentifier.set(
          customField.applicationUniversalIdentifier,
          applicationFields,
        );
      }

      const reverseFieldName = reverseFlatFieldMetadata.name;
      customObjectCreationInfos.push({
        objectMetadataId: customObject.id,
        objectNameSingular: customObject.nameSingular,
        desiredFieldName,
        newFieldUniversalIdentifier:
          forwardFlatFieldMetadata.universalIdentifier,
        oldFieldId: legacyInfo?.fieldId ?? null,
        targetColumnName: computeMorphOrRelationFieldJoinColumnName({
          name: reverseFieldName,
        }),
      });

      if (isDefined(legacyInfo)) {
        legacyInfo.newFieldUniversalIdentifier =
          forwardFlatFieldMetadata.universalIdentifier;
        legacyInfo.targetColumnName = computeMorphOrRelationFieldJoinColumnName(
          {
            name: reverseFieldName,
          },
        );
      }
    }

    for (const [
      applicationUniversalIdentifier,
      customFieldsToCreate,
    ] of customFieldsByApplicationUniversalIdentifier) {
      const customMigrationResult =
        await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunLegacyWorkspaceMigration(
          {
            shouldDeferActions: false,
            isSystemBuild: true,
            applicationUniversalIdentifier,
            workspaceId,
            allFlatEntityOperationByMetadataName: {
              fieldMetadata: {
                flatEntityToCreate: customFieldsToCreate,
                flatEntityToDelete: [],
                flatEntityToUpdate: [],
              },
            },
          },
        );

      if (customMigrationResult.status === 'fail') {
        throw new Error(
          `Failed to create custom recordOwner fields for workspace ${workspaceId}:\n${JSON.stringify(customMigrationResult, null, 2)}`,
        );
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
      'recordOwnerFieldMaps',
    ]);

    const postCreationCache = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
        'flatIndexMaps',
        'recordOwnerFieldMaps',
      ],
    );
    const postCreationObjectMetadatas = Object.values(
      postCreationCache.flatObjectMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const postCreationFieldMetadatas = Object.values(
      postCreationCache.flatFieldMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const postCreationFieldsByUniversalIdentifier = new Map<
      string,
      FlatFieldMetadata
    >();
    const postCreationFieldsByObjectId = new Map<string, FlatFieldMetadata[]>();
    for (const fieldMetadata of postCreationFieldMetadatas) {
      postCreationFieldsByUniversalIdentifier.set(
        fieldMetadata.universalIdentifier,
        fieldMetadata,
      );
      const objectFields =
        postCreationFieldsByObjectId.get(fieldMetadata.objectMetadataId) ?? [];
      objectFields.push(fieldMetadata);
      postCreationFieldsByObjectId.set(
        fieldMetadata.objectMetadataId,
        objectFields,
      );
    }

    const freshRecordOwnerObjectMetadata = postCreationObjectMetadatas.find(
      (objectMetadata) =>
        objectMetadata.universalIdentifier ===
        STANDARD_OBJECTS.recordOwner.universalIdentifier,
    );
    if (!isDefined(freshRecordOwnerObjectMetadata)) {
      throw new Error(
        `recordOwner object metadata not found after creation for workspace ${workspaceId}`,
      );
    }
    const freshRecordOwnerFields =
      postCreationFieldsByObjectId.get(freshRecordOwnerObjectMetadata.id) ?? [];
    const freshRecordOwnerWorkspaceMemberField = freshRecordOwnerFields.find(
      (fieldMetadata) =>
        fieldMetadata.universalIdentifier ===
        RECORD_OWNER_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
    );
    if (!isDefined(freshRecordOwnerWorkspaceMemberField)) {
      throw new Error(
        `recordOwner.workspaceMember field missing after creation for workspace ${workspaceId}`,
      );
    }
    const workspaceMemberIdField = (
      postCreationFieldsByObjectId.get(workspaceMemberObjectMetadata.id) ?? []
    ).find((fieldMetadata) => fieldMetadata.name === 'id');
    if (!isDefined(workspaceMemberIdField)) {
      throw new Error(
        `workspaceMember.id field not found for workspace ${workspaceId}`,
      );
    }

    const newOwnerFieldIdByObjectMetadataId = new Map<string, string>();
    const newOwnerFieldIdByObjectNameSingular = new Map<string, string>();
    const targetColumnByObjectMetadataId = new Map<string, string>();

    for (const businessObject of businessObjects) {
      const standardFieldUniversalIdentifier =
        STANDARD_BUSINESS_OBJECT_OWNER_FIELD_UNIVERSAL_IDENTIFIERS[
          businessObject.universalIdentifier
        ];
      if (isDefined(standardFieldUniversalIdentifier)) {
        const ownerField = postCreationFieldsByUniversalIdentifier.get(
          standardFieldUniversalIdentifier,
        );
        if (isDefined(ownerField)) {
          newOwnerFieldIdByObjectMetadataId.set(
            businessObject.id,
            ownerField.id,
          );
          newOwnerFieldIdByObjectNameSingular.set(
            businessObject.nameSingular,
            ownerField.id,
          );
          const targetFieldUniversalIdentifier =
            getRecordOwnerTargetFieldUniversalIdentifier(
              businessObject.nameSingular as keyof typeof STANDARD_OBJECTS,
            );
          const targetField = postCreationFieldsByUniversalIdentifier.get(
            targetFieldUniversalIdentifier,
          );
          if (isDefined(targetField)) {
            targetColumnByObjectMetadataId.set(
              businessObject.id,
              computeMorphOrRelationFieldJoinColumnName({
                name: targetField.name,
              }),
            );
          }
        }
      }
    }

    for (const customCreationInfo of customObjectCreationInfos) {
      const ownerField = postCreationFieldsByUniversalIdentifier.get(
        customCreationInfo.newFieldUniversalIdentifier,
      );
      if (!isDefined(ownerField)) {
        throw new Error(
          `New owner field ${customCreationInfo.desiredFieldName} not found for custom object ${customCreationInfo.objectNameSingular}`,
        );
      }
      newOwnerFieldIdByObjectMetadataId.set(
        customCreationInfo.objectMetadataId,
        ownerField.id,
      );
      newOwnerFieldIdByObjectNameSingular.set(
        customCreationInfo.objectNameSingular,
        ownerField.id,
      );
      targetColumnByObjectMetadataId.set(
        customCreationInfo.objectMetadataId,
        customCreationInfo.targetColumnName,
      );
    }

    for (const legacyInfo of legacyOwnerFieldInfos) {
      const newOwnerFieldId = newOwnerFieldIdByObjectMetadataId.get(
        legacyInfo.objectMetadataId,
      );
      if (isDefined(newOwnerFieldId)) {
        oldScalarOwnerFieldIdByNewOwnerFieldId.set(
          legacyInfo.fieldId,
          newOwnerFieldId,
        );
      }
    }

    const newOwnerFieldIds = Array.from(
      new Set(newOwnerFieldIdByObjectMetadataId.values()),
    );
    const oldOwnerFieldIds = legacyOwnerFieldInfos.map(
      (legacyInfo) => legacyInfo.fieldId,
    );

    // Persist explicit pointers for custom objects, including name-collision cases.
    for (const customCreationInfo of customObjectCreationInfos) {
      const ownerFieldId = newOwnerFieldIdByObjectMetadataId.get(
        customCreationInfo.objectMetadataId,
      );
      if (!isDefined(ownerFieldId)) {
        continue;
      }
      await this.dataSource.query(
        `INSERT INTO core."recordOwnerField" ("id","workspaceId","objectMetadataId","fieldMetadataId","createdAt","updatedAt")
         VALUES (uuid_generate_v4(), $1, $2, $3, now(), now())
         ON CONFLICT ("workspaceId","objectMetadataId")
         DO UPDATE SET "fieldMetadataId" = EXCLUDED."fieldMetadataId", "updatedAt" = now()`,
        [workspaceId, customCreationInfo.objectMetadataId, ownerFieldId],
      );
    }

    let backfilledOwnerRows = 0;

    const schemaRecordOwnerTable = `${schemaIdentifier}.${escapeIdentifier('recordOwner')}`;
    const recordOwnerTableExists = await this.tableExists(
      schemaName,
      'recordOwner',
    );

    if (recordOwnerTableExists) {
      for (const legacyInfo of legacyOwnerFieldInfos) {
        const targetColumnName = targetColumnByObjectMetadataId.get(
          legacyInfo.objectMetadataId,
        );
        if (!isDefined(targetColumnName)) {
          continue;
        }
        const legacyColumnExists = await this.columnExists(
          schemaName,
          legacyInfo.tableName,
          legacyInfo.legacyJoinColumn,
        );
        if (!legacyColumnExists) {
          continue;
        }
        const sourceTable = quoteTable(schemaName, legacyInfo.tableName);
        const targetTable = quoteTable(schemaName, legacyInfo.tableName);
        const workspaceMemberTable = quoteTable(
          schemaName,
          computeObjectTargetTable(workspaceMemberObjectMetadata),
        );
        const result: { count: number }[] = await this.dataSource.query(
          `WITH inserted AS (
             INSERT INTO ${schemaRecordOwnerTable}
               ("id","workspaceMemberId",${escapeIdentifier(targetColumnName)},"position","createdAt","updatedAt")
             SELECT uuid_generate_v4(), src.${escapeIdentifier('memberId')}, src."id", 0, now(), now()
             FROM (
               SELECT "id", ${escapeIdentifier(legacyInfo.legacyJoinColumn)} AS ${escapeIdentifier('memberId')}
               FROM ${sourceTable}
               WHERE ${escapeIdentifier(legacyInfo.legacyJoinColumn)} IS NOT NULL
                 AND "deletedAt" IS NULL
             ) src
             JOIN ${workspaceMemberTable} wm ON wm."id" = src.${escapeIdentifier('memberId')}
             JOIN ${targetTable} target ON target."id" = src."id" AND target."deletedAt" IS NULL
             WHERE NOT EXISTS (
               SELECT 1 FROM ${schemaRecordOwnerTable} ro
               WHERE ro."workspaceMemberId" = src.${escapeIdentifier('memberId')}
                 AND ro.${escapeIdentifier(targetColumnName)} = src."id"
                 AND ro."deletedAt" IS NULL
             )
             RETURNING 1
           )
           SELECT count(*)::int AS "count" FROM inserted`,
        );
        backfilledOwnerRows += result[0]?.count ?? 0;
      }
    }

    let convertedSupporterRows = 0;
    const supporterTableExists = await this.tableExists(
      schemaName,
      'supporter',
    );
    if (
      recordOwnerTableExists &&
      supporterTableExists &&
      isDefined(oldSupporterObjectMetadata)
    ) {
      const supporterTable = quoteTable(schemaName, 'supporter');
      const supporterColumns: { columnName: string }[] =
        await this.dataSource.query(
          `SELECT column_name AS "columnName" FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'supporter' AND column_name LIKE 'target%Id'`,
          [schemaName],
        );
      const supporterColumnNames = new Set(
        supporterColumns.map(({ columnName }) => columnName),
      );
      const workspaceMemberTable = quoteTable(
        schemaName,
        computeObjectTargetTable(workspaceMemberObjectMetadata),
      );

      for (const businessObject of businessObjects) {
        const targetColumnName = targetColumnByObjectMetadataId.get(
          businessObject.id,
        );
        if (!isDefined(targetColumnName)) {
          continue;
        }
        const supporterTargetColumnName =
          computeMorphOrRelationFieldJoinColumnName({
            name: `target${capitalize(businessObject.nameSingular)}`,
          });
        if (!supporterColumnNames.has(supporterTargetColumnName)) {
          continue;
        }
        const targetTable = quoteTable(
          schemaName,
          computeObjectTargetTable(businessObject),
        );
        const result: { count: number }[] = await this.dataSource.query(
          `WITH inserted AS (
             INSERT INTO ${schemaRecordOwnerTable}
               ("id","workspaceMemberId",${escapeIdentifier(targetColumnName)},"position","createdAt","updatedAt")
             SELECT uuid_generate_v4(), s."workspaceMemberId", s.${escapeIdentifier(supporterTargetColumnName)}, 0, now(), now()
             FROM ${supporterTable} s
             JOIN ${workspaceMemberTable} wm ON wm."id" = s."workspaceMemberId"
             JOIN ${targetTable} target ON target."id" = s.${escapeIdentifier(supporterTargetColumnName)} AND target."deletedAt" IS NULL
             WHERE s.${escapeIdentifier(supporterTargetColumnName)} IS NOT NULL
               AND s."deletedAt" IS NULL
               AND NOT EXISTS (
                 SELECT 1 FROM ${schemaRecordOwnerTable} ro
                 WHERE ro."workspaceMemberId" = s."workspaceMemberId"
                   AND ro.${escapeIdentifier(targetColumnName)} = s.${escapeIdentifier(supporterTargetColumnName)}
                   AND ro."deletedAt" IS NULL
               )
             RETURNING 1
           )
           SELECT count(*)::int AS "count" FROM inserted`,
        );
        convertedSupporterRows += result[0]?.count ?? 0;
      }
    }

    // Convert core.recordSupporter rows written by the previous 2.74 workspace command.
    const legacyRecordSupporterTableExists =
      await this.coreTableExists('recordSupporter');
    if (recordOwnerTableExists && legacyRecordSupporterTableExists) {
      const legacySupporterRows: {
        objectMetadataId: string;
        recordId: string;
        workspaceMemberId: string;
      }[] = await this.dataSource.query(
        `SELECT "objectMetadataId", "recordId", "workspaceMemberId" FROM core."recordSupporter" WHERE "workspaceId" = $1`,
        [workspaceId],
      );
      for (const legacySupporterRow of legacySupporterRows) {
        const businessObject = businessObjects.find(
          (objectMetadata) =>
            objectMetadata.id === legacySupporterRow.objectMetadataId,
        );
        if (!isDefined(businessObject)) {
          continue;
        }
        const targetColumnName = targetColumnByObjectMetadataId.get(
          businessObject.id,
        );
        if (!isDefined(targetColumnName)) {
          continue;
        }
        const targetTable = quoteTable(
          schemaName,
          computeObjectTargetTable(businessObject),
        );
        const workspaceMemberTable = quoteTable(
          schemaName,
          computeObjectTargetTable(workspaceMemberObjectMetadata),
        );
        const result: { count: number }[] = await this.dataSource.query(
          `WITH inserted AS (
             INSERT INTO ${schemaRecordOwnerTable}
               ("id","workspaceMemberId",${escapeIdentifier(targetColumnName)},"position","createdAt","updatedAt")
             SELECT uuid_generate_v4(), $1, $2, 0, now(), now()
             WHERE EXISTS (SELECT 1 FROM ${workspaceMemberTable} wm WHERE wm."id" = $1)
               AND EXISTS (SELECT 1 FROM ${targetTable} target WHERE target."id" = $2 AND target."deletedAt" IS NULL)
               AND NOT EXISTS (
                 SELECT 1 FROM ${schemaRecordOwnerTable} ro
                 WHERE ro."workspaceMemberId" = $1
                   AND ro.${escapeIdentifier(targetColumnName)} = $2
                   AND ro."deletedAt" IS NULL
               )
             RETURNING 1
           )
           SELECT count(*)::int AS "count" FROM inserted`,
          [legacySupporterRow.workspaceMemberId, legacySupporterRow.recordId],
        );
        convertedSupporterRows += result[0]?.count ?? 0;
      }
      await this.dataSource.query(
        `DELETE FROM core."recordSupporter" WHERE "workspaceId" = $1`,
        [workspaceId],
      );
    }

    // RLS: supporter predicates become owner relation-hop predicates.
    for (const [
      businessObjectId,
      supporterFieldIds,
    ] of supportersFieldIdByObjectMetadataId) {
      const newOwnerFieldId =
        newOwnerFieldIdByObjectMetadataId.get(businessObjectId);
      if (!isDefined(newOwnerFieldId) || supporterFieldIds.length === 0) {
        continue;
      }
      await this.dataSource.query(
        `UPDATE core."rowLevelPermissionPredicate"
         SET "relationFieldMetadataId" = $1,
             "fieldMetadataId" = $2,
             "workspaceMemberFieldMetadataId" = $3,
             "operand" = 'IS',
             "value" = NULL,
             "subFieldName" = NULL,
             "updatedAt" = now()
         WHERE "workspaceId" = $4
           AND "relationFieldMetadataId" = ANY($5::uuid[])`,
        [
          newOwnerFieldId,
          freshRecordOwnerWorkspaceMemberField.id,
          workspaceMemberIdField.id,
          workspaceId,
          supporterFieldIds,
        ],
      );
    }

    // RLS: scalar owner predicates become owner relation-hop predicates.
    for (const [
      oldOwnerFieldId,
      newOwnerFieldId,
    ] of oldScalarOwnerFieldIdByNewOwnerFieldId) {
      await this.dataSource.query(
        `UPDATE core."rowLevelPermissionPredicate"
         SET "relationFieldMetadataId" = $1,
             "fieldMetadataId" = $2,
             "workspaceMemberFieldMetadataId" = $3,
             "operand" = 'IS',
             "value" = NULL
         WHERE "workspaceId" = $4
           AND "relationFieldMetadataId" IS NULL
           AND "fieldMetadataId" = $5`,
        [
          newOwnerFieldId,
          freshRecordOwnerWorkspaceMemberField.id,
          workspaceMemberIdField.id,
          workspaceId,
          oldOwnerFieldId,
        ],
      );
    }

    // Remove owner sorting/grouping/kanban aggregate references.
    if (oldOwnerFieldIds.length > 0) {
      await this.dataSource.query(
        `DELETE FROM core."viewGroup" vg
         USING core."view" v
         WHERE vg."viewId" = v."id"
           AND vg."workspaceId" = $1
           AND v."mainGroupByFieldMetadataId" = ANY($2::uuid[])`,
        [workspaceId, oldOwnerFieldIds],
      );
      await this.dataSource.query(
        `UPDATE core."view"
         SET "kanbanAggregateOperationFieldMetadataId" = NULL,
             "kanbanAggregateOperation" = NULL,
             "mainGroupByFieldMetadataId" = NULL
         WHERE "workspaceId" = $1
           AND ("kanbanAggregateOperationFieldMetadataId" = ANY($2::uuid[])
             OR "mainGroupByFieldMetadataId" = ANY($2::uuid[]))`,
        [workspaceId, oldOwnerFieldIds],
      );
      await this.dataSource.query(
        `DELETE FROM core."viewSort"
         WHERE "workspaceId" = $1 AND "fieldMetadataId" = ANY($2::uuid[])`,
        [workspaceId, oldOwnerFieldIds],
      );
    }

    // Move every persisted reference from the old legacy owner field ID to its replacement.
    const referenceColumns: [string, string][] = [
      ['fieldPermission', 'fieldMetadataId'],
      ['fieldPermission', 'sourceFieldMetadataId'],
      ['viewField', 'fieldMetadataId'],
      ['viewField', 'relationTargetFieldMetadataId'],
      ['viewFilter', 'fieldMetadataId'],
      ['viewFilter', 'relationTargetFieldMetadataId'],
      ['viewSort', 'fieldMetadataId'],
      ['viewSort', 'relationTargetFieldMetadataId'],
      ['view', 'kanbanAggregateOperationFieldMetadataId'],
      ['view', 'calendarFieldMetadataId'],
      ['view', 'calendarEndFieldMetadataId'],
      ['view', 'listPinnedFieldMetadataId'],
      ['view', 'mainGroupByFieldMetadataId'],
      ['rowLevelPermissionPredicate', 'fieldMetadataId'],
      ['rowLevelPermissionPredicate', 'relationFieldMetadataId'],
      ['rowLevelPermissionPredicate', 'workspaceMemberFieldMetadataId'],
      ['rowLevelPermissionPredicate', 'workspaceMemberRelationFieldMetadataId'],
      [
        'rowLevelPermissionPredicate',
        'workspaceMemberRelationFilterFieldMetadataId',
      ],
      ['relatedRecordPath', 'firstFieldMetadataId'],
      ['relatedRecordPath', 'secondFieldMetadataId'],
      ['relatedRecordPath', 'thirdFieldMetadataId'],
      ['pageLayoutFilterBinding', 'relationTargetFieldMetadataId'],
      ['validationRule', 'errorFieldMetadataId'],
      ['recordOwnerField', 'fieldMetadataId'],
      ['objectMetadata', 'labelIdentifierFieldMetadataId'],
      ['objectMetadata', 'imageIdentifierFieldMetadataId'],
    ];

    for (const [
      oldOwnerFieldId,
      newOwnerFieldId,
    ] of oldScalarOwnerFieldIdByNewOwnerFieldId) {
      for (const [tableName, columnName] of referenceColumns) {
        await this.dataSource.query(
          `UPDATE core.${escapeIdentifier(tableName)}
           SET ${escapeIdentifier(columnName)} = $1
           WHERE "workspaceId" = $2 AND ${escapeIdentifier(columnName)} = $3`,
          [newOwnerFieldId, workspaceId, oldOwnerFieldId],
        );
      }
      await this.dataSource.query(
        `UPDATE core."pageLayoutWidget"
         SET "configuration" = replace("configuration"::text, $1, $2)::jsonb,
             "updatedAt" = now()
         WHERE "workspaceId" = $3
           AND "configuration"::text LIKE '%' || $1 || '%'`,
        [oldOwnerFieldId, newOwnerFieldId, workspaceId],
      );
    }

    if (newOwnerFieldIds.length > 0) {
      await this.dataSource.query(
        `UPDATE core."viewFilter"
         SET "relationTargetFieldMetadataId" = $1
         WHERE "workspaceId" = $2
           AND "fieldMetadataId" = ANY($3::uuid[])
           AND "relationTargetFieldMetadataId" IS NULL`,
        [
          freshRecordOwnerWorkspaceMemberField.id,
          workspaceId,
          newOwnerFieldIds,
        ],
      );
    }

    // Recompute caches that raw SQL touched before validating metadata deletions.
    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
      'flatViewMaps',
      'flatViewFieldMaps',
      'flatViewFilterMaps',
      'flatViewSortMaps',
      'flatViewGroupMaps',
      'flatFieldPermissionMaps',
      'flatRowLevelPermissionPredicateMaps',
      'recordOwnerFieldMaps',
    ]);

    const preDeletionCache = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['flatObjectMetadataMaps', 'flatFieldMetadataMaps', 'flatIndexMaps'],
    );
    const preDeletionFieldMetadatas = Object.values(
      preDeletionCache.flatFieldMetadataMaps.byUniversalIdentifier,
    ).filter(isDefined);
    const fieldsToDelete = preDeletionFieldMetadatas.filter((fieldMetadata) =>
      fieldsToDeleteIds.has(fieldMetadata.id),
    );
    if (isDefined(oldSupporterObjectMetadata)) {
      fieldsToDelete.push(
        ...preDeletionFieldMetadatas.filter(
          (fieldMetadata) =>
            fieldMetadata.objectMetadataId === oldSupporterObjectMetadata.id &&
            !fieldsToDelete.some(
              (fieldToDelete) => fieldToDelete.id === fieldMetadata.id,
            ),
        ),
      );
    }
    const objectMetadatasToDelete = isDefined(oldSupporterObjectMetadata)
      ? [
          preDeletionCache.flatObjectMetadataMaps.byUniversalIdentifier[
            oldSupporterObjectMetadata.universalIdentifier
          ],
        ].filter(isDefined)
      : [];
    const indexesToDelete = OLD_STANDARD_INDEX_UNIVERSAL_IDENTIFIERS.map(
      (universalIdentifier) =>
        preDeletionCache.flatIndexMaps.byUniversalIdentifier[
          universalIdentifier
        ],
    ).filter(isDefined);

    const deletionsByApplicationUniversalIdentifier = new Map<
      string,
      {
        fieldMetadatas: FlatFieldMetadata[];
        objectMetadatas: FlatObjectMetadata[];
        indexes: FlatIndexMetadata[];
      }
    >();
    const getDeletionGroup = (applicationUniversalIdentifier: string) => {
      const existing = deletionsByApplicationUniversalIdentifier.get(
        applicationUniversalIdentifier,
      ) ?? {
        fieldMetadatas: [],
        objectMetadatas: [],
        indexes: [],
      };
      deletionsByApplicationUniversalIdentifier.set(
        applicationUniversalIdentifier,
        existing,
      );
      return existing;
    };
    for (const fieldMetadata of fieldsToDelete) {
      getDeletionGroup(
        fieldMetadata.applicationUniversalIdentifier,
      ).fieldMetadatas.push(fieldMetadata);
    }
    for (const objectMetadata of objectMetadatasToDelete) {
      getDeletionGroup(
        objectMetadata.applicationUniversalIdentifier,
      ).objectMetadatas.push(objectMetadata);
    }
    for (const indexMetadata of indexesToDelete) {
      getDeletionGroup(
        indexMetadata.applicationUniversalIdentifier,
      ).indexes.push(indexMetadata);
    }

    const orderedDeletionGroups = Array.from(
      deletionsByApplicationUniversalIdentifier.entries(),
    ).sort(
      ([, leftGroup], [, rightGroup]) =>
        Number(leftGroup.objectMetadatas.length > 0) -
        Number(rightGroup.objectMetadatas.length > 0),
    );

    for (const [
      applicationUniversalIdentifier,
      deletionGroup,
    ] of orderedDeletionGroups) {
      const deletionMigrationResult =
        await this.workspaceMigrationValidateBuildAndRunService.validateBuildAndRunLegacyWorkspaceMigration(
          {
            shouldDeferActions: false,
            isSystemBuild: true,
            applicationUniversalIdentifier,
            workspaceId,
            allFlatEntityOperationByMetadataName: {
              fieldMetadata: {
                flatEntityToCreate: [],
                flatEntityToDelete: deletionGroup.fieldMetadatas,
                flatEntityToUpdate: [],
              },
              objectMetadata: {
                flatEntityToCreate: [],
                flatEntityToDelete: deletionGroup.objectMetadatas,
                flatEntityToUpdate: [],
              },
              index: {
                flatEntityToCreate: [],
                flatEntityToDelete: deletionGroup.indexes,
                flatEntityToUpdate: [],
              },
            },
          },
        );

      if (deletionMigrationResult.status === 'fail') {
        throw new Error(
          `Failed to delete legacy supporter metadata for workspace ${workspaceId}:\n${JSON.stringify(deletionMigrationResult, null, 2)}`,
        );
      }
    }

    // Drop legacy scalar join columns and supporter table remnants.
    for (const legacyInfo of legacyOwnerFieldInfos) {
      const schemaTable = quoteTable(schemaName, legacyInfo.tableName);
      const originalJoinColumn = computeMorphOrRelationFieldJoinColumnName({
        name: legacyInfo.originalName,
      });
      await this.dataSource.query(
        `ALTER TABLE ${schemaTable} DROP COLUMN IF EXISTS ${escapeIdentifier(originalJoinColumn)}`,
      );
      await this.dataSource.query(
        `ALTER TABLE ${schemaTable} DROP COLUMN IF EXISTS ${escapeIdentifier(legacyInfo.legacyJoinColumn)}`,
      );
    }
    if (supporterTableExists) {
      await this.dataSource.query(
        `DROP TABLE IF EXISTS ${quoteTable(schemaName, 'supporter')}`,
      );
    }

    const legacyRecordSupporterStillExists =
      await this.coreTableExists('recordSupporter');
    if (legacyRecordSupporterStillExists) {
      const remaining: { count: number }[] = await this.dataSource.query(
        'SELECT count(*)::int AS "count" FROM core."recordSupporter"',
      );
      if ((remaining[0]?.count ?? 0) === 0) {
        await this.dataSource.query(
          'DROP TABLE IF EXISTS core."recordSupporter"',
        );
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatIndexMaps',
      'flatViewMaps',
      'flatViewFieldMaps',
      'flatViewFilterMaps',
      'flatViewSortMaps',
      'flatViewGroupMaps',
      'flatFieldPermissionMaps',
      'flatRowLevelPermissionPredicateMaps',
      'recordOwnerFieldMaps',
    ]);

    await this.accessGroupSyncSchedulerService.scheduleSync({ workspaceId });

    this.logger.log(
      `Workspace ${workspaceId}: converted ${legacyOwnerFieldInfos.length} legacy owner field(s) (${alreadyConvertedCount} already converted), backfilled ${backfilledOwnerRows} scalar owner row(s), converted ${convertedSupporterRows} supporter row(s), removed ${fieldsToDelete.length} legacy field(s), migrated supporter predicates and dropped ${oldOwnerFieldIds.length > 0 ? 'old owner sorting/grouping' : '0 owner sorting/grouping references'}`,
    );
  }

  private computeLegacyFieldName({
    objectFields,
    fieldName,
  }: {
    objectFields: FlatFieldMetadata[];
    fieldName: string;
  }): string {
    const existingNames = new Set(
      objectFields.map((fieldMetadata) => fieldMetadata.name),
    );
    const baseName = `legacy${capitalize(fieldName)}`;
    let legacyName = baseName;
    let suffix = 1;
    while (existingNames.has(legacyName)) {
      legacyName = `${baseName}${suffix}`;
      suffix += 1;
    }
    return legacyName;
  }

  private async tableExists(
    schemaName: string,
    tableName: string,
  ): Promise<boolean> {
    const rows: { exists: boolean }[] = await this.dataSource.query(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = $1 AND table_name = $2
       ) AS "exists"`,
      [schemaName, tableName],
    );
    return rows[0]?.exists ?? false;
  }

  private async columnExists(
    schemaName: string,
    tableName: string,
    columnName: string,
  ): Promise<boolean> {
    const rows: { exists: boolean }[] = await this.dataSource.query(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = $2 AND column_name = $3
       ) AS "exists"`,
      [schemaName, tableName, columnName],
    );
    return rows[0]?.exists ?? false;
  }

  private async coreTableExists(tableName: string): Promise<boolean> {
    const rows: { exists: boolean }[] = await this.dataSource.query(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'core' AND table_name = $1
       ) AS "exists"`,
      [tableName],
    );
    return rows[0]?.exists ?? false;
  }
}
