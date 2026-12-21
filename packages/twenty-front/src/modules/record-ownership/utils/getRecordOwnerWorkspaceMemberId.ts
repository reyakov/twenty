import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { isNonEmptyString, isObject } from '@sniptt/guards';

// Like the server: a record without an owner falls back to its creator
export const getRecordOwnerWorkspaceMemberId = ({
  record,
  ownerField,
}: {
  record: ObjectRecord | null | undefined;
  ownerField: EnrichedObjectMetadataItem['fields'][number] | undefined;
}): string | null => {
  const creatorWorkspaceMemberId = record?.createdBy?.workspaceMemberId ?? null;

  if (!isDefined(record) || !isDefined(ownerField)) {
    return creatorWorkspaceMemberId;
  }

  const relationValue = record[ownerField.name];
  const ownerWorkspaceMemberId = isObject(relationValue)
    ? relationValue.id
    : record[`${ownerField.name}Id`];

  return isNonEmptyString(ownerWorkspaceMemberId)
    ? ownerWorkspaceMemberId
    : creatorWorkspaceMemberId;
};
