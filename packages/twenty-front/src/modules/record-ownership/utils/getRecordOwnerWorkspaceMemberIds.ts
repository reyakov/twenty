import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { isNonEmptyString, isObject } from '@sniptt/guards';

// A record without an owner falls back to its creator
export const getRecordOwnerWorkspaceMemberIds = ({
  record,
  ownerField,
}: {
  record: ObjectRecord | null | undefined;
  ownerField: EnrichedObjectMetadataItem['fields'][number] | undefined;
}): string[] => {
  const creatorWorkspaceMemberId = record?.createdBy?.workspaceMemberId;

  if (!isDefined(record) || !isDefined(ownerField)) {
    return isNonEmptyString(creatorWorkspaceMemberId)
      ? [creatorWorkspaceMemberId]
      : [];
  }

  const relationValue = record[ownerField.name];
  const ownerIds: string[] = [];

  if (Array.isArray(relationValue)) {
    for (const junctionRecord of relationValue) {
      if (!isObject(junctionRecord)) {
        continue;
      }
      const workspaceMember = junctionRecord.workspaceMember;
      if (isObject(workspaceMember) && isNonEmptyString(workspaceMember.id)) {
        ownerIds.push(workspaceMember.id);
        continue;
      }
      if (isNonEmptyString(junctionRecord.workspaceMemberId)) {
        ownerIds.push(junctionRecord.workspaceMemberId);
      }
    }
  } else if (isObject(relationValue) && isNonEmptyString(relationValue.id)) {
    ownerIds.push(relationValue.id);
  }

  if (ownerIds.length > 0) {
    return Array.from(new Set(ownerIds));
  }

  return isNonEmptyString(creatorWorkspaceMemberId)
    ? [creatorWorkspaceMemberId]
    : [];
};
