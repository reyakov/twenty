import { assertUnreachable } from 'twenty-shared/utils';

import {
  NotFoundError,
  UserInputError,
} from 'src/engine/core-modules/graphql/utils/graphql-errors.util';
import {
  type WorkspaceMemberGroupException,
  WorkspaceMemberGroupExceptionCode,
} from 'src/engine/core-modules/workspace-member-group/workspace-member-group.exception';

export const workspaceMemberGroupGraphqlApiExceptionHandler = (
  error: WorkspaceMemberGroupException,
) => {
  switch (error.code) {
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NOT_FOUND:
      throw new NotFoundError(error);
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_NOT_FOUND:
    case WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE:
      throw new UserInputError(error);
    default: {
      return assertUnreachable(error.code);
    }
  }
};
