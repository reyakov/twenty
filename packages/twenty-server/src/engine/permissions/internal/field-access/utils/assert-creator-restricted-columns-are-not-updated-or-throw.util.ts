import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { getColumnNameToFieldMetadataIdMap } from 'src/engine/metadata-modules/flat-field-metadata/utils/get-column-name-to-field-metadata-id.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import {
  PermissionsException,
  PermissionsExceptionCode,
} from 'src/engine/permissions/permissions.exception';
import { CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME } from 'src/engine/permissions/internal/record-permission-repository/constants/created-by-workspace-member-id-column-name.constant';

// The creator is read from the formatted record so a nested createdBy shape is handled like a raw column
const getRecordCreatorWorkspaceMemberId = (
  record: ObjectRecord,
): string | null | undefined => {
  const createdBy = record.createdBy;

  if (
    typeof createdBy === 'object' &&
    createdBy !== null &&
    'workspaceMemberId' in createdBy &&
    isNonEmptyString(createdBy.workspaceMemberId)
  ) {
    return createdBy.workspaceMemberId;
  }

  const rawCreatorWorkspaceMemberId =
    record[CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME];

  return isNonEmptyString(rawCreatorWorkspaceMemberId)
    ? rawCreatorWorkspaceMemberId
    : null;
};

export const assertCreatorRestrictedColumnsAreNotUpdatedOrThrow = ({
  updates,
  flatObjectMetadata,
  flatFieldMetadataMaps,
  creatorRestrictedFieldMetadataIds,
  formatRecords,
  currentWorkspaceMemberId,
}: {
  updates: {
    rawRecordBefore: ObjectRecord;
    setColumns: Record<string, unknown>;
  }[];
  flatObjectMetadata: FlatObjectMetadata;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  creatorRestrictedFieldMetadataIds: ReadonlySet<string>;
  formatRecords: (rawRecords: ObjectRecord[]) => ObjectRecord[];
  currentWorkspaceMemberId: string | undefined;
}): void => {
  if (creatorRestrictedFieldMetadataIds.size === 0) {
    return;
  }

  const columnNameToFieldMetadataId = getColumnNameToFieldMetadataIdMap(
    flatObjectMetadata,
    flatFieldMetadataMaps,
  );

  for (const { rawRecordBefore, setColumns } of updates) {
    const restrictedColumnName = Object.keys(setColumns).find(
      (columnName) =>
        creatorRestrictedFieldMetadataIds.has(
          columnNameToFieldMetadataId[columnName],
        ) === true,
    );

    if (!isDefined(restrictedColumnName)) {
      continue;
    }

    const isRecordCreator =
      isNonEmptyString(currentWorkspaceMemberId) &&
      getRecordCreatorWorkspaceMemberId(formatRecords([rawRecordBefore])[0]) ===
        currentWorkspaceMemberId;

    if (isRecordCreator) {
      continue;
    }

    const fieldMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: columnNameToFieldMetadataId[restrictedColumnName],
      flatEntityMaps: flatFieldMetadataMaps,
    });

    throw new PermissionsException(
      `Field "${isDefined(fieldMetadata) ? fieldMetadata.name : restrictedColumnName}" cannot be updated on a record created by another user`,
      PermissionsExceptionCode.PERMISSION_DENIED,
    );
  }
};
