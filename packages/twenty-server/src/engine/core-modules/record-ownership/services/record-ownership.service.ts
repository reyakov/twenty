import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { isNonEmptyString, isNull } from '@sniptt/guards';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { isDefined, isNonEmptyArray } from 'twenty-shared/utils';
import { type DataSource } from 'typeorm';

import {
  type RecordOwnerFieldDTO,
  type RecordOwnerInheritancePathDTO,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordOwnerInheritanceEntity } from 'src/engine/core-modules/record-ownership/record-owner-inheritance.entity';
import {
  RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { type RecordOwnerInheritanceMaps } from 'src/engine/core-modules/record-ownership/types/record-owner-inheritance-maps.type';
import {
  findInheritedOwnerWorkspaceMemberIds,
  getRelationJoinColumnName,
  isUsableOwnerInheritanceRelationField,
  type OwnerInheritanceTargetRow,
} from 'src/engine/core-modules/record-ownership/utils/owner-inheritance.util';
import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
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
import { computeTableName } from 'src/engine/utils/compute-table-name.util';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export type OwnerFieldResolutionContext = {
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
};

type RecordOwnerStorageContext = {
  qualifiedTableName: string;
  workspaceMemberColumnName: string;
  targetFieldByObjectMetadataId: Map<
    string,
    { objectMetadataId: string; columnName: string }
  >;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  inheritanceMaps: RecordOwnerInheritanceMaps;
};

const quoteIdentifier = (identifier: string): string =>
  `"${identifier.replace(/"/g, '""')}"`;

// Owner storage reads the standard recordOwner table directly, so permission checks never recurse into the workspace ORM
@Injectable()
export class RecordOwnershipService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectWorkspaceScopedRepository(RecordOwnerFieldEntity)
    private readonly recordOwnerFieldRepository: WorkspaceScopedRepository<RecordOwnerFieldEntity>,
    @InjectWorkspaceScopedRepository(RecordOwnerInheritanceEntity)
    private readonly recordOwnerInheritanceRepository: WorkspaceScopedRepository<RecordOwnerInheritanceEntity>,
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

  async findRecordOwnerWorkspaceMemberIds({
    workspaceId,
    objectMetadataId,
    recordIds,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    recordIds: string[];
  }): Promise<Map<string, Set<string>>> {
    const workspaceMemberIdsByRecordId = new Map<string, Set<string>>();

    if (recordIds.length === 0) {
      return workspaceMemberIdsByRecordId;
    }

    const storage = await this.getRecordOwnerStorageContext(workspaceId);
    const targetField =
      storage?.targetFieldByObjectMetadataId.get(objectMetadataId);

    if (!isDefined(storage) || !isDefined(targetField)) {
      return workspaceMemberIdsByRecordId;
    }

    const directWorkspaceMemberIdsByRecordId =
      await this.findDirectRecordOwnerWorkspaceMemberIds({
        storage,
        objectMetadataId,
        recordIds,
      });
    const inheritedWorkspaceMemberIdsByRecordId =
      await this.findInheritedRecordOwnerWorkspaceMemberIds({
        workspaceId,
        storage,
        objectMetadataId,
        recordIds,
      });

    for (const [
      recordId,
      workspaceMemberIds,
    ] of directWorkspaceMemberIdsByRecordId) {
      workspaceMemberIdsByRecordId.set(recordId, new Set(workspaceMemberIds));
    }

    for (const [
      recordId,
      workspaceMemberIds,
    ] of inheritedWorkspaceMemberIdsByRecordId) {
      const recordWorkspaceMemberIds =
        workspaceMemberIdsByRecordId.get(recordId) ?? new Set<string>();

      for (const workspaceMemberId of workspaceMemberIds) {
        recordWorkspaceMemberIds.add(workspaceMemberId);
      }

      workspaceMemberIdsByRecordId.set(recordId, recordWorkspaceMemberIds);
    }

    return workspaceMemberIdsByRecordId;
  }

  async findRecordOwnerWorkspaceMemberIdsForRecord({
    workspaceId,
    objectMetadataId,
    recordId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    recordId: string;
  }): Promise<Set<string>> {
    const workspaceMemberIdsByRecordId =
      await this.findRecordOwnerWorkspaceMemberIds({
        workspaceId,
        objectMetadataId,
        recordIds: [recordId],
      });

    return workspaceMemberIdsByRecordId.get(recordId) ?? new Set<string>();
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
          'Owner field must be a record owner junction relation',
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

  async findOwnerInheritancePaths({
    workspaceId,
    targetObjectMetadataId,
  }: {
    workspaceId: string;
    targetObjectMetadataId: string;
  }): Promise<RecordOwnerInheritancePathDTO[]> {
    const storage = await this.getRecordOwnerStorageContext(workspaceId);
    const targetObjectMetadata = storage
      ? findFlatEntityByIdInFlatEntityMaps({
          flatEntityId: targetObjectMetadataId,
          flatEntityMaps: storage.flatObjectMetadataMaps,
        })
      : undefined;

    if (!isDefined(targetObjectMetadata)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    const paths = await this.recordOwnerInheritanceRepository.find(
      workspaceId,
      {
        where: { targetObjectMetadataId },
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

  async setOwnerInheritancePaths({
    workspaceId,
    targetObjectMetadataId,
    relationFieldMetadataIds,
  }: {
    workspaceId: string;
    targetObjectMetadataId: string;
    relationFieldMetadataIds: string[];
  }): Promise<RecordOwnerInheritancePathDTO[]> {
    const storage = await this.getRecordOwnerStorageContext(workspaceId);
    const targetObjectMetadata = storage
      ? findFlatEntityByIdInFlatEntityMaps({
          flatEntityId: targetObjectMetadataId,
          flatEntityMaps: storage.flatObjectMetadataMaps,
        })
      : undefined;

    if (!isDefined(targetObjectMetadata)) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    if (
      !isDefined(storage) ||
      !isBusinessRecordObject({ flatObjectMetadata: targetObjectMetadata }) ||
      !storage.targetFieldByObjectMetadataId.has(targetObjectMetadataId)
    ) {
      throw new RecordOwnershipException(
        'Account Owner inheritance is only available for business objects',
        RecordOwnershipExceptionCode.OWNER_INHERITANCE_FIELD_NOT_USABLE,
      );
    }

    const uniqueRelationFieldMetadataIds = [
      ...new Set(relationFieldMetadataIds),
    ];

    for (const relationFieldMetadataId of uniqueRelationFieldMetadataIds) {
      const resolvedRelation = this.findOwnerInheritanceRelation({
        storage,
        targetObjectMetadata,
        relationFieldMetadataId,
      });

      if (!isDefined(resolvedRelation)) {
        throw new RecordOwnershipException(
          'Account Owner inheritance must use a relation to another business object',
          RecordOwnershipExceptionCode.OWNER_INHERITANCE_FIELD_NOT_USABLE,
        );
      }

      if (
        !storage.targetFieldByObjectMetadataId.has(
          resolvedRelation.sourceObjectMetadata.id,
        )
      ) {
        throw new RecordOwnershipException(
          'Account Owner inheritance must use a relation to another business object',
          RecordOwnershipExceptionCode.OWNER_INHERITANCE_FIELD_NOT_USABLE,
        );
      }
    }

    await this.recordOwnerInheritanceRepository.delete(workspaceId, {
      targetObjectMetadataId,
    });

    if (uniqueRelationFieldMetadataIds.length > 0) {
      await this.recordOwnerInheritanceRepository.insert(
        workspaceId,
        uniqueRelationFieldMetadataIds.map((relationFieldMetadataId) => ({
          targetObjectMetadataId,
          relationFieldMetadataId,
        })),
      );
    }

    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'recordOwnerInheritanceMaps',
    ]);

    return this.findOwnerInheritancePaths({
      workspaceId,
      targetObjectMetadataId,
    });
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

  private async findDirectRecordOwnerWorkspaceMemberIds({
    storage,
    objectMetadataId,
    recordIds,
  }: {
    storage: RecordOwnerStorageContext;
    objectMetadataId: string;
    recordIds: string[];
  }): Promise<Map<string, Set<string>>> {
    const workspaceMemberIdsByRecordId = new Map<string, Set<string>>();
    const targetField =
      storage.targetFieldByObjectMetadataId.get(objectMetadataId);

    if (!isDefined(targetField) || recordIds.length === 0) {
      return workspaceMemberIdsByRecordId;
    }

    const rows: { recordId: string; workspaceMemberId: string }[] =
      await this.dataSource.query(
        `SELECT ${quoteIdentifier(targetField.columnName)} AS "recordId", ${quoteIdentifier(storage.workspaceMemberColumnName)} AS "workspaceMemberId" FROM ${storage.qualifiedTableName} WHERE ${quoteIdentifier(targetField.columnName)} = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
        [recordIds],
      );

    for (const { recordId, workspaceMemberId } of rows) {
      if (!isNonEmptyString(recordId) || !isNonEmptyString(workspaceMemberId)) {
        continue;
      }

      const recordWorkspaceMemberIds =
        workspaceMemberIdsByRecordId.get(recordId) ?? new Set<string>();

      recordWorkspaceMemberIds.add(workspaceMemberId);
      workspaceMemberIdsByRecordId.set(recordId, recordWorkspaceMemberIds);
    }

    return workspaceMemberIdsByRecordId;
  }

  private findOwnerInheritanceRelation({
    storage,
    targetObjectMetadata,
    relationFieldMetadataId,
  }: {
    storage: RecordOwnerStorageContext;
    targetObjectMetadata: FlatObjectMetadata;
    relationFieldMetadataId: string;
  }): {
    sourceObjectMetadata: FlatObjectMetadata;
    relationFieldMetadata: OrmFlatFieldMetadata;
  } | null {
    const relationFieldMetadata = getFlatFieldsFromFlatObjectMetadata(
      targetObjectMetadata,
      storage.flatFieldMetadataMaps,
    ).find(({ id }) => id === relationFieldMetadataId);

    if (
      !isDefined(relationFieldMetadata) ||
      !isUsableOwnerInheritanceRelationField({
        fieldMetadata: relationFieldMetadata,
        targetObjectMetadataId: targetObjectMetadata.id,
      }) ||
      !isNonEmptyString(relationFieldMetadata.relationTargetObjectMetadataId)
    ) {
      return null;
    }

    const sourceObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: relationFieldMetadata.relationTargetObjectMetadataId,
      flatEntityMaps: storage.flatObjectMetadataMaps,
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

  private getQualifiedObjectTableName({
    workspaceId,
    flatObjectMetadata,
  }: {
    workspaceId: string;
    flatObjectMetadata: FlatObjectMetadata;
  }): string {
    return `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(computeObjectTargetTable(flatObjectMetadata))}`;
  }

  private async findInheritedRecordOwnerWorkspaceMemberIds({
    workspaceId,
    storage,
    objectMetadataId,
    recordIds,
  }: {
    workspaceId: string;
    storage: RecordOwnerStorageContext;
    objectMetadataId: string;
    recordIds: string[];
  }): Promise<Map<string, Set<string>>> {
    const inheritedWorkspaceMemberIdsByRecordId = new Map<
      string,
      Set<string>
    >();
    const relationFieldMetadataIds =
      storage.inheritanceMaps.relationFieldMetadataIdsByTargetObjectMetadataId[
        objectMetadataId
      ];

    if (!isNonEmptyArray(relationFieldMetadataIds) || recordIds.length === 0) {
      return inheritedWorkspaceMemberIdsByRecordId;
    }

    const targetObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectMetadataId,
      flatEntityMaps: storage.flatObjectMetadataMaps,
    });

    if (
      !isDefined(targetObjectMetadata) ||
      !isBusinessRecordObject({ flatObjectMetadata: targetObjectMetadata })
    ) {
      return inheritedWorkspaceMemberIdsByRecordId;
    }

    const qualifiedTargetTableName = this.getQualifiedObjectTableName({
      workspaceId,
      flatObjectMetadata: targetObjectMetadata,
    });

    for (const relationFieldMetadataId of relationFieldMetadataIds) {
      const resolvedRelation = this.findOwnerInheritanceRelation({
        storage,
        targetObjectMetadata,
        relationFieldMetadataId,
      });

      if (!isDefined(resolvedRelation)) {
        continue;
      }

      const { sourceObjectMetadata, relationFieldMetadata } = resolvedRelation;

      if (!storage.targetFieldByObjectMetadataId.has(sourceObjectMetadata.id)) {
        continue;
      }

      const relationColumnName = getRelationJoinColumnName(
        relationFieldMetadata,
      );
      const targetRows: OwnerInheritanceTargetRow[] =
        await this.dataSource.query(
          `SELECT "id" AS "recordId", ${quoteIdentifier(relationColumnName)}::text AS "sourceRecordId" FROM ${qualifiedTargetTableName} WHERE "id" = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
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
      const sourceRows: { recordId: string }[] = await this.dataSource.query(
        `SELECT "id" AS "recordId" FROM ${qualifiedSourceTableName} WHERE "id" = ANY($1::uuid[]) AND "deletedAt" IS NULL`,
        [sourceRecordIds],
      );
      const activeSourceRecordIds = sourceRows.map(({ recordId }) => recordId);

      if (activeSourceRecordIds.length === 0) {
        continue;
      }

      const workspaceMemberIdsBySourceRecordId =
        await this.findDirectRecordOwnerWorkspaceMemberIds({
          storage,
          objectMetadataId: sourceObjectMetadata.id,
          recordIds: activeSourceRecordIds,
        });
      const inheritedWorkspaceMemberIdsForRelation =
        findInheritedOwnerWorkspaceMemberIds({
          targetRows,
          workspaceMemberIdsBySourceRecordId,
        });

      for (const [
        recordId,
        workspaceMemberIds,
      ] of inheritedWorkspaceMemberIdsForRelation) {
        const recordWorkspaceMemberIds =
          inheritedWorkspaceMemberIdsByRecordId.get(recordId) ??
          new Set<string>();

        for (const workspaceMemberId of workspaceMemberIds) {
          recordWorkspaceMemberIds.add(workspaceMemberId);
        }

        inheritedWorkspaceMemberIdsByRecordId.set(
          recordId,
          recordWorkspaceMemberIds,
        );
      }
    }

    return inheritedWorkspaceMemberIdsByRecordId;
  }

  private async getRecordOwnerStorageContext(
    workspaceId: string,
  ): Promise<RecordOwnerStorageContext | null> {
    const {
      flatObjectMetadataMaps,
      flatFieldMetadataMapsOrm,
      recordOwnerInheritanceMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatObjectMetadataMaps',
      'flatFieldMetadataMapsOrm',
      'recordOwnerInheritanceMaps',
    ]);
    const recordOwnerObjectMetadata =
      flatObjectMetadataMaps.byUniversalIdentifier[
        STANDARD_OBJECTS.recordOwner.universalIdentifier
      ];

    if (!isDefined(recordOwnerObjectMetadata)) {
      return null;
    }

    const recordOwnerMorphId =
      STANDARD_OBJECTS.recordOwner.morphIds.targetMorphId.morphId;
    const targetFields = Object.values(
      flatFieldMetadataMapsOrm.byUniversalIdentifier,
    ).flatMap((fieldMetadata) => {
      if (
        !isDefined(fieldMetadata) ||
        fieldMetadata.objectMetadataId !== recordOwnerObjectMetadata.id ||
        fieldMetadata.morphId !== recordOwnerMorphId ||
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
      recordOwnerObjectMetadata.nameSingular,
      false,
    );

    return {
      qualifiedTableName: `${quoteIdentifier(getWorkspaceSchemaName(workspaceId))}.${quoteIdentifier(tableName)}`,
      workspaceMemberColumnName: computeMorphOrRelationFieldJoinColumnName({
        name: 'workspaceMember',
      }),
      targetFieldByObjectMetadataId: new Map(
        targetFields.map((targetField) => [
          targetField.objectMetadataId,
          targetField,
        ]),
      ),
      flatObjectMetadataMaps,
      flatFieldMetadataMaps: flatFieldMetadataMapsOrm,
      inheritanceMaps: recordOwnerInheritanceMaps,
    };
  }
}
