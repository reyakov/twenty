import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export enum WorkspaceMemberGroupExceptionCode {
  WORKSPACE_MEMBER_GROUP_NOT_FOUND = 'WORKSPACE_MEMBER_GROUP_NOT_FOUND',
  WORKSPACE_MEMBER_NOT_FOUND = 'WORKSPACE_MEMBER_NOT_FOUND',
  WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE = 'WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE',
}

const getWorkspaceMemberGroupExceptionUserFriendlyMessage = (
  code: WorkspaceMemberGroupExceptionCode,
): MessageDescriptor => {
  switch (code) {
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NOT_FOUND:
      return msg`Group not found.`;
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_NOT_FOUND:
      return msg`One of the members could not be found.`;
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE:
      return msg`A group with this name already exists.`;
    default:
      return assertUnreachable(code);
  }
};

export class WorkspaceMemberGroupException extends CustomException<WorkspaceMemberGroupExceptionCode> {
  constructor(message: string, code: WorkspaceMemberGroupExceptionCode) {
    super(message, code, {
      userFriendlyMessage:
        getWorkspaceMemberGroupExceptionUserFriendlyMessage(code),
    });
  }
}
