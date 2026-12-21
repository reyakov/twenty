import { Injectable } from '@nestjs/common';
import { isNonEmptyString, isNull } from '@sniptt/guards';
import {
  computeSupportedRecordKey,
  isDefined,
  isNonEmptyArray,
} from 'twenty-shared/utils';
import { In } from 'typeorm';

import {
  type RecordOwnerFieldDTO,
  type SupportedRecordsDTO,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import {
  RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { RecordSupporterEntity } from 'src/engine/core-modules/record-ownership/record-supporter.entity';
import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export type OwnerFieldResolutionContext = {
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
};

// Must not depend on the workspace ORM manager: the permission checks of every query read from here
@Injectable()
export class RecordOwnershipService {
  constructor(
    @InjectWorkspaceScopedRepository(RecordSupporterEntity)
    private readonly recordSupporterRepository: WorkspaceScopedRepository<RecordSupporterEntity>,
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
    const supporters = await this.recordSupporterRepository.find(workspaceId, {
      where: { workspaceMemberId },
      select: { objectMetadataId: true, recordId: true },
    });
    const recordIdsByObjectMetadataId: Record<string, string[]> = {};

    for (const { objectMetadataId, recordId } of supporters) {
      (recordIdsByObjectMetadataId[objectMetadataId] ??= []).push(recordId);
    }

    return Object.entries(recordIdsByObjectMetadataId).map(
      ([objectMetadataId, recordIds]) => ({ objectMetadataId, recordIds }),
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
    const where = isNonEmptyString(workspaceMemberId)
      ? recordReferences.flatMap(({ objectMetadataId, recordIds }) =>
          recordIds.length === 0
            ? []
            : [
                {
                  objectMetadataId,
                  recordId: In(recordIds),
                  workspaceMemberId,
                },
              ],
        )
      : [];

    if (where.length === 0) {
      return new Set();
    }

    const supporters = await this.recordSupporterRepository.find(workspaceId, {
      where,
      select: { objectMetadataId: true, recordId: true },
    });

    return new Set(
      supporters.map(({ objectMetadataId, recordId }) =>
        computeSupportedRecordKey({ objectMetadataId, recordId }),
      ),
    );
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
    const supporters = await this.recordSupporterRepository.find(workspaceId, {
      where: { objectMetadataId, recordId },
      select: { workspaceMemberId: true },
    });

    return supporters.map(({ workspaceMemberId }) => workspaceMemberId);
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
    const currentWorkspaceMemberIds =
      await this.findRecordSupporterWorkspaceMemberIds({
        workspaceId,
        objectMetadataId,
        recordId,
      });
    const currentWorkspaceMemberIdSet = new Set(currentWorkspaceMemberIds);
    const nextWorkspaceMemberIdSet = new Set(workspaceMemberIds);
    const removedWorkspaceMemberIds = currentWorkspaceMemberIds.filter(
      (workspaceMemberId) => !nextWorkspaceMemberIdSet.has(workspaceMemberId),
    );

    if (isNonEmptyArray(removedWorkspaceMemberIds)) {
      await this.recordSupporterRepository.delete(workspaceId, {
        objectMetadataId,
        recordId,
        workspaceMemberId: In(removedWorkspaceMemberIds),
      });
    }

    const addedWorkspaceMemberIds = workspaceMemberIds.filter(
      (workspaceMemberId) =>
        !currentWorkspaceMemberIdSet.has(workspaceMemberId),
    );

    if (isNonEmptyArray(addedWorkspaceMemberIds)) {
      await this.recordSupporterRepository.insert(
        workspaceId,
        addedWorkspaceMemberIds.map((workspaceMemberId) => ({
          objectMetadataId,
          recordId,
          workspaceMemberId,
        })),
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
