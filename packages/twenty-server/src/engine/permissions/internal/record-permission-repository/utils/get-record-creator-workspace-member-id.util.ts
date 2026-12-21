import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecord } from 'twenty-shared/types';

import { CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME } from 'src/engine/permissions/internal/record-permission-repository/constants/created-by-workspace-member-id-column-name.constant';

// Raw rows carry the creator column, formatted records only the createdBy actor relation
export const getRecordCreatorWorkspaceMemberId = (
  record: ObjectRecord,
): string | null | undefined => {
  const rawCreatorWorkspaceMemberId =
    record[CREATED_BY_WORKSPACE_MEMBER_ID_COLUMN_NAME];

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

  const workspaceMemberId = createdBy.workspaceMemberId;

  return typeof workspaceMemberId === 'string' ? workspaceMemberId : null;
};
