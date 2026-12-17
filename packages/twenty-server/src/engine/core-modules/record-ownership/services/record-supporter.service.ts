import { Injectable } from '@nestjs/common';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { isUserAuthContext } from 'src/engine/core-modules/auth/guards/is-user-auth-context.guard';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { type RecordSupportersDTO } from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import {
  RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { resolveRecordOwnerFieldMetadata } from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { isBusinessRecordObject } from 'src/engine/metadata-modules/flat-object-metadata/utils/is-business-record-object.util';
import { PrincipalPermissionsReadService } from 'src/engine/permissions/principal-permissions-read.service';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { buildSystemAuthContext } from 'src/engine/twenty-orm/utils/build-system-auth-context.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

@Injectable()
export class RecordSupporterService {
  constructor(
    private readonly recordOwnershipService: RecordOwnershipService,
    private readonly workspaceOrmManager: WorkspaceOrmManager,
    private readonly principalPermissionsReadService: PrincipalPermissionsReadService,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  // Reading is limited to members who can read the record, otherwise its supporters would leak
  async findReadableRecordSupporters({
    authContext,
    objectMetadataId,
    recordId,
  }: {
    authContext: WorkspaceAuthContext;
    objectMetadataId: string;
    recordId: string;
  }): Promise<RecordSupportersDTO> {
    const { flatObjectMetadata, record } = await this.findRecord({
      workspaceId: authContext.workspace.id,
      objectMetadataId,
      recordId,
    });
    // The permission checks of the count tell whether the caller may read the record at all
    const readableRecordCount =
      await this.workspaceOrmManager.executeInWorkspaceContext(
        () =>
          this.workspaceOrmManager
            .getRepository<ObjectRecord>(flatObjectMetadata.nameSingular)
            .count({ where: { id: recordId } }),
        authContext,
      );

    if (readableRecordCount === 0) {
      throw new RecordOwnershipException(
        'Record not found',
        RecordOwnershipExceptionCode.RECORD_NOT_FOUND,
      );
    }

    return this.findRecordSupporters({
      authContext,
      objectMetadataId,
      recordId,
      flatObjectMetadata,
      record,
    });
  }

  // Only the owner of the record, or its creator when nobody owns it, and workspace admins may name its supporters
  async setRecordSupporters({
    authContext,
    objectMetadataId,
    recordId,
    workspaceMemberIds,
  }: {
    authContext: WorkspaceAuthContext;
    objectMetadataId: string;
    recordId: string;
    workspaceMemberIds: string[];
  }): Promise<RecordSupportersDTO> {
    const { workspace } = authContext;
    const nextWorkspaceMemberIds = [...new Set(workspaceMemberIds)];
    const { flatObjectMetadata, record } = await this.findRecord({
      workspaceId: workspace.id,
      objectMetadataId,
      recordId,
    });
    const recordSupporters = await this.findRecordSupporters({
      authContext,
      objectMetadataId,
      recordId,
      flatObjectMetadata,
      record,
    });

    if (!recordSupporters.canSet) {
      throw new RecordOwnershipException(
        'Only the owner of the record and workspace admins can change its supporters',
        RecordOwnershipExceptionCode.NOT_ALLOWED,
      );
    }

    await this.recordOwnershipService.assertWorkspaceMembersExistOrThrow({
      workspaceId: workspace.id,
      workspaceMemberIds: nextWorkspaceMemberIds,
    });

    return {
      workspaceMemberIds:
        await this.recordOwnershipService.replaceRecordSupporters({
          workspaceId: workspace.id,
          objectMetadataId,
          recordId,
          workspaceMemberIds: nextWorkspaceMemberIds,
        }),
      canSet: true,
    };
  }

  private async findRecordSupporters({
    authContext,
    objectMetadataId,
    recordId,
    flatObjectMetadata,
    record,
  }: {
    authContext: WorkspaceAuthContext;
    objectMetadataId: string;
    recordId: string;
    flatObjectMetadata: FlatObjectMetadata;
    record: ObjectRecord;
  }): Promise<RecordSupportersDTO> {
    const { workspace } = authContext;
    const resolutionContext =
      await this.recordOwnershipService.findOwnerFieldResolutionContext(
        workspace.id,
      );
    const [workspaceMemberIds, isWorkspaceAdmin] = await Promise.all([
      this.recordOwnershipService.findRecordSupporterWorkspaceMemberIds({
        workspaceId: workspace.id,
        objectMetadataId,
        recordId,
      }),
      this.isWorkspaceAdmin(authContext),
    ]);

    return {
      workspaceMemberIds,
      canSet:
        isWorkspaceAdmin ||
        isRecordOwnedByWorkspaceMember({
          record,
          ownerFieldMetadata: resolveRecordOwnerFieldMetadata({
            ...resolutionContext,
            flatObjectMetadata,
          }),
          workspaceMemberId: isUserAuthContext(authContext)
            ? authContext.workspaceMemberId
            : undefined,
        }),
    };
  }

  private async findRecord({
    workspaceId,
    objectMetadataId,
    recordId,
  }: {
    workspaceId: string;
    objectMetadataId: string;
    recordId: string;
  }): Promise<{
    flatObjectMetadata: FlatObjectMetadata;
    record: ObjectRecord;
  }> {
    const { flatObjectMetadataMaps } =
      await this.recordOwnershipService.findOwnerFieldResolutionContext(
        workspaceId,
      );
    const flatObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectMetadataId,
      flatEntityMaps: flatObjectMetadataMaps,
    });

    if (
      !isDefined(flatObjectMetadata) ||
      !isBusinessRecordObject({ flatObjectMetadata })
    ) {
      throw new RecordOwnershipException(
        'Object not found',
        RecordOwnershipExceptionCode.OBJECT_NOT_FOUND,
      );
    }

    const record = await this.workspaceOrmManager.executeInWorkspaceContext(
      () =>
        this.workspaceOrmManager
          .getRepositoryWithoutPermissionChecks<ObjectRecord>(
            flatObjectMetadata.nameSingular,
          )
          .findOneBy({ id: recordId }),
      buildSystemAuthContext(workspaceId),
    );

    if (!isDefined(record)) {
      throw new RecordOwnershipException(
        'Record not found',
        RecordOwnershipExceptionCode.RECORD_NOT_FOUND,
      );
    }

    return { flatObjectMetadata, record };
  }

  // Workspace admins are the members holding a role that may update all settings
  private async isWorkspaceAdmin(
    authContext: WorkspaceAuthContext,
  ): Promise<boolean> {
    const principals =
      await this.principalPermissionsReadService.resolvePermissionsPrincipals({
        authContext,
      });

    if (!isDefined(principals)) {
      return false;
    }

    const { flatRoleMaps } = await this.workspaceCacheService.getOrRecompute(
      principals.workspaceId,
      ['flatRoleMaps'],
    );

    return principals.mainPrincipal.roleIds.some(
      (roleId) =>
        findFlatEntityByIdInFlatEntityMaps({
          flatEntityId: roleId,
          flatEntityMaps: flatRoleMaps,
        })?.canUpdateAllSettings === true,
    );
  }
}
