import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecordEvent } from 'twenty-shared/database-events';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type PermissionsMetadataMaps } from 'src/engine/permissions/internal/combine/types/permissions-access-request.type';
import { type UnreadableFieldsOnMatchingRecords } from 'src/engine/permissions/internal/field-access/types/unreadable-fields-on-matching-records.type';
import { findUnreadableFieldMetadataIdsOnRecords } from 'src/engine/permissions/internal/field-access/utils/find-unreadable-field-metadata-ids-on-records.util';
import { type RoleRecordsPermissions } from 'src/engine/permissions/types/role-records-permissions.type';
import { filterFieldNamesInEventProperties } from 'src/engine/permissions/internal/utils/filter-field-names-in-event-properties.util';
import { getFieldNamesInEventProperties } from 'src/engine/permissions/internal/utils/get-field-names-in-event-properties.util';

const omitFieldNamesFromEvent = <TEvent extends ObjectRecordEvent>({
  event,
  fieldNames,
}: {
  event: TEvent;
  fieldNames: Set<string>;
}): TEvent => {
  if (fieldNames.size === 0) {
    return event;
  }

  return {
    ...event,
    properties: {
      ...event.properties,
      ...filterFieldNamesInEventProperties({
        properties: event.properties,
        isFieldNameKept: (fieldName) => !fieldNames.has(fieldName),
      }),
    },
  };
};

export const omitUnreadableFieldsFromEvent = <
  TEvent extends ObjectRecordEvent,
>({
  event,
  objectMetadata,
  recordsPermissions,
  metadataMaps,
  unreadableFieldsOnMatchingRecords,
  ownerWorkspaceMemberIdsByRecordId,
  currentWorkspaceMemberId,
}: {
  event: TEvent;
  objectMetadata: FlatObjectMetadata;
  recordsPermissions: Pick<RoleRecordsPermissions, 'objects'>;
  metadataMaps: PermissionsMetadataMaps;
  unreadableFieldsOnMatchingRecords: UnreadableFieldsOnMatchingRecords[];
  ownerWorkspaceMemberIdsByRecordId: ReadonlyMap<string, ReadonlySet<string>>;
  currentWorkspaceMemberId: string | undefined;
}): TEvent => {
  const { properties } = event;
  const recordSnapshot =
    'after' in properties
      ? properties.after
      : 'before' in properties
        ? properties.before
        : undefined;
  const ownerWorkspaceMemberIds =
    (isNonEmptyString(event.recordId)
      ? ownerWorkspaceMemberIdsByRecordId.get(event.recordId)
      : undefined) ?? new Set<string>();
  const isOwner = isRecordOwnedByWorkspaceMember({
    ownerWorkspaceMemberIds,
    record: (recordSnapshot ?? {}) as ObjectRecord,
    workspaceMemberId: currentWorkspaceMemberId,
  });
  const objectRecordsPermissions =
    recordsPermissions.objects[objectMetadata.id];
  const ownerRestrictedFieldMetadataIds = isOwner
    ? []
    : (objectRecordsPermissions?.ownerRestrictedFields ?? []);

  const unreadableFieldNames = new Set(
    [
      ...findUnreadableFieldMetadataIdsOnRecords({
        flatObjectMetadata: objectMetadata,
        flatFieldMetadataMaps: metadataMaps.flatFieldMetadataMaps,
        flatFieldMetadataOptionMaps: metadataMaps.flatFieldMetadataOptionMaps,
        objectUnreadableFieldMetadataIds:
          objectRecordsPermissions?.unreadableFields ?? [],
        // A record leaving an RLS rule still shows unreadable values in its before state
        records: [
          'before' in properties ? properties.before : undefined,
          'after' in properties ? properties.after : undefined,
        ].filter(isDefined),
        unreadableFieldsOnMatchingRecords,
      }),
      ...ownerRestrictedFieldMetadataIds,
    ].flatMap((fieldMetadataId) => {
      const flatFieldMetadata = findFlatEntityByIdInFlatEntityMaps({
        flatEntityId: fieldMetadataId,
        flatEntityMaps: metadataMaps.flatFieldMetadataMaps,
      });

      if (
        !isDefined(flatFieldMetadata) ||
        flatFieldMetadata.id ===
          objectMetadata.labelIdentifierFieldMetadataId ||
        flatFieldMetadata.name === 'createdBy'
      ) {
        return [];
      }

      return getFieldNamesInEventProperties(flatFieldMetadata);
    }),
  );
  return omitFieldNamesFromEvent({
    event,
    fieldNames: unreadableFieldNames,
  });
};
