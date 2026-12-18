import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecord } from 'twenty-shared/types';
import { computeSupportedRecordKey, isDefined } from 'twenty-shared/utils';

import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { resolveRecordOwnerFieldMetadata } from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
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

// A viewer who cannot see a value must not overwrite it: only the owner may change owner-restricted columns,
// and only the owner or a supporter may change owner-and-supporter-restricted columns
export const assertRestrictedColumnsAreNotUpdatedOrThrow = ({
  updates,
  flatObjectMetadata,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
  ownerFieldMetadataIdByObjectMetadataId,
  supportedRecordKeys,
  formatRecords,
  currentWorkspaceMemberId,
  ownerRestrictedFieldMetadataIds,
  ownerAndSupporterRestrictedFieldMetadataIds,
}: RestrictedFieldMetadataIds & {
  updates: {
    rawRecordBefore: ObjectRecord;
    setColumns: Record<string, unknown>;
  }[];
  flatObjectMetadata: FlatObjectMetadata;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  ownerFieldMetadataIdByObjectMetadataId: Readonly<Record<string, string>>;
  supportedRecordKeys: ReadonlySet<string>;
  formatRecords: (rawRecords: ObjectRecord[]) => ObjectRecord[];
  currentWorkspaceMemberId: string | undefined;
}): void => {
  if (
    ownerRestrictedFieldMetadataIds.size === 0 &&
    ownerAndSupporterRestrictedFieldMetadataIds.size === 0
  ) {
    return;
  }

  const columnNameToFieldMetadataId = getColumnNameToFieldMetadataIdMap(
    flatObjectMetadata,
    flatFieldMetadataMaps,
  );
  const ownerFieldMetadata = resolveRecordOwnerFieldMetadata({
    flatObjectMetadata,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerFieldMetadataIdByObjectMetadataId,
  });

  for (const { rawRecordBefore, setColumns } of updates) {
    const restrictedColumnNames = Object.keys(setColumns).filter(
      (columnName) =>
        ownerRestrictedFieldMetadataIds.has(
          columnNameToFieldMetadataId[columnName],
        ) ||
        ownerAndSupporterRestrictedFieldMetadataIds.has(
          columnNameToFieldMetadataId[columnName],
        ),
    );

    if (restrictedColumnNames.length === 0) {
      continue;
    }

    const recordBefore = formatRecords([rawRecordBefore])[0];
    const isOwner = isRecordOwnedByWorkspaceMember({
      record: recordBefore,
      ownerFieldMetadata,
      workspaceMemberId: currentWorkspaceMemberId,
    });
    const isOwnerOrSupporter =
      isOwner ||
      (isNonEmptyString(recordBefore.id) &&
        supportedRecordKeys.has(
          computeSupportedRecordKey({
            objectMetadataId: flatObjectMetadata.id,
            recordId: recordBefore.id,
          }),
        ));
    const deniedColumnName = restrictedColumnNames.find((columnName) =>
      ownerRestrictedFieldMetadataIds.has(
        columnNameToFieldMetadataId[columnName],
      )
        ? !isOwner
        : !isOwnerOrSupporter,
    );

    if (!isDefined(deniedColumnName)) {
      continue;
    }

    const fieldMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: columnNameToFieldMetadataId[deniedColumnName],
      flatEntityMaps: flatFieldMetadataMaps,
    });

    throw new PermissionsException(
      `Field "${isDefined(fieldMetadata) ? fieldMetadata.name : deniedColumnName}" cannot be updated on a record ${
        ownerRestrictedFieldMetadataIds.has(
          columnNameToFieldMetadataId[deniedColumnName],
        )
          ? 'owned by another user'
          : 'for which the current user is neither owner nor supporter'
      }`,
      PermissionsExceptionCode.PERMISSION_DENIED,
    );
  }
};
