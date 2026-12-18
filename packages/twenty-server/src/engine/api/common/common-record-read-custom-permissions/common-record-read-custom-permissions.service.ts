import { Injectable } from '@nestjs/common';

import { addRecordAccessColumnsToSelect } from 'src/engine/api/common/common-query-runners/utils/add-record-access-columns-to-select.util';
import { collectRecordsByObjectNameSingular } from 'src/engine/api/common/common-record-read-custom-permissions/utils/collect-records-by-object-name-singular.util';
import { maskRestrictedFields } from 'src/engine/api/common/common-record-read-custom-permissions/utils/mask-restricted-fields.util';
import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { isUserAuthContext } from 'src/engine/core-modules/auth/guards/is-user-auth-context.guard';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { RECORD_READ_CUSTOM_PERMISSION_OBJECT_NAME_SINGULARS } from 'src/engine/permissions/record-read-custom-permissions/constants/record-read-custom-permission-object-name-singulars.constant';
import { type RecordReadCustomPermissionRecordsInput } from 'src/engine/permissions/record-read-custom-permissions/types/record-read-custom-permission-handler-service.type';
import { RecordReadCustomPermissionsService } from 'src/engine/permissions/record-read-custom-permissions/record-read-custom-permissions.service';
import { type RestrictedFieldMetadataIds } from 'src/engine/permissions/types/record-read-restrictions.type';

@Injectable()
export class CommonRecordReadCustomPermissionsService {
  constructor(
    private readonly recordReadCustomPermissionsService: RecordReadCustomPermissionsService,
    private readonly recordOwnershipService: RecordOwnershipService,
  ) {}

  // Must run before the query: the owner and creator columns are read even when the client did not ask for them
  public async addRecordAccessColumnsToSelection<
    TSelection extends CommonSelection,
  >({
    selection,
    flatObjectMetadata,
    recordReadRestrictions,
    workspaceId,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
  }: {
    selection: TSelection;
    flatObjectMetadata: FlatObjectMetadata;
    recordReadRestrictions: RestrictedFieldMetadataIds;
    workspaceId: string;
    flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
    flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  }): Promise<TSelection> {
    if (
      recordReadRestrictions.ownerRestrictedFieldMetadataIds.size === 0 &&
      recordReadRestrictions.ownerAndSupporterRestrictedFieldMetadataIds
        .size === 0
    ) {
      return selection;
    }

    return addRecordAccessColumnsToSelect({
      selection,
      flatObjectMetadata,
      recordReadRestrictions,
      ownerFieldMetadataIdByObjectMetadataId:
        await this.recordOwnershipService.findOwnerFieldMetadataIdByObjectMetadataId(
          { workspaceId },
        ),
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
    });
  }

  public async applyToRecords({
    records,
    flatObjectMetadata,
    selection,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    authContext,
    recordReadRestrictions,
  }: RecordReadCustomPermissionRecordsInput & {
    flatObjectMetadata: FlatObjectMetadata;
    selection: CommonSelection;
  }): Promise<void> {
    if (records.length === 0) {
      return;
    }

    await this.maskRestrictedRecordFields({
      records,
      flatObjectMetadata,
      selection,
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      authContext,
      recordReadRestrictions,
    });

    const recordsByObjectNameSingular = collectRecordsByObjectNameSingular({
      records,
      flatObjectMetadata,
      selection,
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      objectNameSingulars: RECORD_READ_CUSTOM_PERMISSION_OBJECT_NAME_SINGULARS,
    });

    for (const [
      objectNameSingular,
      collectedRecords,
    ] of recordsByObjectNameSingular) {
      await this.recordReadCustomPermissionsService.applyToRecords({
        objectNameSingular,
        records: collectedRecords,
        authContext,
        recordReadRestrictions,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      });
    }
  }

  private async maskRestrictedRecordFields({
    records,
    flatObjectMetadata,
    selection,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    authContext,
    recordReadRestrictions,
  }: RecordReadCustomPermissionRecordsInput & {
    flatObjectMetadata: FlatObjectMetadata;
    selection: CommonSelection;
  }): Promise<void> {
    const {
      ownerRestrictedFieldMetadataIds,
      ownerAndSupporterRestrictedFieldMetadataIds,
    } = recordReadRestrictions;

    if (
      ownerRestrictedFieldMetadataIds.size === 0 &&
      ownerAndSupporterRestrictedFieldMetadataIds.size === 0
    ) {
      return;
    }

    const currentWorkspaceMemberId = isUserAuthContext(authContext)
      ? authContext.workspaceMemberId
      : undefined;

    await maskRestrictedFields({
      records,
      flatObjectMetadata,
      selection,
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      ownerRestrictedFieldMetadataIds,
      ownerAndSupporterRestrictedFieldMetadataIds,
      ownerFieldMetadataIdByObjectMetadataId:
        await this.recordOwnershipService.findOwnerFieldMetadataIdByObjectMetadataId(
          { workspaceId: authContext.workspace.id },
        ),
      findSupportedRecordKeys: (objectMetadataId, recordIds) =>
        this.recordOwnershipService.findSupportedRecordKeys({
          workspaceId: authContext.workspace.id,
          workspaceMemberId: currentWorkspaceMemberId,
          recordReferences: [{ objectMetadataId, recordIds }],
        }),
      currentWorkspaceMemberId,
    });
  }
}
