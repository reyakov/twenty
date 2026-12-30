import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecord } from 'twenty-shared/types';

const getRecordCreatorWorkspaceMemberId = (
  record: ObjectRecord,
): string | null | undefined => {
  const rawCreatorWorkspaceMemberId = record.createdByWorkspaceMemberId;

  if (isNonEmptyString(rawCreatorWorkspaceMemberId)) {
    return rawCreatorWorkspaceMemberId;
  }

  const createdBy = record.createdBy;

  if (
    typeof createdBy !== 'object' ||
    createdBy === null ||
    !('workspaceMemberId' in createdBy)
  ) {
    return undefined;
  }

  return typeof createdBy.workspaceMemberId === 'string'
    ? createdBy.workspaceMemberId
    : null;
};

// A record with no owner falls back to its creator, so it never loses its only entitled viewer
export const isRecordOwnedByWorkspaceMember = ({
  ownerWorkspaceMemberIds,
  record,
  workspaceMemberId,
}: {
  ownerWorkspaceMemberIds: ReadonlySet<string>;
  record: ObjectRecord;
  workspaceMemberId: string | undefined;
}): boolean => {
  if (!isNonEmptyString(workspaceMemberId)) {
    return false;
  }

  if (ownerWorkspaceMemberIds.size > 0) {
    return ownerWorkspaceMemberIds.has(workspaceMemberId);
  }

  return getRecordCreatorWorkspaceMemberId(record) === workspaceMemberId;
};
