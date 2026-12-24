import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { isNonEmptyString, isNull } from '@sniptt/guards';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import {
  computeSupportedRecordKey,
  isDefined,
  isNonEmptyArray,
} from 'twenty-shared/utils';
import { type DataSource } from 'typeorm';

import {
  type RecordOwnerFieldDTO,
  type RecordSupporterInheritancePathDTO,
  type SupportedRecordsDTO,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordSupporterInheritanceEntity } from 'src/engine/core-modules/record-ownership/record-supporter-inheritance.entity';
import {
  RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import {
  findInheritedSupportedRecordIds,
  getRelationJoinColumnName,
  isUsableSupporterInheritanceRelationField,
  type SupporterInheritanceTargetRow,
} from 'src/engine/core-modules/record-ownership/utils/supporter-inheritance.util';
import { type RecordSupporterInheritanceMaps } from 'src/engine/core-modules/record-ownership/types/record-supporter-inheritance-maps.type';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import { isBusinessRecordObject } from 'src/engine/metadata-modules/flat-object-metadata/utils/is-business-record-object.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { computeObjectTargetTable } from 'src/engine/utils/compute-object-target-table.util';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { computeTableName } from 'src/engine/utils/compute-table-name.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export type OwnerFieldResolutionContext = {
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
};

type SupporterStorageContext = {
  qualifiedTableName: string;
  workspaceMemberColumnName: string;
  targetFields: {
    objectMetadataId: string;
    columnName: string;
  }[];
  targetFieldByObjectMetadataId: Map<
    string,
    { objectMetadataId: string; columnName: string }
  >;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
  inheritanceMaps: RecordSupporterInheritanceMaps;
};

const quoteIdentifier = (identifier: string): string =>
  `"${identifier.replace(/"/g, '""')}"`;

// Supporter storage reads the standard supporter object table directly, so permission checks never recurse into the workspace ORM
@Injectable()
export class RecordOwnershipService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectWorkspaceScopedRepository(RecordOwnerFieldEntity)
    private readonly recordOwnerFieldRepository: WorkspaceScopedRepository<RecordOwnerFieldEntity>,
    @InjectWorkspaceScopedRepository(RecordSupporterInheritanceEntity)
    private readonly recordSupporterInheritanceRepository: WorkspaceScopedRepository<RecordSupporterInheritanceEntity>,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async findOwnerFieldMetadataIdByObjectMetadataId({
    workspaceId,
  }: {
    workspaceId: string;
  }): Promise<Record<string, string>> {
    const { recordOwnerFieldMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'recordOwnerFieldMaps',
      ]);

    return recordOwnerFieldMaps.ownerFieldMetadataIdByObjectMetadataId;
  }

  async findSupportedRecords({
    workspaceId,
    workspaceMemberId,
  }: {
    workspaceId: string;
    workspaceMemberId: string;
  }): Promise<SupportedRecordsDTO[]> {
    const storage = await this.getSupporterStorageContext(workspaceId);

    if (!isDefined(storage) || storage.targetFields.length === 0) {
      return [];
    }

    const selectColumns = storage.targetFields.map(
      ({ columnName }, index) =>
        `${quoteIdentifier(columnName)} AS "t${index}"`,
    );
    const rows: Record<string, string | null>[] = await this.dataSource.query(
      `SELECT ${selectColumns.join(', ')} FROM ${storage.qualifiedTableName} WHERE ${quoteIdentifier(storage.workspaceMemberColumnName)} = $1 AND "deletedAt" IS NULL`,
      [workspaceMemberId],
    );
    const recordIdsByObjectMetadataId = new Map<string, Set<string>>();

    for (const row of rows) {
      storage.targetFields.forEach(({ objectMetadataId }, index) => {
        const recordId = row[`t${index}`];

        if (isNonEmptyString(recordId)) {
          const recordIds =
            recordIdsByObjectMetadataId.get(objectMetadataId) ?? new Set();

          recordIds.add(recordId);
          recordIdsByObjectMetadataId.set(objectMetadataId, recordIds);
        }
      });
    }

    const directlySupportedRecordIdsByObjectMetadataId = new Map(
      [...recordIdsByObjectMetadataId.entries()].map(
        ([objectMetadataId, recordIds]) => [
          objectMetadataId,
          new Set(recordIds),
        ],
      ),
    );
    const inheritedRecordIdsByObjectMetadataId =
      await this.findAllInheritedSupportedRecordIdsByTargetObject({
        workspaceId,
        context: storage,
        directlySupportedRecordIdsByObjectMetadataId,
      });

    for (const [
      objectMetadataId,
      inheritedRecordIds,
    ] of inheritedRecordIdsByObjectMetadataId) {
      const recordIds = recordIdsByObjectMetadataId.get(objectMetadataId);

      if (isDefined(recordIds)) {
        for (const recordId of inheritedRecordIds) {
          recordIds.add(recordId);
        }
      } else {
        recordIdsByObjectMetadataId.set(
          objectMetadataId,
          new Set(inheritedRecordIds),
        );
      }
    }

    return [...recordIdsByObjectMetadataId.entries()].map(
      ([objectMetadataId, recordIds]) => ({
        objectMetadataId,
        recordIds: [...recordIds],
      }),
    );
  }

  // Only the records that are asked about are read, so a member supporting many records costs nothing extra
  async findSupportedRecordKeys({
    workspaceId,
    workspaceMemberId,
    recordReferences,
  }: {
    workspaceId: string;
    workspaceMemberId: string | undefined;
    recordReferences: {
      objectMetadataId: string;
      recordIds: string[];
    }[];
  }): Promise<Set<string>> {
    if (!isNonEmptyString(workspaceMemberId)) {
      return new Set();
    }

    const storage = await this.getSupporterStorageContext(workspaceId);

    if (!isDefined(storage)) {
      return new Set();
    }

    const supportedRecordKeys = new Set<string>();

    for (const { objectMetadataId, recordIds } of recordReferences) {
      if (recordIds.length === 0) {
        continue;
      }

      const directlySupportedRecordIds =
        await this.findDirectSupportedRecordIds({
          context: storage,
          objectMetadataId,
          recordIds,
          workspaceMemberId,
        });

      for (const recordId of directlySupportedRecordIds) {
        supportedRecordKeys.add(
          computeSupportedRecordKey({ objectMetadataId, recordId }),
        );
      }
    }

    const inheritedSupportedRecordKeys =
      await this.findInheritedSupportedRecordKeysForReferences({
        workspaceId,
        workspaceMemberId,
        recordReferences,
        context: storage,
      });

    for (const supportedRecordKey of inheritedSupportedRecordKeys) {
      supportedRecordKeys.add(supportedRecordKey);
    }

    return supportedRecordKeys;
  }

  async findRecordSupporterWorkspaceMemberIds({
    workspaceId,
    objectMetadataId,
    recordId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    recordId: string;
  }): Promise<string[]> {
    const storage = await this.getSupporterStorageContext(workspaceId);
    const targetField =
      storage?.targetFieldByObjectMetadataId.get(objectMetadataId);

    if (!isDefined(storage) || !isDefined(targetField)) {
      return [];
    }

    const rows: { workspaceMemberId: string }[] = await this.dataSource.query(
      `SELECT ${quoteIdentifier(storage.workspaceMemberColumnName)} AS "workspaceMemberId" FROM ${storage.qualifiedTableName} WHERE ${quoteIdentifier(targetField.columnName)} = $1 AND "deletedAt" IS NULL`,
      [recordId],
    );

    return rows.map(({ workspaceMemberId }) => workspaceMemberId);
  }

  async replaceRecordSupporters({
    workspaceId,
    objectMetadataId,
    recordId,
    workspaceMemberIds,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    recordId: string;
    workspaceMemberIds: string[];
  }): Promise<string[]> {
    const storage = await this.getSupporterStorageContext(workspaceId);
    const targetField =
      storage?.targetFieldByObjectMetadataId.get(objectMetadataId);

    if (!isDefined(storage) || !isDefined(targetField)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    const nextWorkspaceMemberIds = [...new Set(workspaceMemberIds)];
    const currentWorkspaceMemberIds =
      await this.findRecordSupporterWorkspaceMemberIds({
        workspaceId,
        objectMetadataId,
        recordId,
      });
    const currentWorkspaceMemberIdSet = new Set(currentWorkspaceMemberIds);
    const nextWorkspaceMemberIdSet = new Set(nextWorkspaceMemberIds);
    const removedWorkspaceMemberIds = currentWorkspaceMemberIds.filter(
      (workspaceMemberId) => !nextWorkspaceMemberIdSet.has(workspaceMemberId),
    );

    if (isNonEmptyArray(removedWorkspaceMemberIds)) {
      await this.dataSource.query(
        `DELETE FROM ${storage.qualifiedTableName} WHERE ${quoteIdentifier(targetField.columnName)} = $1 AND ${quoteIdentifier(storage.workspaceMemberColumnName)} = ANY($2::uuid[])`,
        [recordId, removedWorkspaceMemberIds],
      );
    }

    const addedWorkspaceMemberIds = nextWorkspaceMemberIds.filter(
      (workspaceMemberId) =>
        !currentWorkspaceMemberIdSet.has(workspaceMemberId),
    );

    if (isNonEmptyArray(addedWorkspaceMemberIds)) {
      await this.dataSource.query(
        `INSERT INTO ${storage.qualifiedTableName} (${quoteIdentifier(storage.workspaceMemberColumnName)}, ${quoteIdentifier(targetField.columnName)}) SELECT unnest($1::uuid[]), $2`,
        [addedWorkspaceMemberIds, recordId],
      );
    }

    return this.findRecordSupporterWorkspaceMemberIds({
      workspaceId,
      objectMetadataId,
      recordId,
    });
  }

  async findSupporterInheritancePaths({
    workspaceId,
    objectMetadataId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
  }): Promise<RecordSupporterInheritancePathDTO[]> {
    const resolutionContext =
      await this.findOwnerFieldResolutionContext(workspaceId);
    const targetObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectMetadataId,
      flatEntityMaps: resolutionContext.flatObjectMetadataMaps,
    });

    if (!isDefined(targetObjectMetadata)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    const paths = await this.recordSupporterInheritanceRepository.find(
      workspaceId,
      {
        where: { targetObjectMetadataId: objectMetadataId },
        order: { createdAt: 'ASC' },
      },
    );

    return paths.map(
      ({ id, targetObjectMetadataId, relationFieldMetadataId }) => ({
        id,
        targetObjectMetadataId,
        relationFieldMetadataId,
      }),
    );
  }

  async setSupporterInheritancePaths({
    workspaceId,
    targetObjectMetadataId,
    relationFieldMetadataIds,
  }: {
    workspaceId: string;
    targetObjectMetadataId: string;
    relationFieldMetadataIds: string[];
  }): Promise<RecordSupporterInheritancePathDTO[]> {
    const resolutionContext =
      await this.findOwnerFieldResolutionContext(workspaceId);
    const targetObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: targetObjectMetadataId,
      flatEntityMaps: resolutionContext.flatObjectMetadataMaps,
    });

    if (!isDefined(targetObjectMetadata)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    if (!isBusinessRecordObject({ flatObjectMetadata: targetObjectMetadata })) {
      throw new RecordOwnershipException(
        'Supporter inheritance is only available for business objects',
        RecordOwnershipExceptionCode.SUPPORTER_INHERITANCE_FIELD_NOT_USABLE,
      );
    }

    const supporterStorage = await this.getSupporterStorageContext(workspaceId);

    if (
      !isDefined(supporterStorage) ||
      !supporterStorage.targetFieldByObjectMetadataId.has(
        targetObjectMetadata.id,
      )
    ) {
      throw new RecordOwnershipException(
        'Supporter storage is not available for this object',
        RecordOwnershipExceptionCode.SUPPORTER_INHERITANCE_FIELD_NOT_USABLE,
      );
    }

    const uniqueRelationFieldMetadataIds = [
      ...new Set(relationFieldMetadataIds),
    ];
    const targetFields = getFlatFieldsFromFlatObjectMetadata(
      targetObjectMetadata,
      resolutionContext.flatFieldMetadataMaps,
    );

    for (const relationFieldMetadataId of uniqueRelationFieldMetadataIds) {
      const relationFieldMetadata = targetFields.find(
        ({ id }) => id === relationFieldMetadataId,
      );
      if (
        !isDefined(relationFieldMetadata) ||
        !isUsableSupporterInheritanceRelationField({
          fieldMetadata: relationFieldMetadata,
          targetObjectMetadataId: targetObjectMetadata.id,
        }) ||
        !isNonEmptyString(relationFieldMetadata.relationTargetObjectMetadataId)
      ) {
        throw new RecordOwnershipException(
          'Supporter inheritance must use a relation to a single other business object',
          RecordOwnershipExceptionCode.SUPPORTER_INHERITANCE_FIELD_NOT_USABLE,
        );
      }

      const sourceObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
        flatEntityId: relationFieldMetadata.relationTargetObjectMetadataId,
        flatEntityMaps: resolutionContext.flatObjectMetadataMaps,
      });

      if (
        !isDefined(sourceObjectMetadata) ||
        sourceObjectMetadata.id === targetObjectMetadata.id ||
        !isBusinessRecordObject({ flatObjectMetadata: sourceObjectMetadata }) ||
        !supporterStorage.targetFieldByObjectMetadataId.has(
          sourceObjectMetadata.id,
        )
      ) {
        throw new RecordOwnershipException(
          'Supporter inheritance must use a relation to a single other business object',
          RecordOwnershipExceptionCode.SUPPORTER_INHERITANCE_FIELD_NOT_USABLE,
        );
      }
    }

    await this.recordSupporterInheritanceRepository.delete(workspaceId, {
      targetObjectMetadataId: targetObjectMetadata.id,
    });

    if (uniqueRelationFieldMetadataIds.length > 0) {
      await this.recordSupporterInheritanceRepository.insert(
        workspaceId,
        uniqueRelationFieldMetadataIds.map((relationFieldMetadataId) => ({
          targetObjectMetadataId: targetObjectMetadata.id,
          relationFieldMetadataId,
        })),
      );
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'recordSupporterInheritanceMaps',
    ]);

    return this.findSupporterInheritancePaths({
      workspaceId,
      objectMetadataId: targetObjectMetadata.id,
    });
  }

  async findOwnerField({
    workspaceId,
    objectMetadataId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
  }): Promise<RecordOwnerFieldDTO> {
    const resolutionContext =
      await this.findOwnerFieldResolutionContext(workspaceId);
    const flatObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectMetadataId,
      flatEntityMaps: resolutionContext.flatObjectMetadataMaps,
    });

    if (!isDefined(flatObjectMetadata)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    const ownerFieldMetadata = resolveRecordOwnerFieldMetadata({
      ...resolutionContext,
      flatObjectMetadata,
    });

    return {
      objectMetadataId,
      ownerFieldMetadataId: ownerFieldMetadata?.id ?? null,
      isCustomized:
        isDefined(ownerFieldMetadata) &&
        resolutionContext.ownerFieldMetadataIdByObjectMetadataId[
          objectMetadataId
        ] === ownerFieldMetadata.id,
      candidateFieldMetadataIds: findRecordOwnerCandidateFieldMetadatas({
        ...resolutionContext,
        flatObjectMetadata,
      }).map(({ id }) => id),
    };
  }

  async setOwnerField({
    workspaceId,
    objectMetadataId,
    ownerFieldMetadataId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    ownerFieldMetadataId: string | null;
  }): Promise<RecordOwnerFieldDTO> {
    if (isNull(ownerFieldMetadataId)) {
      await this.recordOwnerFieldRepository.delete(workspaceId, {
        objectMetadataId,
      });
    } else {
      const ownerField = await this.findOwnerField({
        workspaceId,
        objectMetadataId,
      });

      if (
        !ownerField.candidateFieldMetadataIds.includes(ownerFieldMetadataId)
      ) {
        throw new RecordOwnershipException(
          'Owner field must be a relation to a single workspace member',
          RecordOwnershipExceptionCode.OWNER_FIELD_NOT_USABLE,
        );
      }

      const existingOwnerField = await this.recordOwnerFieldRepository.findOne(
        workspaceId,
        {
          where: { objectMetadataId },
        },
      );

      if (isDefined(existingOwnerField)) {
        await this.recordOwnerFieldRepository.update(
          workspaceId,
          { id: existingOwnerField.id },
          { fieldMetadataId: ownerFieldMetadataId },
        );
      } else {
        await this.recordOwnerFieldRepository.insert(workspaceId, {
          objectMetadataId,
          fieldMetadataId: ownerFieldMetadataId,
        });
      }
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'recordOwnerFieldMaps',
    ]);

    return this.findOwnerField({ workspaceId, objectMetadataId });
  }

  async findOwnerFieldResolutionContext(
    workspaceId: string,
  ): Promise<OwnerFieldResolutionContext> {
    const {
      flatObjectMetadataMaps,
      flatFieldMetadataMapsOrm,
      recordOwnerFieldMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMapsOrm',
      'recordOwnerFieldMaps',
    ]);

    return {
      flatObjectMetadataMaps,
      flatFieldMetadataMaps: flatFieldMetadataMapsOrm,
      ownerFieldMetadataIdByObjectMetadataId:
        recordOwnerFieldMaps.ownerFieldMetadataIdByObjectMetadataId,
    };
  }

  private async getSupporterStorageContext(
    workspaceId: string,
  ): Promise<SupporterStorageContext | null> {
    const {
      flatObjectMetadataMaps,
      flatFieldMetadataMapsOrm,
      recordOwnerFieldMaps,
      recordSupporterInheritanceMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMapsOrm',
      'recordOwnerFieldMaps',
      'recordSupporterInheritanceMaps',
    ]);
    const supporterObjectMetadata =
      flatObjectMetadataMaps.byUniversalIdentifier[
        STANDARD_OBJECTS.supporter.universalIdentifier
      ];

    if (!isDefined(supporterObjectMetadata)) {
      return null;
    }

    const supporterMorphId =
      STANDARD_OBJECTS.supporter.morphIds.targetMorphId.morphId;
    const targetFields = Object.values(
      flatFieldMetadataMapsOrm.byUniversalIdentifier,
    ).flatMap((fieldMetadata) => {
      if (
        !isDefined(fieldMetadata) ||
        fieldMetadata.objectMetadataId !== supporterObjectMetadata.id ||
        fieldMetadata.morphId !== supporterMorphId ||
        !isNonEmptyString(fieldMetadata.relationTargetObjectMetadataId)
      ) {
        return [];
      }

      return [
        {
          objectMetadataId: fieldMetadata.relationTargetObjectMetadataId,
          columnName: computeMorphOrRelationFieldJoinColumnName({
            name: fieldMetadata.name,
          }),
        },
      ];
    });
    const tableName = computeTableName(
      supporterObjectMetadata.nameSingular,
      false,
    );

    return {
      qualifiedTableName: `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(tableName)}`,
      workspaceMemberColumnName: computeMorphOrRelationFieldJoinColumnName({
        name: 'workspaceMember',
      }),
      targetFields,
      targetFieldByObjectMetadataId: new Map(
        targetFields.map((targetField) => [
          targetField.objectMetadataId,
          targetField,
        ]),
      ),
      flatObjectMetadataMaps,
      flatFieldMetadataMaps: flatFieldMetadataMapsOrm,
      ownerFieldMetadataIdByObjectMetadataId:
        recordOwnerFieldMaps.ownerFieldMetadataIdByObjectMetadataId,
      inheritanceMaps: recordSupporterInheritanceMaps,
    };
  }

  private findFlatObjectMetadataById({
    context,
    objectMetadataId,
  }: {
    context: SupporterStorageContext;
    objectMetadataId: string;
  }): FlatObjectMetadata | undefined {
    return findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectMetadataId,
      flatEntityMaps: context.flatObjectMetadataMaps,
    });
  }

  private getQualifiedObjectTableName({
    workspaceId,
    flatObjectMetadata,
  }: {
    workspaceId: string;
    flatObjectMetadata: FlatObjectMetadata;
  }): string {
    return `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(computeObjectTargetTable(flatObjectMetadata))}`;
  }

  private findSupporterInheritanceRelation({
    context,
    targetObjectMetadata,
    relationFieldMetadataId,
  }: {
    context: SupporterStorageContext;
    targetObjectMetadata: FlatObjectMetadata;
    relationFieldMetadataId: string;
  }): {
    sourceObjectMetadata: FlatObjectMetadata;
    relationFieldMetadata: OrmFlatFieldMetadata;
  } | null {
    const relationFieldMetadata = getFlatFieldsFromFlatObjectMetadata(
      targetObjectMetadata,
      context.flatFieldMetadataMaps,
    ).find(({ id }) => id === relationFieldMetadataId);

    if (
      !isDefined(relationFieldMetadata) ||
      !isUsableSupporterInheritanceRelationField({
        fieldMetadata: relationFieldMetadata,
        targetObjectMetadataId: targetObjectMetadata.id,
      }) ||
      !isNonEmptyString(relationFieldMetadata.relationTargetObjectMetadataId)
    ) {
      return null;
    }

    const sourceObjectMetadata = this.findFlatObjectMetadataById({
      context,
      objectMetadataId: relationFieldMetadata.relationTargetObjectMetadataId,
    });

    if (
      !isDefined(sourceObjectMetadata) ||
      sourceObjectMetadata.id === targetObjectMetadata.id ||
      !isBusinessRecordObject({ flatObjectMetadata: sourceObjectMetadata })
    ) {
      return null;
    }

    return { sourceObjectMetadata, relationFieldMetadata };
  }

  private buildOwnerMemberIdExpression({
    flatObjectMetadata,
    context,
  }: {
    flatObjectMetadata: FlatObjectMetadata;
    context: SupporterStorageContext;
  }): string {
    const ownerFieldMetadata = resolveRecordOwnerFieldMetadata({
      flatObjectMetadata,
      flatObjectMetadataMaps: context.flatObjectMetadataMaps,
      flatFieldMetadataMaps: context.flatFieldMetadataMaps,
      ownerFieldMetadataIdByObjectMetadataId:
        context.ownerFieldMetadataIdByObjectMetadataId,
    });
    const creatorColumnExpression = `${quoteIdentifier('createdByWorkspaceMemberId')}::text`;

    if (!isDefined(ownerFieldMetadata)) {
      return creatorColumnExpression;
    }

    return `COALESCE(${quoteIdentifier(getRelationJoinColumnName(ownerFieldMetadata))}::text, ${creatorColumnExpression})`;
  }

  private async findDirectSupportedRecordIds({
    context,
    objectMetadataId,
    recordIds,
    workspaceMemberId,
  }: {
    context: SupporterStorageContext;
    objectMetadataId: string;
    recordIds: string[];
    workspaceMemberId: string;
  }): Promise<Set<string>> {
    const targetField =
      context.targetFieldByObjectMetadataId.get(objectMetadataId);

    if (!isDefined(targetField) || recordIds.length === 0) {
      return new Set();
    }

    const rows: { recordId: string }[] = await this.dataSource.query(
      `SELECT ${quoteIdentifier(targetField.columnName)} AS "recordId" FROM ${context.qualifiedTableName} WHERE ${quoteIdentifier(context.workspaceMemberColumnName)} = $1 AND ${quoteIdentifier(targetField.columnName)} = ANY($2::uuid[]) AND "deletedAt" IS NULL`,
      [workspaceMemberId, recordIds],
    );

    return new Set(rows.map(({ recordId }) => recordId));
  }

  private async findInheritedSupportedRecordKeysForReferences({
    workspaceId,
    workspaceMemberId,
    recordReferences,
    context,
  }: {
    workspaceId: string;
    workspaceMemberId: string;
    recordReferences: {
      objectMetadataId: string;
      recordIds: string[];
    }[];
    context: SupporterStorageContext;
  }): Promise<Set<string>> {
    const inheritedSupportedRecordKeys = new Set<string>();

    for (const { objectMetadataId, recordIds } of recordReferences) {
      if (recordIds.length === 0) {
        continue;
      }

      const targetObjectMetadata = this.findFlatObjectMetadataById({
        context,
        objectMetadataId,
      });

      if (
        !isDefined(targetObjectMetadata) ||
        !isBusinessRecordObject({ flatObjectMetadata: targetObjectMetadata })
      ) {
        continue;
      }

      const relationFieldMetadataIds =
        context.inheritanceMaps
          .relationFieldMetadataIdsByTargetObjectMetadataId[objectMetadataId];

      if (!isNonEmptyArray(relationFieldMetadataIds)) {
        continue;
      }

      const qualifiedTargetTableName = this.getQualifiedObjectTableName({
        workspaceId,
        flatObjectMetadata: targetObjectMetadata,
      });
      const targetOwnerMemberIdExpression = this.buildOwnerMemberIdExpression({
        flatObjectMetadata: targetObjectMetadata,
        context,
      });

      for (const relationFieldMetadataId of relationFieldMetadataIds) {
        const resolvedRelation = this.findSupporterInheritanceRelation({
          context,
          targetObjectMetadata,
          relationFieldMetadataId,
        });

        if (!isDefined(resolvedRelation)) {
          continue;
        }

        const { sourceObjectMetadata, relationFieldMetadata } =
          resolvedRelation;

        if (
          !context.targetFieldByObjectMetadataId.has(sourceObjectMetadata.id)
        ) {
          continue;
        }

        const relationColumnName = getRelationJoinColumnName(
          relationFieldMetadata,
        );
        const targetRows: SupporterInheritanceTargetRow[] =
          await this.dataSource.query(
            `SELECT "id" AS "recordId", ${quoteIdentifier(relationColumnName)}::text AS "sourceRecordId", ${targetOwnerMemberIdExpression} AS "ownerId" FROM ${qualifiedTargetTableName} WHERE "id" = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
            [recordIds],
          );
        const sourceRecordIds = [
          ...new Set(
            targetRows
              .map(({ sourceRecordId }) => sourceRecordId)
              .filter(isNonEmptyString),
          ),
        ];

        if (sourceRecordIds.length === 0) {
          continue;
        }

        const qualifiedSourceTableName = this.getQualifiedObjectTableName({
          workspaceId,
          flatObjectMetadata: sourceObjectMetadata,
        });
        const sourceOwnerMemberIdExpression = this.buildOwnerMemberIdExpression(
          {
            flatObjectMetadata: sourceObjectMetadata,
            context,
          },
        );
        const sourceRows: { recordId: string; ownerId: string | null }[] =
          await this.dataSource.query(
            `SELECT "id" AS "recordId", ${sourceOwnerMemberIdExpression} AS "ownerId" FROM ${qualifiedSourceTableName} WHERE "id" = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
            [sourceRecordIds],
          );
        const sourceOwnerIdByRecordId = new Map(
          sourceRows.map(({ recordId, ownerId }) => [recordId, ownerId]),
        );
        const directlySupportedSourceRecordIds =
          await this.findDirectSupportedRecordIds({
            context,
            objectMetadataId: sourceObjectMetadata.id,
            recordIds: sourceRecordIds,
            workspaceMemberId,
          });
        const inheritedRecordIds = findInheritedSupportedRecordIds({
          targetRows,
          sourceOwnerIdByRecordId,
          directlySupportedSourceRecordIds,
        });

        for (const recordId of inheritedRecordIds) {
          inheritedSupportedRecordKeys.add(
            computeSupportedRecordKey({ objectMetadataId, recordId }),
          );
        }
      }
    }

    return inheritedSupportedRecordKeys;
  }

  private async findAllInheritedSupportedRecordIdsByTargetObject({
    workspaceId,
    context,
    directlySupportedRecordIdsByObjectMetadataId,
  }: {
    workspaceId: string;
    context: SupporterStorageContext;
    directlySupportedRecordIdsByObjectMetadataId: Map<string, Set<string>>;
  }): Promise<Map<string, Set<string>>> {
    const inheritedRecordIdsByTargetObjectMetadataId = new Map<
      string,
      Set<string>
    >();

    for (const [
      targetObjectMetadataId,
      relationFieldMetadataIds,
    ] of Object.entries(
      context.inheritanceMaps.relationFieldMetadataIdsByTargetObjectMetadataId,
    )) {
      const targetObjectMetadata = this.findFlatObjectMetadataById({
        context,
        objectMetadataId: targetObjectMetadataId,
      });

      if (
        !isDefined(targetObjectMetadata) ||
        !isBusinessRecordObject({ flatObjectMetadata: targetObjectMetadata })
      ) {
        continue;
      }

      const qualifiedTargetTableName = this.getQualifiedObjectTableName({
        workspaceId,
        flatObjectMetadata: targetObjectMetadata,
      });
      const targetOwnerMemberIdExpression = this.buildOwnerMemberIdExpression({
        flatObjectMetadata: targetObjectMetadata,
        context,
      });

      for (const relationFieldMetadataId of relationFieldMetadataIds) {
        const resolvedRelation = this.findSupporterInheritanceRelation({
          context,
          targetObjectMetadata,
          relationFieldMetadataId,
        });

        if (!isDefined(resolvedRelation)) {
          continue;
        }

        const { sourceObjectMetadata, relationFieldMetadata } =
          resolvedRelation;

        if (
          !context.targetFieldByObjectMetadataId.has(sourceObjectMetadata.id)
        ) {
          continue;
        }

        const directlySupportedSourceRecordIds =
          directlySupportedRecordIdsByObjectMetadataId.get(
            sourceObjectMetadata.id,
          );

        if (
          !isDefined(directlySupportedSourceRecordIds) ||
          directlySupportedSourceRecordIds.size === 0
        ) {
          continue;
        }

        const sourceRecordIds = [...directlySupportedSourceRecordIds];
        const relationColumnName = getRelationJoinColumnName(
          relationFieldMetadata,
        );
        const targetRows: SupporterInheritanceTargetRow[] =
          await this.dataSource.query(
            `SELECT "id" AS "recordId", ${quoteIdentifier(relationColumnName)}::text AS "sourceRecordId", ${targetOwnerMemberIdExpression} AS "ownerId" FROM ${qualifiedTargetTableName} WHERE ${quoteIdentifier(relationColumnName)} = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
            [sourceRecordIds],
          );

        if (targetRows.length === 0) {
          continue;
        }

        const qualifiedSourceTableName = this.getQualifiedObjectTableName({
          workspaceId,
          flatObjectMetadata: sourceObjectMetadata,
        });
        const sourceOwnerMemberIdExpression = this.buildOwnerMemberIdExpression(
          {
            flatObjectMetadata: sourceObjectMetadata,
            context,
          },
        );
        const sourceRows: { recordId: string; ownerId: string | null }[] =
          await this.dataSource.query(
            `SELECT "id" AS "recordId", ${sourceOwnerMemberIdExpression} AS "ownerId" FROM ${qualifiedSourceTableName} WHERE "id" = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
            [sourceRecordIds],
          );
        const sourceOwnerIdByRecordId = new Map(
          sourceRows.map(({ recordId, ownerId }) => [recordId, ownerId]),
        );
        const inheritedRecordIds = findInheritedSupportedRecordIds({
          targetRows,
          sourceOwnerIdByRecordId,
          directlySupportedSourceRecordIds,
        });

        if (inheritedRecordIds.length === 0) {
          continue;
        }

        const existingInheritedRecordIds =
          inheritedRecordIdsByTargetObjectMetadataId.get(
            targetObjectMetadataId,
          ) ?? new Set<string>();

        for (const recordId of inheritedRecordIds) {
          existingInheritedRecordIds.add(recordId);
        }

        inheritedRecordIdsByTargetObjectMetadataId.set(
          targetObjectMetadataId,
          existingInheritedRecordIds,
        );
      }
    }

    return inheritedRecordIdsByTargetObjectMetadataId;
  }

  // A deactivated member may stay a supporter, so rejecting their id would block every edit of the list
  async assertWorkspaceMembersExistOrThrow({
    workspaceId,
    workspaceMemberIds,
  }: {
    workspaceId: string;
    workspaceMemberIds: string[];
  }): Promise<void> {
    if (workspaceMemberIds.length === 0) {
      return;
    }

    const { flatWorkspaceMemberMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatWorkspaceMemberMaps',
      ]);
    const isEveryWorkspaceMemberKnown = workspaceMemberIds.every(
      (workspaceMemberId) =>
        isDefined(flatWorkspaceMemberMaps.byId[workspaceMemberId]),
    );

    if (!isEveryWorkspaceMemberKnown) {
      throw new RecordOwnershipException(
        'Workspace member not found',
        RecordOwnershipExceptionCode.WORKSPACE_MEMBER_NOT_FOUND,
      );
    }
  }
}
