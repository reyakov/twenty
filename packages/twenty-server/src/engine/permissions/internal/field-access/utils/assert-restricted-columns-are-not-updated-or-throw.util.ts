import { msg } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import isEqual from 'lodash.isequal';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { getColumnNameToFieldMetadataIdMap } from 'src/engine/metadata-modules/flat-field-metadata/utils/get-column-name-to-field-metadata-id.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import {
  PermissionsException,
  PermissionsExceptionCode,
} from 'src/engine/permissions/permissions.exception';
import { type RestrictedFieldMetadataIds } from 'src/engine/permissions/types/record-read-restrictions.type';

const isSameColumnValue = (
  nextValue: unknown,
  previousValue: unknown,
): boolean => {
  if (isEqual(nextValue, previousValue)) {
    return true;
  }

  if (nextValue instanceof Date || previousValue instanceof Date) {
    const nextTime =
      nextValue instanceof Date
        ? nextValue.getTime()
        : new Date(String(nextValue)).getTime();
    const previousTime =
      previousValue instanceof Date
        ? previousValue.getTime()
        : new Date(String(previousValue)).getTime();

    return !Number.isNaN(nextTime) && nextTime === previousTime;
  }

  if (
    nextValue !== null &&
    nextValue !== undefined &&
    previousValue !== null &&
    previousValue !== undefined &&
    typeof nextValue !== 'object' &&
    typeof previousValue !== 'object'
  ) {
    return String(nextValue) === String(previousValue);
  }

  return false;
};

// A viewer who cannot see a value must not overwrite it: only an owner may change owner-restricted columns
export const assertRestrictedColumnsAreNotUpdatedOrThrow = ({
  updates,
  flatObjectMetadata,
  flatFieldMetadataMaps,
  ownerWorkspaceMemberIdsByRecordId,
  formatRecords,
  currentWorkspaceMemberId,
  ownerRestrictedFieldMetadataIds,
}: RestrictedFieldMetadataIds & {
  updates: {
    rawRecordBefore: ObjectRecord;
    setColumns: Record<string, unknown>;
  }[];
  flatObjectMetadata: FlatObjectMetadata;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerWorkspaceMemberIdsByRecordId: ReadonlyMap<string, ReadonlySet<string>>;
  formatRecords: (rawRecords: ObjectRecord[]) => ObjectRecord[];
  currentWorkspaceMemberId: string | undefined;
}): void => {
  if (ownerRestrictedFieldMetadataIds.size === 0) {
    return;
  }

  const columnNameToFieldMetadataId = getColumnNameToFieldMetadataIdMap(
    flatObjectMetadata,
    flatFieldMetadataMaps,
  );

  for (const { rawRecordBefore, setColumns } of updates) {
    const restrictedColumnNames = Object.keys(setColumns).filter(
      (columnName) => {
        const fieldMetadataId = columnNameToFieldMetadataId[columnName];

        return (
          ownerRestrictedFieldMetadataIds.has(fieldMetadataId) &&
          !isSameColumnValue(
            setColumns[columnName],
            rawRecordBefore[columnName],
          )
        );
      },
    );

    if (restrictedColumnNames.length === 0) {
      continue;
    }

    const recordBefore = formatRecords([rawRecordBefore])[0];
    const ownerWorkspaceMemberIds =
      (isNonEmptyString(recordBefore.id)
        ? ownerWorkspaceMemberIdsByRecordId.get(recordBefore.id)
        : undefined) ?? new Set<string>();
    const isOwner = isRecordOwnedByWorkspaceMember({
      ownerWorkspaceMemberIds,
      record: recordBefore,
      workspaceMemberId: currentWorkspaceMemberId,
    });

    if (isOwner) {
      continue;
    }

    const deniedColumnName = restrictedColumnNames[0];
    const fieldMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: columnNameToFieldMetadataId[deniedColumnName],
      flatEntityMaps: flatFieldMetadataMaps,
    });
    const fieldName = isDefined(fieldMetadata)
      ? fieldMetadata.name
      : deniedColumnName;

    throw new PermissionsException(
      `Field "${fieldName}" cannot be updated on a record owned by another user`,
      PermissionsExceptionCode.PERMISSION_DENIED,
      {
        userFriendlyMessage: msg`Only the record owner can edit the field "${fieldName}".`,
      },
    );
  }
};
