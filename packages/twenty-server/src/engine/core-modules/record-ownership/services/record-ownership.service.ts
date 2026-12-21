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
  type SupportedRecordsDTO,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import {
  RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { computeTableName } from 'src/engine/utils/compute-table-name.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export type OwnerFieldResolutionContext = {
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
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
      const targetField =
        storage.targetFieldByObjectMetadataId.get(objectMetadataId);

      if (!isDefined(targetField) || recordIds.length === 0) {
        continue;
      }

      const rows: { recordId: string }[] = await this.dataSource.query(
        `SELECT ${quoteIdentifier(targetField.columnName)} AS "recordId" FROM ${storage.qualifiedTableName} WHERE ${quoteIdentifier(storage.workspaceMemberColumnName)} = $1 AND ${quoteIdentifier(targetField.columnName)} = ANY($2::uuid[]) AND "deletedAt" IS NULL`,
        [workspaceMemberId, recordIds],
      );

      for (const { recordId } of rows) {
        supportedRecordKeys.add(
          computeSupportedRecordKey({ objectMetadataId, recordId }),
        );
      }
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

  private async getSupporterStorageContext(workspaceId: string): Promise<{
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
  } | null> {
    const { flatObjectMetadataMaps, flatFieldMetadataMapsOrm } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatObjectMetadataMaps',
        'flatFieldMetadataMapsOrm',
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
    };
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
